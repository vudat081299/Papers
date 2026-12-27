#!/bin/bash
# submit_stream.sh <tên app> <file.py> [tham số]: nộp job luồng, cluster mode. Chạy trong container client.
# speed_events.py mà không có --baseline, --baseline-run-id thì ghim luôn bản Gold con trỏ đang chỉ: driver chết, YARN mở lại vẫn dùng đúng bản ấy.
set -euo pipefail; cd "$(dirname "$0")"
name=$1; job=$2; shift 2
hdfs dfs -mkdir -p /data/checkpoint /data/spark-logs
drv="640m 384m"; exe="900m 600m" cores=2
if [ "$job" = archive_events.py ]; then drv="512m 256m"; exe="512m 256m"; cores=1; fi   # không có Python ở executor
if [ "$job" = speed_events.py ] && [[ " $* " != *" --baseline"* ]]; then
  rid=$(hdfs dfs -cat /data/gold/_pointer/current.json | python3 -c 'import json,sys; print(json.load(sys.stdin)["run_id"])')
  set -- "$@" --baseline-run-id "$rid"; echo "mức thường: $rid" >&2
fi
log=(); [ -z "${EVENTLOG:-}" ] || log=(--conf spark.eventLog.enabled=true --conf spark.eventLog.dir=hdfs:///data/spark-logs --conf spark.eventLog.compress=false --conf spark.eventLog.rolling.enabled=false)  # EVENTLOG=1 khi đo
read -r dm do_ <<<"$drv"; read -r em eo <<<"$exe"
spark-submit --master yarn --deploy-mode cluster --name "$name" \
  --driver-memory "$dm" --conf spark.driver.memoryOverhead="$do_" \
  --num-executors 1 --executor-cores $cores --executor-memory "$em" --conf spark.executor.memoryOverhead="$eo" \
  --conf spark.sql.shuffle.partitions=3 \
  --conf spark.yarn.jars='local:/opt/spark/jars/*' \
  --conf spark.yarn.maxAppAttempts=4 --conf spark.yarn.submit.waitAppCompletion=false \
  "${log[@]}" --py-files sink.py,progress.py "$job" "$@" 2>&1 | grep -oE 'application_[0-9_]+' | tail -1
