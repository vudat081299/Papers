# Lệnh ngắn. Gọi từ project/: make -C infra <lệnh>. Đổi profile: make -C infra up P=stream
P ?= batch
.PHONY: help download sample verify fetch build up down ps check batch gold test-gate test logs clean clean-tmp nuke
help:            ## danh sách lệnh
	@grep -E '^[a-z-]+:.*##' Makefile | sed -E 's/:.*## /\t/' | expand -t 14
download:        ## tải đủ dữ liệu vào STATSBOMB_DIR, SKILLCORNER_DIR (17 GB)
	python3 -I download.py
sample:          ## tải bản nhỏ 50 trận; .env phải trỏ tới thư mục riêng
	python3 -I download.py --sample 50
verify:          ## tính lại SHA-256 gộp của dữ liệu đã tải
	python3 -I download.py --verify
fetch:           ## tải wheel và jar để dựng image
	./fetch.sh
build: fetch     ## dựng hai image
	docker build -t matchlab/node:1.0 -f node.Dockerfile .
	docker build -t matchlab/dash:1.0 -f dash.Dockerfile .
up:              ## bật profile P=batch|stream|publish|serve, giữ dữ liệu
	./up.sh $(P)
down:            ## tắt hết, giữ dữ liệu
	./c.sh --profile '*' stop
ps:              ## trạng thái container
	./c.sh ps
check:           ## nghiệm thu profile đang bật
	./check.sh
batch:           ## Bronze, Silver, kiểm chất lượng, MapReduce (cần P=batch)
	./run_batch.sh
gold:            ## Gold → D10, D11 → Cassandra → Trino → đếm lại → đổi con trỏ (cần P=publish); AS_OF=2016-02-06 là mốc của BQ3
	./run_batch.sh gold
test-gate:       ## làm hỏng một bản Gold thật: luật chặn trượt thì con trỏ đứng yên (cần P=publish, đã có bản công bố)
	./c.sh exec -T client /app/jobs/tests/run_bad_gold.sh
test:            ## phép thử với dữ liệu bẩn và công bố (cần P=batch, đã có Bronze)
	./c.sh exec -T client /app/jobs/tests/run_tests.sh
clean-tmp:       ## xoá /data/tmp, log Spark, log YARN trên HDFS
	./c.sh exec -T client hdfs dfs -rm -r -f -skipTrash /data/tmp /data/spark-logs /tmp/logs
clean:           ## tắt và xoá container, mạng; giữ dữ liệu, wheel, jar
	./c.sh --profile '*' down
nuke:            ## XOÁ cả dữ liệu HDFS, Kafka, Cassandra (hỏi lại)
	@read -p "Xoá mọi volume? gõ xoa: " a; [ "$$a" = xoa ] && ./c.sh --profile '*' down -v
