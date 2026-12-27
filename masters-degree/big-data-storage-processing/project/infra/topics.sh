#!/bin/bash
# Chạy trong container kafka1. Chạy lại được.
K="/opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka1:9092,kafka2:9092,kafka3:9092"
mk(){ $K --create --if-not-exists --topic "$1" --partitions "$2" --replication-factor 3 \
      --config min.insync.replicas=2 --config retention.ms="$3" --config retention.bytes="$4" --config segment.bytes=33554432; }
mk match.events   6 604800000 134217728
mk match.tracking 6 7200000   67108864
mk match.dlq      1 604800000 67108864
$K --describe
