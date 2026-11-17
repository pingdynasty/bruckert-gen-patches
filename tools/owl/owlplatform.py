"""owlplatform.py: the OwlProgram platform (OWL1, OWL2 or OWL3) of a device, per decision D1 (docs/decisions.md).

The firmware answers a version request (CC 67 = 0x20) with "<HARDWARE_VERSION> <FIRMWARE_VERSION>", e.g.
"Genius v22.5.0" (OpenWare Source/Owl.cpp getFirmwareVersion; HARDWARE_VERSION in <device>/Inc/hardware.h).
Only unambiguous names are mapped (OpenWare's hardware.h, see docs/devices.md):
  "Genius" (Genius/, STM32H7)            OWL3
  "Magus3" (Magus3/, STM32H7)            OWL3
  "Magus"  (Magus/, STM32F4)             OWL2
  "OWL Modular" (OwlPedal/, STM32F405)   OWL1
"Witch" and "Lich" are reported by both their OWL2 firmware (Witch/, Lich/) and their OWL3 one (Witch3/,
Lich3/): they give None, and the caller must not guess. The operator says which with OWL_PLATFORM.

choose(version, override) applies D1: the platform the name gives; for the Witch and Lich, the override
(OWL_PLATFORM, OWL2 or OWL3); anything else is refused with a message. An override that contradicts a name
that settles the platform is refused too.

    python3 tools/owl/owlplatform.py "Genius v22.5.0"     prints OWL3
    OWL_PLATFORM=OWL2 python3 tools/owl/owlplatform.py "Witch v22.5.0"    prints OWL2
Exit 0 with the platform on stdout, or 1 with the reason on stderr.
"""
import os, re, sys

PLATFORMS = ("OWL1", "OWL2", "OWL3")

DEVICES = [  # (pattern on the hardware name, device, platform; None: ambiguous, needs OWL_PLATFORM)
    (r"^OWL Modular$", "Modular", "OWL1"),
    (r"^Genius$", "Genius", "OWL3"),
    (r"^Magus3$", "Magus", "OWL3"),
    (r"^Magus$", "Magus", "OWL2"),
    (r"^Witch$", "Witch", None),
    (r"^Lich$", "Lich", None),
]
AMBIGUOUS = ("OWL2", "OWL3")  # what the Witch and Lich may run (D1)


def parse_version(s):
    """(hardware name, firmware version) of a version string, e.g. ("Genius", "v22.5.0")."""
    s = s.strip()
    m = re.match(r"^(.*?)\s+(v?\d+(\.\d+)*\S*)$", s)
    return (m.group(1), m.group(2)) if m else (s, "")


def device_of(version):
    """(device, platform) of a firmware version string; platform None if ambiguous; (None, None) if unknown."""
    hw, _ = parse_version(version)
    for pat, dev, plat in DEVICES:
        if re.match(pat, hw):
            return dev, plat
    return None, None


def choose(version, override=None):
    """(platform, None) to build and benchmark for, or (None, reason) to refuse. override: OWL_PLATFORM."""
    override = (override or "").strip() or None
    dev, plat = device_of(version or "")
    if dev is None:
        return None, f"unknown device {version!r}: no platform known for it (docs/devices.md)"
    if plat is not None:
        if override and override != plat:
            return None, f"OWL_PLATFORM={override} contradicts the {dev} firmware ({version.strip()}), which is {plat}"
        return plat, None
    if override is None:
        return None, f"the {dev} runs OWL2 or OWL3 firmware under the same name: set OWL_PLATFORM=OWL2|OWL3"
    if override not in AMBIGUOUS:
        return None, f"OWL_PLATFORM={override}: the {dev} is OWL2 or OWL3"
    return override, None


if __name__ == "__main__":
    plat, why = choose(" ".join(sys.argv[1:]), os.environ.get("OWL_PLATFORM"))
    if plat:
        print(plat)
        sys.exit(0)
    print(f"owlplatform: {why}", file=sys.stderr)
    sys.exit(1)
