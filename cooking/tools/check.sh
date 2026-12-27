#!/usr/bin/env bash
# Kiểm dữ liệu công thức. tools/check.cjs của repo tự gọi file này.
set -e
cd "$(dirname "$0")/.."
python3 tools/verify-recipes.py
