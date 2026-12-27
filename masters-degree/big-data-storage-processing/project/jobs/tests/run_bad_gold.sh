#!/bin/bash
# Phép thử trên bản Gold thật: luật chặn trượt thì dq.py thoát mã 2, publish.py từ chối, con trỏ đứng yên. Chạy trong container client, profile publish.
set -euo pipefail; J=/app/jobs; BAD=00000000T000000Z-hong; P=/data/gold/_pointer/current.json
trap 'hdfs dfs -rm -r -f -skipTrash "/data/gold/*/run_id=$BAD" >/dev/null 2>&1' EXIT
old=$(hdfs dfs -cat $P)
$J/submit.sh $J/tests/bad_gold.py $BAD
rc=0; $J/submit.sh $J/dq.py --run-id $BAD --stage gold || rc=$?
[ "$rc" = 2 ] && echo "ĐẠT   dq.py dừng chuỗi công bố | mã $rc | 2" || { echo "TRƯỢT dq.py thoát mã $rc, mong đợi 2"; exit 1; }
rc=0; $J/submit.sh --py-files /app/stream/sink.py,$J/load_cassandra.py $J/publish.py --run-id $BAD --serve || rc=$?
[ "$rc" = 2 ] && echo "ĐẠT   gọi thẳng publish.py cũng bị từ chối | mã $rc | 2" || { echo "TRƯỢT publish.py thoát mã $rc"; exit 1; }
[ "$(hdfs dfs -cat $P)" = "$old" ] && echo "ĐẠT   con trỏ đứng yên | $old" || { echo "TRƯỢT con trỏ đã đổi"; exit 1; }
