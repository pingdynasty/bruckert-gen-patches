"""owlplatform.py: the OwlProgram platform (OWL2 or OWL3) of a device, from the firmware version it reports.

The firmware answers a version request (CC 67 = 0x20) with "<HARDWARE_VERSION> <FIRMWARE_VERSION>", e.g.
"Genius v22.5.0" (OpenWare Source/Owl.cpp getFirmwareVersion; HARDWARE_VERSION in <device>/Inc/hardware.h).
Only unambiguous names are mapped (OpenWare's hardware.h, see docs/devices.md):
  "Genius" (Genius/, STM32H7)            OWL3
  "Magus3" (Magus3/, STM32H7)            OWL3
  "Magus"  (Magus/, STM32F4)             OWL2
  "OWL Modular" (OwlPedal/, STM32F405)   OWL2 (an OWL1 board: OWL2 builds up to 64K run on it, OwlProgram README)
"Witch" and "Lich" are reported by both their OWL2 firmware (Witch/, Lich/) and their OWL3 one (Witch3/,
Lich3/): they give None, and the caller must not guess. Set OWL_PLATFORM to say which it is.

    python3 tools/owl/owlplatform.py "Genius v22.5.0"     prints OWL3
"""
import re, sys

DEVICES = [  # (pattern on the hardware name, device, platform; None: ambiguous)
    (r"^OWL Modular$", "Modular", "OWL2"),
    (r"^Genius$", "Genius", "OWL3"),
    (r"^Magus3$", "Magus", "OWL3"),
    (r"^Magus$", "Magus", "OWL2"),
    (r"^Witch$", "Witch", None),
    (r"^Lich$", "Lich", None),
]


def parse_version(s):
    """(hardware name, firmware version) of a version string, e.g. ("Genius", "v22.5.0")."""
    s = s.strip()
    m = re.match(r"^(.*?)\s+(v?\d+(\.\d+)*\S*)$", s)
    return (m.group(1), m.group(2)) if m else (s, "")


def device_of(version):
    """(device, platform) of a firmware version string, or (None, None)."""
    hw, _ = parse_version(version)
    for pat, dev, plat in DEVICES:
        if re.match(pat, hw):
            return dev, plat
    return None, None


if __name__ == "__main__":
    dev, plat = device_of(" ".join(sys.argv[1:]))
    print(plat or "unknown")
    sys.exit(0 if plat else 1)
