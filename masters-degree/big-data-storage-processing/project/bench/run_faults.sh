#!/bin/bash
# run_faults.sh [mã…]: phép chịu lỗi (F) của docs/test-matrix.md. Không ghi mã thì chạy hết. F2 so với M1 ở 50% dữ liệu.
# F8 đo kèm M12, F9 kèm F6, F12 kèm S3. Tắt bằng docker kill hoặc kill -9; phép nào cũng bật lại và đợi cụm lành rồi mới xong.
cd "$(dirname "$0")"; export PYTHONDONTWRITEBYTECODE=1
[ $# -gt 0 ] || set -- F2 F1 F3 F11 F13 F10 F8 F4 F5 F6 F7 F12
pick(){ local o=(); for x in "$@"; do [[ " $WANT " == *" $x "* ]] && o+=("$x"); done; echo "${o[*]}"; }
WANT="${*/F9/F6}"; rc=0
b=$(pick F2 F1 F3 F11 F13 F10); [ -z "$b" ] || python3 faults.py $b || rc=1
b=$(pick F4 F5 F6 F7); [[ " $WANT " == *" F8 "* ]] && b="M12 $b"; [ -z "$b" ] || python3 stream_perf.py $b || rc=1
b=$(pick F12); [ -z "$b" ] || python3 serve_perf.py $b || rc=1
python3 summary.py; exit $rc
