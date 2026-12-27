#!/bin/bash
# up.sh batch|stream|publish|serve : tắt profile cũ, bật profile mới, giữ volume.
set -euo pipefail; cd "$(dirname "$0")"; P=${1:?batch|stream|publish|serve}
[ -f "$P.env" ] || { echo "không có profile $P"; exit 1; }
[ -f .env ] || { echo "thiếu infra/.env, chép từ .env.example"; exit 1; }
DC="docker compose --env-file .env --env-file $P.env"
$DC --profile batch --profile stream --profile publish --profile serve stop >/dev/null 2>&1 || true
echo "$P" > .profile
$DC --profile "$P" up -d --wait --wait-timeout 600
$DC exec -T client hdfs dfsadmin -safemode wait 2>/dev/null
$DC exec -T client mkdir -p /data/spark-local
if [ "$P" != batch ]; then
  [ "$P" = stream ] && $DC exec -T kafka1 bash < topics.sh >/dev/null
  $DC exec -T cassandra1 cqlsh < cassandra/schema.cql
fi
