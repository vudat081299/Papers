#!/usr/bin/env python3
"""Map: mỗi đường chuyền thành công cho khoá 'đội|cột|hàng' trên lưới sân 6x5, giá trị 1."""
import json
import sys

for line in sys.stdin:
    if '"Pass"' not in line:  # lọc thô trước khi parse, vì parse JSON là phần đắt nhất
        continue
    e = json.loads(line)
    p = e.get("pass")
    if p and "outcome" not in p:  # không có outcome nghĩa là thành công (Q13)
        x, y = e["location"][:2]
        print(f"{e['team']['id']}|{min(int(x // 20), 5)}|{min(int(y // 16), 4)}\t1")
