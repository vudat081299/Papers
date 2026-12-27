#!/bin/bash
# run_perf.sh [mã…]: phép phân mảnh (S) và hiệu năng (M) của docs/test-matrix.md. Không ghi mã thì chạy hết, mỗi profile bật một lần.
# Ra results/bench/<mã>.csv, spark_tasks.csv, series.csv, summary.csv. Log thô ở $LOGS (mặc định /tmp/matchlab-bench).
# M10 cần DUCKDB_PY=<python có gói duckdb>. Thứ tự hợp lý: phép M trước, phép F sau (run_faults.sh), để lỗi không làm bẩn số đo.
cd "$(dirname "$0")"; export PYTHONDONTWRITEBYTECODE=1
[ $# -gt 0 ] || set -- M2 M3 S1 M4 M6 M9 M10 M14 M1 S2 M11 M12 M13 S3
pick(){ local o=(); for x in "$@"; do [[ " $WANT " == *" $x "* ]] && o+=("$x"); done; echo "${o[*]}"; }
WANT="$*"; rc=0
b=$(pick M2 M3 S1 M4 M6 M9 M10 M14 M1); [ -z "$b" ] || python3 perf.py $b || rc=1
b=$(pick S2); [ -z "$b" ] || python3 faults.py $b || rc=1
b=$(pick M11 M12); [ -z "$b" ] || python3 stream_perf.py $b || rc=1   # M12 kèm F8
b=$(pick M13 S3); [ -z "$b" ] || python3 serve_perf.py $b || rc=1    # S3 kèm F12
python3 summary.py; exit $rc
