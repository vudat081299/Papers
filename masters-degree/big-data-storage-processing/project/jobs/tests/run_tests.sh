#!/bin/bash
# Phép thử của lớp nạp, trên thư mục HDFS riêng, xong thì xoá. Chạy trong container client, cần Bronze đã có.
set -euo pipefail
export DATA_ROOT=/data/tmp/test; J=/app/jobs
trap 'hdfs dfs -rm -r -f -skipTrash $DATA_ROOT >/dev/null 2>&1' EXIT
$J/submit.sh $J/tests/dirty_events.py make
$J/submit.sh $J/silver_ref.py
$J/submit.sh $J/silver_events.py
$J/submit.sh $J/tests/dirty_events.py check
$J/submit.sh $J/tests/publish_gate.py
rc=0; $J/submit.sh $J/dq.py --run-id leak --stage gold || rc=$?
[ "$rc" = 2 ] || { echo "TRƯỢT dq.py phải thoát mã 2 khi rò tương lai, có $rc"; exit 1; }
echo "ĐẠT   dq.py dừng khi rò tương lai | 2 | 2"
echo "ĐẠT  tất cả phép thử"
