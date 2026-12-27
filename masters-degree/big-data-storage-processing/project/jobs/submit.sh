#!/bin/bash
# submit.sh <job.py> [tham số]: nộp một job lô lên YARN, client mode. Chạy trong container client.
set -euo pipefail
export PYTHONDONTWRITEBYTECODE=1
hdfs dfs -mkdir -p /data/spark-logs
exec spark-submit --master yarn --deploy-mode client \
  --driver-memory "${DRIVER_MEM:-900m}" --num-executors "${EXECUTORS:-3}" --executor-cores 1 --executor-memory "${EXEC_MEM:-1200m}" \
  --conf spark.executor.memoryOverhead=512m \
  --conf spark.sql.shuffle.partitions=12 \
  --conf spark.sql.files.maxPartitionBytes=33554432 \
  --conf spark.eventLog.enabled=true --conf spark.eventLog.dir=hdfs:///data/spark-logs --conf spark.eventLog.compress=false --conf spark.eventLog.rolling.enabled=false \
  --conf spark.sql.maxPlanStringLength=30000 \
  --conf spark.yarn.jars='local:/opt/spark/jars/*' \
  "$@"
