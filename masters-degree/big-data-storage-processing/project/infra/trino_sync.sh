#!/bin/bash
# trino_sync.sh silver|gold: tạo bảng ngoài và đăng ký partition cho Trino. Chạy lại được.
# Cần Trino và nơi chạy Spark: profile publish chạy YARN; profile serve không có YARN nên tự chạy Spark local.
set -euo pipefail; cd "$(dirname "$0")"; L=${1:-silver}; f=trino/$L.sql
if [ "$(cat .profile)" = serve ]; then
  run="spark-submit --master local[1] --driver-memory 512m /app/jobs/trino_ddl.py $L"
else
  run="/app/jobs/submit.sh /app/jobs/trino_ddl.py $L"
fi
./c.sh exec -T client bash -c "$run" 2>/tmp/trino_ddl.err | sed -n 's/^SQL //p' | sed 's/$/;/' > "$f.new" || true
[ -s "$f.new" ] || { rm -f "$f.new"; echo "không sinh được DDL:"; grep -vE ' INFO | WARN ' /tmp/trino_ddl.err | grep -m3 -iE 'error|exception'; exit 1; }
mv "$f.new" "$f"
./c.sh exec -T trino trino < "$f" 2>&1 | grep -E '^(CREATE|DROP|CALL|Query)' | sort | uniq -c
