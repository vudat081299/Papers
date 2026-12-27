#!/bin/bash
# submit_stream.sh <tên app> <file.py> [tham số]: nộp job luồng, cluster mode. Chạy trong container client.
set -euo pipefail; cd "$(dirname "$0")"
name=$1; job=$2; shift 2
hdfs dfs -mkdir -p /data/checkpoint /data/spark-logs
spark-submit --master yarn --deploy-mode cluster --name "$name" \
  --driver-memory 640m --conf spark.driver.memoryOverhead=384m \
  --num-executors 1 --executor-cores 2 --executor-memory 900m --conf spark.executor.memoryOverhead=600m \
  --conf spark.sql.shuffle.partitions=3 \
  --conf spark.yarn.jars='local:/opt/spark/jars/*' \
  --conf spark.yarn.maxAppAttempts=4 --conf spark.yarn.submit.waitAppCompletion=false \
  --py-files sink.py,progress.py "$job" "$@" 2>&1 | grep -oE 'application_[0-9_]+' | tail -1
