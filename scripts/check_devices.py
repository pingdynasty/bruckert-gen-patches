#!/usr/bin/env python3
"""check_devices.py: check docs/devices.md (DEL1, device inventory) still covers the five devices.

Checks that the summary table has one row per device with a known platform, that each device has its own
section, and that each section has a control table with a Source column. Exit 0 if so, else 1.
Usage: scripts/check_devices.py [path/to/devices.md]
"""
import re
import sys

DEVICES = ["Modular", "Genius", "Witch", "Magus", "Lich"]
PLATFORMS = {"OWL1", "OWL2", "OWL3"}


def cells(line):
    return [c.strip() for c in line.strip().strip("|").split("|")]


def check(text):
    errors = []
    summary = text.split("\n## ", 2)[1] if "\n## Summary" in text else ""
    if not summary.startswith("Summary"):
        return ["no '## Summary' section"]
    rows = [cells(l) for l in summary.splitlines() if l.startswith("|")]
    if not rows:
        return ["no table in the Summary section"]
    header = rows[0]
    if "Device" not in header or "Platform" not in header:
        return ["summary table needs Device and Platform columns"]
    di, pi = header.index("Device"), header.index("Platform")
    found = {r[di]: r[pi] for r in rows[2:] if len(r) == len(header)}
    for d in DEVICES:
        if d not in found:
            errors.append(f"summary table: no row for {d}")
        elif found[d] not in PLATFORMS:
            errors.append(f"summary table: {d} platform {found[d]!r} not one of {sorted(PLATFORMS)}")
    sections = re.split(r"^## ", text, flags=re.M)
    for d in DEVICES:
        sec = next((s for s in sections if s.splitlines()[0].strip() in (d, f"OWL {d}")), None)
        if sec is None:
            errors.append(f"no '## {d}' section")
            continue
        heads = [cells(l) for l in sec.splitlines() if l.startswith("| Control")]
        if not heads or "Source" not in heads[0]:
            errors.append(f"{d}: no control table with a Source column")
    return errors


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "docs/devices.md"
    try:
        text = open(path, encoding="utf-8").read()
    except OSError as e:
        print(f"check_devices: {e}")
        return 1
    errors = check(text)
    for e in errors:
        print(f"check_devices: {e}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
