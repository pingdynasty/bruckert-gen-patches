"""owlplatform.py: the OwlProgram platform (OWL2 or OWL3) of a device, from the firmware version it reports.

The firmware answers a version request (CC 67 = 0x20) with "<HARDWARE_VERSION> <FIRMWARE_VERSION>", e.g.
"Genius v22.5.0" (OpenWare Source/Owl.cpp getFirmwareVersion; HARDWARE_VERSION in <device>/Inc/hardware.h).
The project's devices (docs/devices.md): OWL3 (Cortex-M7) for the Genius, Witch, Magus and Lich, OWL2
(Cortex-M4) for the Modular. OpenWare's Witch3 and Lich3 report "Witch" and "Lich", Magus3 "Magus3".
A name outside this table gives None: the caller must not guess (set OWL_PLATFORM to override).

    python3 tools/owl/owlplatform.py "Genius v22.5.0"     prints OWL3
"""
import re, sys

DEVICES = [  # (pattern on the hardware name, device, platform)
    (r"^OWL Modular$", "Modular", "OWL2"),
    (r"^Genius$", "Genius", "OWL3"),
    (r"^Witch3?$", "Witch", "OWL3"),
    (r"^Magus3?$", "Magus", "OWL3"),
    (r"^Lich3?$", "Lich", "OWL3"),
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
