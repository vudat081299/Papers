#!/bin/bash
# Cổng của tennis-tracking/. Dùng: check.sh [--strict] [phần ...]; không nêu phần nào thì chạy cả sáu.
#   contract  hằng số Swift và Python khớp nhau
#   design    màn hình iPhone dùng component chung, không tự vẽ lại
#   python    test của analysis/: cần numpy, scipy, pandas, pytest; đổi môi trường bằng PYTHON=<python khác>
#   web       số trên hai trang tennis, trang thiết kế hệ thống khớp với code: cần node
#   swift     test của TennisCore: cần swift
#   phone     test phần tính của app iPhone: cần Linux có swift; trên Mac thì chạy trong Xcode (Cmd-U)
# Máy thiếu công cụ thì phần ấy bị bỏ và dòng cuối nói rõ. --strict: bỏ phần nào cũng là lỗi (mã 1).
set -u
cd "$(git rev-parse --show-toplevel)/tennis-tracking" || exit 1
PY=${PYTHON:-python3}
strict=0 parts=() ran=() skipped=()
for arg in "$@"; do
  case $arg in
    --strict) strict=1 ;;
    contract|design|python|web|swift|phone) parts+=("$arg") ;;
    *) echo "Không có phần nào tên $arg."; exit 1 ;;
  esac
done
[ ${#parts[@]} -gt 0 ] || parts=(contract design python web swift phone)

skip() { skipped+=("$1"); echo "BỎ QUA $1: $2"; }
# run <phần> <mẫu của dòng kết quả> <lệnh...>: đạt thì in dòng kết quả, sai thì in 40 dòng cuối, các dòng lỗi, rồi dừng.
run() {
  local part=$1 line=$2 out; shift 2
  out=$("$@" 2>&1) || { printf '%s\n' "$out" | tail -40; printf '%s\n' "$out" | grep -E ' error: |^FAILED ' | sort -u | head -20; echo "SAI: $part"; exit 1; }
  ran+=("$part"); echo "$part: $(printf '%s\n' "$out" | grep -E "$line" | tail -1)"
}
in_folder() { cd "$1" && shift && "$@"; }
verify_web() { python3 ../pages/tools/verify-tennis-dashboard.py && python3 ../pages/tools/verify-tennis-tracking.py && python3 ../pages/tools/verify-tennis-fake-iphone.py && node tools/check-contract-doc.cjs; }

for part in "${parts[@]}"; do
  case $part in
    contract) run contract 'hằng số' python3 tools/check-contract.py ;;
    design) run design 'giao diện' python3 tools/check-design.py ;;
    python)
      if "$PY" -c 'import numpy, scipy, pandas, pytest' 2>/dev/null; then run python passed in_folder analysis "$PY" -m pytest -q
      else skip python "thiếu numpy, scipy, pandas hoặc pytest; cách cài ở analysis/README.md"; fi ;;
    web) if command -v node >/dev/null; then run web 'phép kiểm|hợp đồng' verify_web; else skip web "máy này không có node"; fi ;;
    swift) if command -v swift >/dev/null; then run swift Executed in_folder app/TennisCore swift test; else skip swift "máy này không có swift"; fi ;;
    phone)
      if ! command -v swift >/dev/null; then skip phone "máy này không có swift"
      elif [ "$(uname)" != Linux ]; then skip phone "trên Mac hãy chạy trong Xcode (Cmd-U)"
      else run phone Executed bash app/PhoneTests/Linux/run.sh; fi ;;
  esac
done

echo "Đã kiểm ${#ran[@]}/${#parts[@]} phần: ${ran[*]:-không phần nào}."
[ ${#skipped[@]} -eq 0 ] && exit 0
echo "CHƯA KIỂM: ${skipped[*]}. Đừng coi lần chạy này là đạt hết."
exit $strict
