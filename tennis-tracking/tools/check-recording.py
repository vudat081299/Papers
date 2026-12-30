#!/usr/bin/env python3
"""Checks one session written by the Watch app in its simulator rehearsal: closed, whole, two marks, no gap, a device and its heart rate."""
import json, pathlib, struct, sys, zlib

folder = pathlib.Path(sys.argv[1]) / "motion"
manifest = json.loads((folder / "manifest.json").read_text())
total = 0
for chunk in manifest["chunks"]:
    data = (folder / f"chunk-{chunk['index']:05d}.tmot").read_bytes()
    body = data[len(data) - 64 * chunk["count"]:]
    assert data[:4] == b"TMOT" and len(data) == chunk["bytes"], chunk
    assert zlib.crc32(body) == chunk["crc32"], chunk
    total += chunk["count"]
seconds = manifest["last_t"] - manifest["first_t"]
print(f"RECORDED {total} samples, {seconds:.1f} s, {total / seconds:.1f} per second, "
      f"{len(manifest['chunks'])} chunks, {len(manifest['marks'])} marks, {len(manifest['gaps'])} gaps")
heart = manifest.get("heart") or []
print(f"DEVICE {[c['name'] for c in manifest['device']['channels']]}, {len(heart)} heart readings, {manifest.get('energy_kcal')} kcal, {manifest.get('distance_m')} m")
assert len(heart) >= 10 and all(manifest["first_t"] - 6 <= h["t"] <= manifest["last_t"] + 1 for h in heart)
assert {"rotation", "heart_rate", "energy", "distance"} <= {c["name"] for c in manifest["device"]["channels"]}
assert total == manifest["sample_count"] and total >= 6500
assert len(manifest["chunks"]) >= 2 and len(manifest["marks"]) == 2 and not manifest["gaps"]
