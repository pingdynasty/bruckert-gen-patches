"""owlprobe.py: exit 0 if an OWL device answers a status request within 2 s, else 1 (prints what it got)."""
import sys, time, rtmidi
mi, mo = rtmidi.MidiIn(), rtmidi.MidiOut(); mi.ignore_types(sysex=False)
try:
    pi = next(i for i, n in enumerate(mi.get_ports()) if "OWL" in n); po = next(i for i, n in enumerate(mo.get_ports()) if "OWL" in n)
except StopIteration:
    print("no OWL port"); sys.exit(1)
mi.open_port(pi); mo.open_port(po); got = []; mi.set_callback(lambda m, _: got.append(m[0]))
for _ in range(4):
    mo.send_message([0xB0, 67, 0x24]); time.sleep(0.5)
    if any(m[0] == 0xF0 and len(m) > 4 and m[3] == 0x24 for m in got): break
st = [bytes(b for b in m[4:-1] if 32 <= b < 127).decode() for m in got if m[0] == 0xF0 and len(m) > 4 and m[3] == 0x24]
print(st[-1] if st else "no response"); sys.exit(0 if st else 1)
