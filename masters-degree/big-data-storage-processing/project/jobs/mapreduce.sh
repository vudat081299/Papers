#!/bin/bash
# Job MapReduce đối chiếu: đếm đường chuyền thành công theo đội và ô sân 6x5. Chạy trong container client.
# mapreduce.sh [đầu vào] [đầu ra]; MAPS: số map chạy cùng lúc, mặc định 3 để ngang 3 executor của Spark; MR_OPTS: thêm -D…
set -euo pipefail; cd "$(dirname "$0")"
D=${DATA_ROOT:-/data}; IN=${1:-$D/bronze/events}; OUT=${2:-$D/tmp/mr_out}; L=/tmp/mr.log
hdfs dfs -rm -r -f -skipTrash "$OUT" >/dev/null 2>&1
t=$(date +%s)
hadoop jar /opt/hadoop/share/hadoop/tools/lib/hadoop-streaming-3.4.1.jar \
  -D mapreduce.job.name=mr_pass_grid -D mapreduce.job.reduces=2 -D mapreduce.job.running.map.limit=${MAPS:-3} ${MR_OPTS:-} \
  -files mr_map.py,mr_reduce.py \
  -mapper 'python3 mr_map.py' -combiner 'python3 mr_reduce.py' -reducer 'python3 mr_reduce.py' \
  -input "$IN" -output "$OUT" >"$L" 2>&1 || { tail -40 "$L"; exit 1; }
s=$(( $(date +%s) - t ))
grep -E 'completed successfully|Launched|Killed map|Failed map|Data-local|Rack-local|FILE: Number of bytes written|Map input records|Map output records|Reduce output records|Reduce shuffle bytes|Spilled' "$L"
g(){ grep -m1 "$1=" "$L" | cut -d= -f2; }
echo "METRIC {\"step\":\"mapreduce\",\"seconds\":$s,\"files_in\":$(g 'Launched map tasks'),\"rows_in\":$(g 'Map input records'),\"rows_out\":$(g 'Reduce output records'),\"files_out\":2,\"rejected\":0}"
