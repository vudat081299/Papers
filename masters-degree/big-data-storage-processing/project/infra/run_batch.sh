#!/bin/bash
# run_batch.sh [bước…]: chạy các bước theo thứ tự, dừng ở bước lỗi.
# Lớp nạp, profile batch: bronze ref events three_sixty tracking dq mr (mặc định); thêm: fingerprint
# Gold, profile publish: gold = bq1 bq2 bq3 bq4 bq5 evidence dq_gold publish; thêm: check_gold (so với EDA), d13 (cần REPLAY=r1), bq2_log (đọc event log)
# AS_OF=2016-02-06: bq3_minute_batch chỉ có trận trước ngày ấy
# Biến: RUN_ID (mặc định tự sinh), LABEL (nhãn ghi vào CSV), OUT (mặc định ../results/pipeline)
set -euo pipefail; cd "$(dirname "$0")"
OUT=$(realpath -m "${OUT:-../results/pipeline}"); LOGS=$(realpath -m "${LOGS:-../results/logs}"); mkdir -p "$OUT" "$LOGS"
LABEL=${LABEL:-full}; COMMIT=$(python3 -c "import json;print(json.load(open('../jobs/expected.json'))['statsbomb_commit'][:8])")
export RUN_ID=${RUN_ID:-$(date -u +%Y%m%dT%H%M%SZ)-$COMMIT}
[ $# -gt 0 ] || set -- bronze ref events three_sixty tracking dq mr
[ "$1" != gold ] || { shift; set -- bq1 bq2 bq3 bq4 bq5 evidence dq_gold publish "$@"; }
C="./c.sh exec -T ${DATA_ROOT:+-e DATA_ROOT=$DATA_ROOT} client"; J=/app/jobs
echo "RUN_ID=$RUN_ID"
for step in "$@"; do
  if [ "$step" = bq2_log ]; then  # số task theo máy, byte shuffle của job BQ2 vừa chạy, theo từng stage
    $C python3 /app/bench/parse_eventlog.py --by stage "$(awk '/^APP /{print $2}' "$LOGS/${LABEL}_bq2.log" | tr -d '\r')" > "$OUT/bq2_stages.csv"; continue
  fi
  case $step in
    bronze) cmd="python3 -B $J/bronze.py ${FORCE:+--force}";;
    ref) cmd="$J/submit.sh $J/silver_ref.py";;
    events) cmd="$J/submit.sh $J/silver_events.py";;
    three_sixty) cmd="$J/submit.sh $J/silver_360.py";;
    tracking) cmd="$J/submit.sh $J/silver_tracking.py";;
    dq) cmd="$J/submit.sh $J/dq.py --run-id $RUN_ID --stage silver --counts";;
    bq3) cmd="$J/submit.sh $J/gold_bq3.py --run-id $RUN_ID ${AS_OF:+--as-of $AS_OF}";;
    bq[1245]|evidence) cmd="$J/submit.sh $J/gold_$step.py --run-id $RUN_ID";;
    dq_gold) cmd="$J/submit.sh $J/dq.py --run-id $RUN_ID --stage gold";;
    publish) cmd="$J/submit.sh --py-files /app/stream/sink.py,$J/load_cassandra.py $J/publish.py --run-id $RUN_ID --serve";;
    check_gold) cmd="$J/submit.sh $J/check_gold.py --run-id $RUN_ID";;
    d13) cmd="$J/submit.sh $J/dq.py --run-id $RUN_ID --stage stream --replay ${REPLAY:?đặt REPLAY=r1} --match ${MATCH:-3754290}";;
    fingerprint) cmd="$J/submit.sh $J/fingerprint.py";;
    mr) cmd="$J/mapreduce.sh && $J/submit.sh $J/mr_compare.py ${DATA_ROOT:-/data}/tmp/mr_out";;
    *) echo "không có bước $step"; exit 1;;
  esac
  t0=$(date +%s); started=$(date -u +%FT%TZ); log="$LOGS/${LABEL}_$step.log"
  echo "== $step"
  rc=0
  $C bash -c "$cmd" 2>&1 | grep --line-buffered -vE '^[0-9]{2}/[0-9]{2}/[0-9]{2} .* (INFO|WARN) |^WARNING|YARN_CONF_DIR|^$|^Using |^Setting default|^To adjust|^\s+(client token|diagnostics|ApplicationMaster|queue|start time|final status|tracking URL|user|ApplicationMaster host|ApplicationMaster RPC port):' | tee "$log" || rc=${PIPESTATUS[0]}
  python3 collect.py "$log" "$OUT" --label "$LABEL" --run-id "$RUN_ID" --started "$started" --wall $(( $(date +%s) - t0 ))
  [ "$rc" = 0 ] || { echo "DỪNG ở bước $step, mã $rc"; exit "$rc"; }
done
