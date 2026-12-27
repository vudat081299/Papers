#!/bin/bash
# fetch.sh: tải wheel và jar về infra/. Chạy lại được.
set -euo pipefail; cd "$(dirname "$0")"; mkdir -p wheels wheels-dash jars
P="--platform manylinux2014_x86_64 --platform manylinux_2_17_x86_64 --platform manylinux_2_24_x86_64 --platform manylinux_2_28_x86_64"
python3 -m pip download -q --no-deps --only-binary=:all: --python-version 3.10 $P -d wheels      -r requirements-node.txt
python3 -m pip download -q --no-deps --only-binary=:all: --python-version 3.12 $P -d wheels-dash -r requirements-dash.txt
while read -r p; do f=jars/$(basename "$p"); [ -s "$f" ] || curl -fsS --retry 5 -o "$f" "https://repo1.maven.org/maven2/$p"; done < jars.txt
ls jars | wc -l   # phải là 4
