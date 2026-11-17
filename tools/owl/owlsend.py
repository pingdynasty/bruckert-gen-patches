"""Upload an OWL patch.bin over USB MIDI sysex (OpenWare protocol) and print device status.
usage: owlsend.py PATCH.bin [--listen SECONDS]"""
import os, sys, time, zlib, rtmidi
DELAY = float(os.environ.get("OWL_DELAY", "0.01"))  # seconds between sysex packets

HDR = [0xF0, 0x7D, 0x52]
UPLOAD, RUN = 0x10, 0x12
NAMES = {0x20: "FIRMWARE", 0x21: "DEVICE_ID", 0x22: "MESSAGE", 0x23: "DEVICE_STATS",
         0x24: "PROGRAM_STATS", 0x25: "BOOTLOADER", 0x30: "ERROR", 0x01: "PRESET", 0x02: "PARAM",
         0x04: "RESOURCE", 0x03: "CONFIG"}

def to_sysex(data):
    out = []
    for i in range(0, len(data), 7):
        chunk = data[i:i+7]
        msb = 0
        for j, c in enumerate(chunk):
            msb |= (c >> 7) << j
        out.append(msb)
        out.extend(c & 0x7F for c in chunk)
    return out

def enc_int(v):
    return to_sysex(v.to_bytes(4, "big"))

def port(cls, name="OWL"):
    p = cls()
    for i, n in enumerate(p.get_ports()):
        if name in n:
            p.open_port(i)
            return p
    sys.exit("no OWL MIDI port")

def show(msg, _):
    m = msg[0]
    if m[:3] == HDR[1:] or (m[0] == 0xF0 and m[1] == 0x7D):
        cmd = m[3]
        body = bytes(b for b in m[4:-1])
        print("[%s] %s" % (NAMES.get(cmd, hex(cmd)), body.decode("latin-1").replace("\x00", " | ")), flush=True)
    elif m[0] & 0xF0 == 0xB0:
        pass  # CC traffic (parameter echoes)
    else:
        print("midi", [hex(b) for b in m], flush=True)

def main():
    path = sys.argv[1]
    listen = float(sys.argv[sys.argv.index("--listen")+1]) if "--listen" in sys.argv else 10
    data = open(path, "rb").read()
    if path.endswith(".syx"):
        msgs, cur = [], []
        for b in data:
            if b == 0xF0: cur = [b]
            elif cur:
                cur.append(b)
                if b == 0xF7: msgs.append(cur); cur = []
        mi0 = None
    mi = port(rtmidi.MidiIn); mi.ignore_types(sysex=False, timing=True, active_sense=True)
    mi.set_callback(show)
    mo = port(rtmidi.MidiOut)
    if path.endswith(".syx"):
        pkts = msgs
        print("sending %s: %d sysex messages (prebuilt)" % (path, len(pkts)), flush=True)
        for p in pkts:
            mo.send_message(p); time.sleep(DELAY)
        mo.send_message(HDR + [RUN, 0xF7]); print("sent RUN", flush=True)
        return poll(mi, mo, listen)
    pkts = [HDR + [UPLOAD] + enc_int(0) + enc_int(len(data)) + [0xF7]]
    CH = int(os.environ.get("OWL_CHUNK", "140"))
    idx = 1
    for off in range(0, len(data), CH):
        pkts.append(HDR + [UPLOAD] + enc_int(idx) + to_sysex(data[off:off+CH]) + [0xF7]); idx += 1
    pkts.append(HDR + [UPLOAD] + enc_int(idx) + enc_int(zlib.crc32(data)) + [0xF7])
    print("sending %s: %d bytes, %d packets, crc %08x" % (path, len(data), len(pkts), zlib.crc32(data)), flush=True)
    for p in pkts:
        assert len(p) <= 256 and all(b < 0x80 for b in p[1:-1])
        mo.send_message(p); time.sleep(DELAY)
    mo.send_message(HDR + [RUN, 0xF7])
    print("sent RUN", flush=True)
    poll(mi, mo, listen)

def poll(mi, mo, listen):
    t_end = time.time() + listen
    while time.time() < t_end:
        time.sleep(1)
        for req in (0x24, 0x22):  # PROGRAM_STATS, PROGRAM_MESSAGE via REQUEST_SETTINGS (CC 67)
            mo.send_message([0xB0, 67, req]); time.sleep(0.05)
    mi.close_port(); mo.close_port()

if __name__ == "__main__":
    main()
