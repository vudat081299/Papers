#!/bin/bash
# ROLES: namenode | resourcemanager | "datanode nodemanager" | client
set -e
export NM_MEM_MB=${NM_MEM_MB:-2048} NM_VCORES=${NM_VCORES:-2}
case "$ROLES" in
 client) exec sleep infinity;;
 namenode) [ -d /data/nn/current ] || hdfs namenode -format -nonInteractive -clusterId matchlab; exec hdfs namenode;;
 resourcemanager) exec yarn resourcemanager;;
esac
for r in $ROLES; do case $r in nodemanager) yarn --daemon start nodemanager;; *) hdfs --daemon start $r;; esac; done
trap 'kill $(cat /tmp/hadoop-*.pid) 2>/dev/null; exit 0' TERM INT
while ! ls /tmp/hadoop-logs/*.log >/dev/null 2>&1; do sleep 1; done; tail -F /tmp/hadoop-logs/*.log & wait
