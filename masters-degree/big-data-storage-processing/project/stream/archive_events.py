"""App lưu trữ của lớp luồng: ghi NGUYÊN VĂN mọi tin của match.events xuống HDFS, kể cả tin hỏng, trùng, trễ.

submit_stream.sh archive-events archive_events.py --checkpoint /data/checkpoint/archive_events

Đây là master dataset của lớp luồng: /data/bronze/stream_events, Parquet, chỉ ghi thêm. Không giải mã, không lọc: job lô tự làm lại từ đầu.
Tách khỏi speed_events.py: hai app có offset và checkpoint riêng, app này chết thì BQ3 vẫn chạy, bật lại thì đọc tiếp chỗ dừng.
Sink file của Spark ghi danh sách file vào _spark_metadata: mỗi tin đúng một lần, kể cả khi app bị mở lại giữa batch.
"""
import argparse

from pyspark.sql import SparkSession

ap = argparse.ArgumentParser()
ap.add_argument("--checkpoint", required=True)
ap.add_argument("--out", default="/data/bronze/stream_events")
ap.add_argument("--trigger", default="60 seconds")
ap.add_argument("--seconds", type=int, help="tự dừng sau số giây này; bỏ trống thì chạy mãi")
a = ap.parse_args()
s = SparkSession.builder.appName("archive-events").getOrCreate()
s.sparkContext.setLogLevel("ERROR")
raw = (s.readStream.format("kafka").option("kafka.bootstrap.servers", "kafka1:9092,kafka2:9092,kafka3:9092").option("subscribe", "match.events").option("startingOffsets", "earliest").load()
       .selectExpr("key", "value", "topic", "partition", "offset", "timestamp kafka_time"))
# coalesce(1): sáu partition Kafka gộp vào một file mỗi phút, không shuffle, để không sinh bệnh file nhỏ
q = (raw.coalesce(1).writeStream.queryName("archive_events").format("parquet").option("compression", "zstd").option("path", a.out).option("checkpointLocation", a.checkpoint)
     .trigger(processingTime=a.trigger).start())
q.awaitTermination(a.seconds)
q.stop()
