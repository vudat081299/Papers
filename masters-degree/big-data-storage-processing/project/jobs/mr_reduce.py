#!/usr/bin/env python3
"""Reduce, cũng dùng làm combiner: cộng các số cùng khoá. Đầu vào đã xếp theo khoá."""
import sys

key, total = None, 0
for line in sys.stdin:
    k, v = line.rstrip("\n").split("\t")
    if k != key:
        if key is not None:
            print(key, total, sep="\t")
        key, total = k, 0
    total += int(v)
if key is not None:
    print(key, total, sep="\t")
