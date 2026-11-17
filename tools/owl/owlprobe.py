"""owlprobe.py [--info]: exit 0 if an OWL device answers a status request within 2 s, else 1 (prints what it got).

The first line is the status (PROGRAM_STATS, or the error). With --info, read-only requests follow (CC 67:
REQUEST_SETTINGS, OpenWare Source/MidiHandler.cpp): the firmware version (0x20) and the configuration (0x03),
printed as `firmware: <hardware> <version>`, `device: <device>`, `platform: <OWL1|OWL2|OWL3|unknown>` (from
tools/owl/owlplatform.py), `blocksize: N`, `samplerate: N` (the "BS" and "FS" settings, when sent)."""
import os, sys, time, rtmidi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from owlplatform import device_of  # noqa: E402

info = "--info" in sys.argv[1:]
mi, mo = rtmidi.MidiIn(), rtmidi.MidiOut(); mi.ignore_types(sysex=False)
try:
    pi = next(i for i, n in enumerate(mi.get_ports()) if "OWL" in n); po = next(i for i, n in enumerate(mo.get_ports()) if "OWL" in n)
except StopIteration:
    print("no OWL port"); sys.exit(1)
mi.open_port(pi); mo.open_port(po); got = []; mi.set_callback(lambda m, _: got.append(m[0]))


def bodies(cmd):
    return [bytes(b for b in m[4:-1] if 32 <= b < 127).decode() for m in got if m[0] == 0xF0 and len(m) > 4 and m[3] == cmd]


def ask(cmd, tries=4, wait=0.5):
    for _ in range(tries):
        mo.send_message([0xB0, 67, cmd]); time.sleep(wait)
        if bodies(cmd): break
    return bodies(cmd)


st = ask(0x24)
print(st[-1] if st else "no response")
if not st:
    sys.exit(1)
if info:
    fw = ask(0x20)
    if fw:
        dev, plat = device_of(fw[-1])
        print(f"firmware: {fw[-1]}")
        print(f"device: {dev or 'unknown'}")
        print(f"platform: {plat or 'unknown'}")
    else:
        print("firmware: no response"); print("platform: unknown")
    cfg = ask(0x03, tries=2, wait=1.0)
    vals = {c[:2]: c[2:] for c in cfg if len(c) > 2}
    for key, label in (("BS", "blocksize"), ("FS", "samplerate")):
        try:
            print(f"{label}: {int(vals[key], 16)}")
        except (KeyError, ValueError):
            print(f"{label}: unknown")
sys.exit(0)
