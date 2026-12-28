#!/usr/bin/env python3
"""Says why an app died on a simulator of this Mac: why-crashed.py <simulator> <name> <folder>
Prints every crash report of <name> that is not in <folder> yet and moves it there; without a report, the last lines of its log."""
import json, os, pathlib, shutil, subprocess, sys, time

simulator, name, kept = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3])


def simctl(*arguments):
    try:
        return subprocess.run(["xcrun", "simctl", *arguments], capture_output=True, text=True, timeout=90).stdout
    except subprocess.TimeoutExpired:
        return ""


def reports():
    folders = [pathlib.Path.home() / "Library/Logs/DiagnosticReports"]
    root = simctl("getenv", simulator, "SIMULATOR_LOG_ROOT").strip()
    if root:
        folders.append(pathlib.Path(root))
    return sorted({p for f in folders if f.is_dir() for p in f.rglob(f"{name}*") if p.suffix in (".ips", ".crash")}, key=os.path.getmtime)


def frame(entry, images):
    index = entry.get("imageIndex", -1)
    image = images[index].get("name", "?") if 0 <= index < len(images) else "?"
    place = f"  {entry['sourceFile']}:{entry.get('sourceLine')}" if "sourceFile" in entry else ""
    return f"{image:28} {entry.get('symbol', hex(entry.get('imageOffset', 0)))}{place}"


def show(path):
    print(f"CRASH {path.name}")
    text = path.read_text(errors="replace")
    try:
        # The first line is a header of its own.
        report = json.loads(text.split("\n", 1)[1])
    except (IndexError, json.JSONDecodeError):
        print(text[:6000])
        return
    for key in ("exception", "termination", "asi", "vmRegionInfo"):
        if key in report:
            print(f"  {key}: {json.dumps(report[key], ensure_ascii=False)[:1500]}")
    images = report.get("usedImages", [])
    threads = report.get("threads", [])
    dead = report.get("faultingThread", 0)
    stacks = {"thrown at": report.get("lastExceptionBacktrace", []), "died at": threads[dead].get("frames", []) if dead < len(threads) else []}
    for title, frames in stacks.items():
        if frames:
            print(f"  {title}:")
            print("\n".join(f"    {i:2} {frame(entry, images)}" for i, entry in enumerate(frames[:25])))


# The system writes the report some seconds after the crash.
deadline = time.time() + 20
while not (found := reports()) and time.time() < deadline:
    time.sleep(2)
kept.mkdir(parents=True, exist_ok=True)
for path in found:
    show(path)
    shutil.move(path, kept / path.name)
if not found:
    print("No crash report. The last lines of its log:")
    log = simctl("spawn", simulator, "log", "show", "--last", "1m", "--style", "compact", "--predicate", f'process CONTAINS "{name}"')
    print("\n".join(line[:400] for line in log.splitlines()[-40:]))
