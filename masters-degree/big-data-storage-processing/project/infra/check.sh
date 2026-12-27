#!/bin/bash
# check.sh [batch|stream|publish|serve]: nghiệm thu từng dịch vụ của profile đang bật, in ĐẠT/TRƯỢT.
# Ghi thêm một file CSV nếu đặt CSV=<đường dẫn>. Có dòng TRƯỢT thì thoát mã 1.
set -uo pipefail; cd "$(dirname "$0")"
P=${1:-$(cat .profile)}; [ "$P" = "$(cat .profile 2>/dev/null)" ] || { echo "đang bật '$(cat .profile 2>/dev/null)', không phải '$P'"; exit 1; }
X="./c.sh exec -T"; BAD=0; N=0
[ -n "${CSV:-}" ] && echo "profile,check,status,observed,expected" > "$CSV"
t(){ # tên | thấy | mẫu regex mong đợi
  N=$((N+1)); local s=ĐẠT; grep -qE "^($3)$" <<<"$2" || { s=TRƯỢT; BAD=$((BAD+1)); }
  printf '%-6s %-34s có: %-28s mong đợi: %s\n' "$s" "$1" "${2:0:60}" "$3"
  [ -n "${CSV:-}" ] && echo "$P,\"$1\",$s,\"${2//\"/\'}\",\"$3\"" >> "$CSV"; return 0; }
cl(){ $X client bash -c "$1" 2>/dev/null; }
has(){ [[ " $1 " == *" $P "* ]]; }

# mọi profile: container và HDFS
t "container không khoẻ" "$(./c.sh ps -a --format '{{.Service}} {{.State}} {{.Health}}' | awk '$2=="running" && $1!="client" && $3!="healthy"' | wc -l)" 0
case $P in batch) n=6;; stream) n=13;; publish) n=10;; serve) n=10;; esac
t "số container đang chạy" "$(./c.sh ps --format '{{.Service}}' | wc -l)" "$n"
t "HDFS: DataNode sống" "$(cl 'hdfs dfsadmin -report' | grep -oE 'Live datanodes \([0-9]+\)' | grep -oE '[0-9]+')" 3
t "HDFS: safe mode" "$(cl 'hdfs dfsadmin -safemode get' | grep -oE 'ON|OFF' | head -1)" OFF
t "HDFS: ghi, đọc, số bản sao" "$(cl 'echo hi | hdfs dfs -put -f - /tmp/check && hdfs dfs -cat /tmp/check && hdfs dfs -stat %r /tmp/check' | xargs)" "hi 3"
fs=$(cl 'hdfs fsck /data')
t "HDFS: fsck" "$(grep -oE 'Status: [A-Z]+' <<<"$fs" | cut -d' ' -f2)" HEALTHY
t "HDFS: block thiếu bản sao" "$(grep -m1 'Under-replicated blocks' <<<"$fs" | awk '{print $3}')" 0

if has "batch stream publish"; then
  t "YARN: NodeManager chạy" "$(cl 'yarn node -list' | grep -c RUNNING)" 3
  t "YARN: đúng tên máy" "$(cl 'yarn node -list' | grep -oE 'worker[1-3]:' | tr -d ':' | sort -u | xargs)" "worker1 worker2 worker3"
  cat > /tmp/matchlab_probe.py <<'PY'
from pyspark.sql import SparkSession
s = SparkSession.builder.appName("check").getOrCreate()
def f(it):
    import socket, sys, time
    time.sleep(3)
    yield socket.gethostname(), sys.version.split()[0]
r = sorted(set(s.sparkContext.parallelize(range(12), 12).mapPartitions(f).collect()))
print("PROBE", len(r), {v for _, v in r}.pop())
s.stop()
PY
  t "Spark trên YARN: có worker, Python" "$(cl 'cat > /tmp/probe.py' < /tmp/matchlab_probe.py; $X -e EXEC_MEM=512m -e DRIVER_MEM=512m client /app/jobs/submit.sh /tmp/probe.py 2>/dev/null | grep PROBE)" "PROBE [1-3] 3.10.12"
  rm -f /tmp/matchlab_probe.py
fi
if [ "$P" = batch ] && cl 'hdfs dfs -test -e /data/tmp/mr_out/_SUCCESS'; then
  t "MapReduce: số khoá đã ra" "$(cl 'hdfs dfs -cat /data/tmp/mr_out/part-*' | wc -l)" "[1-9][0-9]*"
fi
if [ "$P" = stream ]; then
  K="/opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka1:9092 --describe"
  d=$($X kafka1 $K 2>/dev/null)
  t "Kafka: partition events, tracking, dlq" "$(for x in events tracking dlq; do grep -oE "Topic: match.$x.*PartitionCount: [0-9]+" <<<"$d" | grep -oE '[0-9]+$'; done | xargs)" "6 6 1"
  t "Kafka: partition thiếu ISR" "$(grep -E 'Topic: match\..*Isr:' <<<"$d" | awk '{for(i=1;i<=NF;i++) if($i=="Isr:") {n=split($(i+1),a,","); if(n<3) k++}} END{print k+0}')" 0
  t "Kafka: ghi rồi đọc" "$($X kafka1 bash -c "/opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka1:9092 --create --if-not-exists --topic check --partitions 1 --replication-factor 3 >/dev/null; echo hi | /opt/kafka/bin/kafka-console-producer.sh --bootstrap-server kafka2:9092 --topic check --producer-property acks=all >/dev/null; /opt/kafka/bin/kafka-console-consumer.sh --bootstrap-server kafka3:9092 --topic check --from-beginning --max-messages 1 --timeout-ms 20000; /opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka1:9092 --delete --topic check" 2>/dev/null)" hi
fi
if has "stream publish serve"; then
  t "Cassandra: node UN" "$($X cassandra1 nodetool status 2>/dev/null | grep -c '^UN')" 3
  t "Cassandra: số rack" "$($X cassandra1 nodetool status 2>/dev/null | grep '^UN' | awk '{print $NF}' | sort -u | wc -l)" 3
  t "Cassandra: số bảng" "$($X cassandra1 cqlsh -e 'describe keyspace football' 2>/dev/null | grep -c 'CREATE TABLE')" 13
  t "Cassandra: ghi, đọc QUORUM" "$($X cassandra1 cqlsh -e "consistency local_quorum; insert into football.current_run(kind,run_id) values('check','hi'); select run_id from football.current_run where kind='check'; delete from football.current_run where kind='check'" 2>/dev/null | grep -oE '\bhi\b')" hi
fi
if has "publish serve"; then
  q(){ $X trino trino --output-format TSV --execute "$1" 2>/dev/null; }
  t "Trino: catalog" "$(q 'show catalogs' | grep -E 'cassandra|lake' | xargs)" "cassandra lake"
  if cl 'hdfs dfs -test -e /data/silver/events'; then
    want=$(cl "hdfs dfs -cat /data/silver/_stats/events.json" | python3 -c 'import json,sys;print(json.load(sys.stdin)["rows_out"])')
    t "Trino: đếm lake.silver.events" "$(q 'select count(*) from lake.silver.events')" "$want"
  fi
  t "Trino: đọc Cassandra" "$(q 'select count(*) from cassandra.football.current_run')" "[0-9]+"
fi
if has "stream serve"; then
  t "Dashboard: cổng sức khoẻ" "$(curl -s localhost:8501/_stcore/health)" ok
fi
echo "$P: $((N-BAD))/$N đạt"; [ $BAD = 0 ]
