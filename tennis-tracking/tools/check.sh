#!/bin/sh
# Cổng của tennis-tracking/: hằng số hai bên khớp nhau, test Python, test Swift của TennisCore.
# Thiếu numpy hay Swift thì phần ấy BỎ QUA và in ra; trên Mac có Xcode thì chạy đủ. PYTHON=<python khác> để đổi môi trường.
set -u
cd "$(git rev-parse --show-toplevel)/tennis-tracking" || exit 1
PY=${PYTHON:-python3}
python3 tools/check-contract.py || exit 1
if "$PY" -c 'import numpy, scipy, pandas, pytest' 2>/dev/null; then
  out=$(cd analysis && "$PY" -m pytest -q 2>&1) || { printf '%s\n' "$out" | tail -40; exit 1; }
  printf 'analysis: %s\n' "$(printf '%s\n' "$out" | tail -1)"
else
  echo "tennis-tracking: BỎ QUA test Python — thiếu numpy, scipy, pandas hoặc pytest"
fi
if command -v swift >/dev/null 2>&1; then
  out=$(cd app/TennisCore && swift test 2>&1) || { printf '%s\n' "$out" | tail -40; exit 1; }
  printf 'TennisCore: %s\n' "$(printf '%s\n' "$out" | grep 'Executed' | tail -1)"
  if [ "$(uname)" = Linux ]; then
    out=$(bash app/PhoneTests/Linux/run.sh 2>&1) || { printf '%s\n' "$out" | tail -40; exit 1; }
    printf 'Phone: %s\n' "$(printf '%s\n' "$out" | grep 'Executed' | tail -1)"
  else
    echo "Phone: chạy test trong Xcode (Cmd-U)"
  fi
else
  echo "tennis-tracking: BỎ QUA test Swift — máy này không có swift"
fi
