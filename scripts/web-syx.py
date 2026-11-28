#!/usr/bin/env python3
"""The patch page's device builds (D183): each model's chosen route built for OWL2 by OwlProgram and packaged as MIDI
sysex (OwlProgram's `sysex` target, its FirmwareSender), in web/syx/<model>.syx, which the page sends to a connected
OWL over Web MIDI (load and run: into RAM, never stored). One OWL2 build serves every device. GPLv3, owl-gen-patches.

usage: scripts/web-syx.py --build [model...]   build (needs the ARM toolchain, OwlProgram and FIRMWARESENDER, the
                                                path of FirmwareSender; tools/owl-build's OWL_LIBS as for any build)
       scripts/web-syx.py --check             the gate: every model on the page has its .syx, for its chosen route,
                                                from its current sources, a well-formed upload whose data matches its
                                                length and CRC in web/syx/index.json

web/syx/index.json: {model: {route, platform, bytes (patch.bin), crc (CRC-32 of patch.bin, hex), sources (SHA-256 of
patches/<model>/<route>/, every file by name), file}}.
"""
import hashlib, json, os, shutil, subprocess, sys, zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, "web")
SYX = os.path.join(WEB, "syx")
INDEX = os.path.join(SYX, "index.json")
PLATFORM = "OWL2"
HDR = bytes([0xF0, 0x7D, 0x52, 0x10])  # OpenWare sysex: manufacturer, omni device, SYSEX_FIRMWARE_UPLOAD


def models():
    return json.load(open(os.path.join(WEB, "data", "models.json")))["models"]


def sources_hash(model, route):
    d = os.path.join(ROOT, "patches", model, route)
    h = hashlib.sha256()
    for f in sorted(os.listdir(d)):
        p = os.path.join(d, f)
        if os.path.isfile(p):
            h.update(f.encode() + b"\0" + open(p, "rb").read() + b"\0")
    return h.hexdigest()


def messages(data):
    """The sysex messages of a .syx file's bytes (F0 ... F7 each)."""
    out, cur = [], None
    for x in data:
        if x == 0xF0:
            cur = [x]
        elif cur is not None:
            cur.append(x)
            if x == 0xF7:
                out.append(bytes(cur))
                cur = None
    return out


def decode7(s):
    """OpenWare's 8-to-7 packing undone: each group of 8 bytes is the high bits, then 7 low parts."""
    out = bytearray()
    for i in range(0, len(s), 8):
        g = s[i:i + 8]
        for j, c in enumerate(g[1:]):
            out.append(c | (((g[0] >> j) & 1) << 7))
    return bytes(out)


def payload(syx):
    """The patch binary inside an upload (.syx): the data messages decoded, and the CRC of the last one. A message
    is HDR, a 5-byte packed index, its data; the first carries the length, the last the CRC (FirmwareSender)."""
    ms = messages(syx)
    if len(ms) < 3 or not all(m.startswith(HDR) for m in ms):
        raise ValueError("not an OpenWare firmware upload")
    data = b"".join(decode7(m[9:-1]) for m in ms[1:-1])
    crc = int.from_bytes(decode7(ms[-1][9:-1])[:4], "big")
    return data, crc


def build(names):
    fws = os.environ.get("FIRMWARESENDER")
    if not fws or not os.access(fws, os.X_OK):
        sys.exit("web-syx: set FIRMWARESENDER to OwlProgram's FirmwareSender (github.com/RebelTechnology/FirmwareSender)")
    index = json.load(open(INDEX)) if os.path.exists(INDEX) else {}
    os.makedirs(SYX, exist_ok=True)
    fail = 0
    for m in models():
        model, route = m["model"], m["route"]
        if names and model not in names:
            continue
        name = model if route == "faust" else model.replace("-", "_")
        out = os.path.join(ROOT, "build", "syx", model)
        log = out + ".log"
        os.makedirs(os.path.dirname(out), exist_ok=True)
        with open(log, "w") as fh:
            r = subprocess.run([os.path.join(ROOT, "tools", "owl-build"), route, os.path.join(ROOT, "patches", model, route),
                                name, PLATFORM, out, "sysex"], stdout=fh, stderr=subprocess.STDOUT)
        syx, binf = os.path.join(out, "patch.syx"), os.path.join(out, "patch.bin")
        if r.returncode or not os.path.exists(syx):
            print(f"web-syx: {model} ({route}): build failed, see {os.path.relpath(log, ROOT)}")
            fail = 1
            continue
        b = open(binf, "rb").read()
        data, crc = payload(open(syx, "rb").read())
        if data[:len(b)] != b or crc != zlib.crc32(b):
            print(f"web-syx: {model}: its .syx does not hold its patch.bin")
            fail = 1
            continue
        shutil.copyfile(syx, os.path.join(SYX, model + ".syx"))
        index[model] = {"route": route, "platform": PLATFORM, "bytes": len(b), "crc": f"{zlib.crc32(b):08x}",
                        "sources": sources_hash(model, route), "file": f"syx/{model}.syx"}
        print(f"web-syx: {model} ({route}, {PLATFORM}): {len(b)} bytes")
    with open(INDEX, "w") as fh:
        json.dump(dict(sorted(index.items())), fh, indent=1)
        fh.write("\n")
    return fail


def check():
    errs = []
    if not os.path.exists(INDEX):
        print("web-syx: no web/syx/index.json (run scripts/web-syx.py --build)")
        return 1
    index = json.load(open(INDEX))
    ms = models()
    for m in ms:
        model, route = m["model"], m["route"]
        e = index.get(model)
        if not e:
            errs.append(f"{model}: no device build (scripts/web-syx.py --build {model})")
            continue
        if e.get("route") != route or e.get("platform") != PLATFORM:
            errs.append(f"{model}: built for {e.get('route')} {e.get('platform')}, the page's chosen route is {route} ({PLATFORM})")
        if e.get("sources") != sources_hash(model, route):
            errs.append(f"{model}: its sources changed since its build (scripts/web-syx.py --build {model})")
        p = os.path.join(WEB, e.get("file", ""))
        if not os.path.isfile(p):
            errs.append(f"{model}: no web/{e.get('file')}")
            continue
        try:
            data, crc = payload(open(p, "rb").read())
        except ValueError as x:
            errs.append(f"{model}: web/{e['file']}: {x}")
            continue
        b = data[:e["bytes"]]
        if len(b) != e["bytes"] or f"{zlib.crc32(b):08x}" != e["crc"] or f"{crc:08x}" != e["crc"]:
            errs.append(f"{model}: web/{e['file']} does not hold {e['bytes']} bytes with CRC {e['crc']}")
    extra = sorted(set(index) - {m["model"] for m in ms})
    errs += [f"{x}: in web/syx/index.json but not on the page" for x in extra]
    listed = {e["file"].split("/")[-1] for e in index.values()} | {"index.json"}
    errs += [f"web/syx/{f}: not in web/syx/index.json" for f in sorted(os.listdir(SYX)) if f not in listed]
    for e in errs:
        print("web-syx:", e)
    if not errs:
        print(f"web-syx: ok ({len(ms)} device builds, {PLATFORM})")
    return 1 if errs else 0


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["--build"]:
        sys.exit(build(a[1:]))
    if a[:1] == ["--check"]:
        sys.exit(check())
    sys.exit(__doc__)
