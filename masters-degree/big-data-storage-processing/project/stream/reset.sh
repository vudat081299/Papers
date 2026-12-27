#!/bin/bash
# reset.sh: xoá mọi dấu vết của các phiên phát cũ để diễn lại từ đầu: topic, bảng luồng ở Cassandra, checkpoint, stream_events.
# Chạy ở máy chủ, profile stream, khi không còn app luồng nào. Không đụng Silver, Gold, bảng lô.
set -euo pipefail; cd "$(dirname "$0")/../infra"
[ "$(cat .profile)" = stream ] || { echo "cần profile stream"; exit 1; }
[ -z "$(./c.sh exec -T client yarn application -list 2>/dev/null | grep application_ || true)" ] || { echo "còn app đang chạy: yarn application -kill trước"; exit 1; }
./c.sh exec -T client hdfs dfs -rm -r -f -skipTrash /data/checkpoint /data/bronze/stream_events
for t in match.events match.tracking match.dlq; do ./c.sh exec -T kafka1 /opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka1:9092 --delete --if-exists --topic $t; done
sleep 5; ./c.sh exec -T kafka1 bash < topics.sh | grep -c PartitionCount
for t in bq3_minute live_evidence match_totals player_load stream_progress; do ./c.sh exec -T cassandra1 cqlsh -e "CONSISTENCY ALL; TRUNCATE football.$t" >/dev/null; done
echo "đã xoá"
