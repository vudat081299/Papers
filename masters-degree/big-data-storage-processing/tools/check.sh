#!/usr/bin/env bash
# Kiểm số trong hình và trong lời của trang đồ án football-data-platform.html. node tools/check.cjs tự chạy file này.
set -euo pipefail
cd "$(dirname "$0")/../../.."
python3 -B masters-degree/big-data-storage-processing/tools/verify-football-data-platform.py
python3 -B masters-degree/big-data-storage-processing/tools/verify-football-data-platform-text.py
