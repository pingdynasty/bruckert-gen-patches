#!/usr/bin/env python3
"""Compare a model's build with and without the Source/metadata.h of the OWL server's patch builder.

    tools/owlserver/compare.py <model> <faust|gen>... [--json] [--patch PLATFORM]

For each route, builds the model natively twice with tools/owl-build (`run`: OwlProgram's TestPatches/PatchRun.cpp
and DummyPatch.hpp, which print every registered parameter, every parameter and button the patch sets, and its
debug messages), in build/owlserver/<model>-<route>-plain and -server: once as this project builds it, once with
the metadata.h that patch-builder.php writes from the model's server record (tools/owlserver/record.py) in
BUILD/Source, where the server writes it. Reports, for each build, the registered parameters (OWL id and name),
the values set while the patch is constructed (the defaults, 0..4095) and in its first block (outputs, buttons),
and the other lines it prints; then whether the two builds agree. With --patch PLATFORM, also builds the server
variant's patch.bin for that platform (the server passes no PLATFORM: OwlProgram's default, OWL2).

Exit 0 when every route's two builds agree (same registrations, each once, same values, no other message), 1
when one differs or a build fails. OwlProgram is $OWLPROGRAM, else the worktree next to this repo (tools/owl-build).

GPLv3, owl-gen-patches (see ../../LICENSE, ../../ATTRIBUTIONS.md).
"""
import argparse
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import record  # noqa: E402

IDS = record.IDS


def pid_of(token):
    """DummyPatch's id: 'Register parameter' prints chr(65 + pid); 'Set parameter' A..H or two letters."""
    if len(token) == 1:
        return ord(token) - 65
    return (ord(token[0]) - 64) * 8 + ord(token[1]) - 65


def parse(text):
    out = {"registered": [], "defaults": {}, "block": {}, "buttons": {}, "messages": []}
    built = False
    for line in text.splitlines():
        m = re.match(r"Register parameter (.): (.*)$", line)
        if m:
            out["registered"].append([IDS[pid_of(m.group(1))], m.group(2)])
            continue
        m = re.match(r"Set parameter ([A-Z@]{1,2}): (-?\d+)$", line)
        if m:
            (out["block"] if built else out["defaults"])[IDS[pid_of(m.group(1))]] = int(m.group(2))
            continue
        m = re.match(r"Set button B(-?\d+): (\d+)$", line)
        if m:
            out["buttons"][int(m.group(1)) + 4] = int(m.group(2))
            continue
        if line.startswith("Register patch "):
            built = True
            continue
        if not re.search(r"warning|^\s|^In file|^/|^Building|^Built|^\d+ warnings? generated|^\S+:\d+:\d+: note", line):
            out["messages"].append(line)
    return out


def build(model, route, variant, platform, targets):
    d = record.load(model)
    name = model if route == "faust" else d["gen"]
    out = os.path.join(ROOT, "build", "owlserver", "%s-%s-%s" % (model, route, variant))
    os.makedirs(os.path.join(out, "Source"), exist_ok=True)
    meta = os.path.join(out, "Source", "metadata.h")
    if variant == "server":
        with open(meta, "w") as f:
            f.write(record.metadata(record.record(model)[0]))
    elif os.path.exists(meta):
        os.remove(meta)
    env = dict(os.environ)
    if variant == "server":
        env.pop("CPPFLAGS", None)
    r = subprocess.run([os.path.join(ROOT, "tools", "owl-build"), route, os.path.join(ROOT, "patches", model, route),
                        name, platform, out] + targets, capture_output=True, text=True, env=env)
    return r.returncode, r.stdout + r.stderr


def compare(model, route, patch_platform):
    res = {"model": model, "route": route}
    for variant in ("plain", "server"):
        code, text = build(model, route, variant, "OWL3", ["run"])
        res[variant] = parse(text) if code == 0 else {"error": text.strip().splitlines()[-12:]}
    if patch_platform:
        code, text = build(model, route, "server", patch_platform, ["patch"])
        res["patch"] = {"platform": patch_platform, "ok": code == 0,
                        "tail": [] if code == 0 else text.strip().splitlines()[-8:]}
    p, s = res["plain"], res["server"]
    problems = []
    for v in ("plain", "server"):
        if "error" in res[v]:
            problems.append("the %s build fails: %s" % (v, " / ".join(l for l in res[v]["error"] if "error" in l)))
    if not problems:
        if sorted(map(tuple, p["registered"])) != sorted(map(tuple, s["registered"])):
            problems.append("registrations differ")
        dup = [r for r in s["registered"] if s["registered"].count(r) > 1]
        if dup:
            problems.append("registered more than once: %s" % sorted(set(map(tuple, dup))))
        for k in ("defaults", "block", "buttons"):
            if p[k] != s[k]:
                problems.append("%s differ" % k)
        extra = [m for m in s["messages"] if m not in p["messages"]]
        if extra:
            problems.append("messages: %s" % extra)
    if patch_platform and not res["patch"]["ok"]:
        problems.append("the server's %s patch.bin fails" % patch_platform)
    res["problems"] = problems
    return res


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("model")
    ap.add_argument("routes", nargs="+", choices=("faust", "gen"))
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--patch", metavar="PLATFORM", choices=("OWL1", "OWL2", "OWL3"))
    a = ap.parse_args()
    rows = [compare(a.model, r, a.patch) for r in a.routes]
    if a.json:
        json.dump(rows, sys.stdout, indent=1)
        print()
    else:
        for r in rows:
            s = r["server"]
            n = len(s.get("registered", []))
            print("%s %s: %s (server build: %d registrations)" % (
                r["model"], r["route"], "; ".join(r["problems"]) or "same as the plain build", n))
    sys.exit(1 if any(r["problems"] for r in rows) else 0)


if __name__ == "__main__":
    main()
