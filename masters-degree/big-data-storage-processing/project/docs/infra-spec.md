# Dựng cụm

Đọc `architecture.md` trước để biết vì sao. File này chỉ nói làm gì.
Mọi file cấu hình dưới đây đã chạy thật với ba profile. Chép nguyên văn, đừng tự gõ lại.

Đường dẫn tính từ `project/`.

## 1. Cần có

- Linux, Docker 24 trở lên, Compose v2.20 trở lên, 4 core, 15 GB RAM, 60 GB đĩa trống (dữ liệu gốc 17, image và cache khoảng 20, lúc chạy khoảng 17).
- Python 3.10 trở lên trên máy chủ để tải dữ liệu.
- Không cần Java, Spark hay Hadoop trên máy chủ.

## 2. Cây thư mục phải tạo

```text
infra/
  compose.yml  batch.env  stream.env  serve.env  .env.example
  node.Dockerfile  dash.Dockerfile  entrypoint.sh
  requirements-node.txt  requirements-dash.txt  jars.txt
  conf/        core-site.xml hdfs-site.xml yarn-site.xml mapred-site.xml capacity-scheduler.xml hadoop-env.sh
  trino/       config.properties jvm.config catalog/lake.properties catalog/cassandra.properties
  cassandra/   schema.cql
  topics.sh  fetch.sh  up.sh  c.sh  check.sh
  download.py  data-manifest.json
  wheels/  wheels-dash/  jars/      <- fetch.sh tạo, không commit
src/           <- mã Python của job, mount vào /app trong container client
dashboard/     <- app.py
```

- `.gitignore`: `infra/.env`, `infra/.profile`, `infra/wheels*/`, `infra/jars/`.
- Dữ liệu gốc nằm **ngoài** repo. Đường dẫn khai trong `infra/.env`.

## 3. Tải dữ liệu: `infra/download.py`

Repo bắt buộc có script này. Gộp hai script đã dùng thành một file, chỉ dùng thư viện chuẩn.

| Nguồn | Ghim ở | Địa chỉ |
|---|---|---|
| StatsBomb Open Data | commit `4b73468fc5b0f1950f9f66fada70ad3a4f9327cb` | `raw.githubusercontent.com/statsbomb/open-data/<sha>/data/…` |
| SkillCorner, file JSON | commit `4340d274572876239c154c90bc507a9b3250a656` | `raw.githubusercontent.com/SkillCorner/opendata/<sha>/data/…` |
| SkillCorner, tracking (Git LFS) | cùng commit | `media.githubusercontent.com/media/SkillCorner/opendata/<sha>/data/…` |

Phải làm được:

- Đọc `competitions.json` → `matches/` → danh sách trận. three-sixty chỉ tải trận có `match_status_360` = `available`.
- Tải song song 24 luồng (tracking 4 luồng), thử lại 5 lần, ghi ra `.part` rồi `os.replace`. Chạy lại thì bỏ qua file đã có.
- File không parse được thì **vẫn giữ và vẫn tính là tải xong**. Nó là ca thật cho khu cách ly: `three-sixty/3845506.json`.
- Tracking: tải địa chỉ `raw…` trả về một file con trỏ có `oid sha256:`. Dùng số ấy kiểm file tải từ `media…`.
- In: số file, tổng byte, danh sách lỗi. Kết quả mong đợi: events 3.961; lineups 3.961; matches 80; three-sixty 426 (một file hỏng); tracking 20.
- Có `--focus` chỉ tải Premier League 2015/16 (`matches/2/27.json`, 380 trận) để thành viên khác thử nhanh.
- In ghi công StatsBomb và SkillCorner theo điều khoản của họ.

## 4. Tải thư viện: `infra/fetch.sh`

Container không ra mạng. Mọi thứ tải ở máy chủ rồi COPY vào image.

`jars.txt` (từ `https://repo1.maven.org/maven2/`):

```text
org/apache/spark/spark-sql-kafka-0-10_2.13/4.0.1/spark-sql-kafka-0-10_2.13-4.0.1.jar
org/apache/spark/spark-token-provider-kafka-0-10_2.13/4.0.1/spark-token-provider-kafka-0-10_2.13-4.0.1.jar
org/apache/kafka/kafka-clients/3.9.1/kafka-clients-3.9.1.jar
org/apache/commons/commons-pool2/2.12.0/commons-pool2-2.12.0.jar
```

`requirements-node.txt` (Python 3.10):

```text
cassandra_driver==3.30.1
click==8.5.1
confluent_kafka==2.16.2
deprecated==1.3.1
geomet==1.1.0
numpy==2.2.6
pandas==2.3.3
pyarrow==21.0.0
python_dateutil==3.0.0
pytz==2026.6
setuptools==84.2.1
six==1.17.0
typing_extensions==4.16.0
tzdata==2026.6
wrapt==2.5.2
```

`requirements-dash.txt` (Python 3.12):

```text
altair==6.4.0
anyio==4.16.0
attrs==26.1.0
cassandra_driver==3.30.1
certifi==2026.11.20
charset_normalizer==3.5.3
click==8.5.1
confluent_kafka==2.16.2
deprecated==3.0.1
geomet==1.1.0
h11==0.16.0
idna==3.22
itsdangerous==2.2.0
jinja2==3.1.6
jsonschema==4.26.0
jsonschema_specifications==2025.9.1
lz4==4.4.5
markupsafe==3.0.4
narwhals==2.31.0
numpy==2.5.5
packaging==26.4
pandas==3.1.2
pillow==13.0.0
plotly==7.3.0
protobuf==7.37.1
pyarrow==26.0.1
pydeck==0.9.4
python_dateutil==4.0.0
python_multipart==0.0.37
pytz==2026.6
referencing==0.37.0
requests==2.34.2
rpds_py==2026.12.2
starlette==1.11.2
streamlit==1.69.0
trino==0.341.0
typing_extensions==4.16.0
tzdata==2026.6
tzlocal==5.4.5
urllib3==2.8.1
uvicorn==0.58.0
watchdog==7.1.1
websockets==17.4
wrapt==2.5.2
zstandard==0.26.0
```

```bash
#!/bin/bash
# fetch.sh: tải wheel và jar về infra/. Chạy lại được.
set -euo pipefail; cd "$(dirname "$0")"; mkdir -p wheels wheels-dash jars
P="--platform manylinux2014_x86_64 --platform manylinux_2_17_x86_64 --platform manylinux_2_24_x86_64 --platform manylinux_2_28_x86_64"
python3 -m pip download -q --no-deps --only-binary=:all: --python-version 3.10 $P -d wheels      -r requirements-node.txt
python3 -m pip download -q --no-deps --only-binary=:all: --python-version 3.12 $P -d wheels-dash -r requirements-dash.txt
while read -r p; do f=jars/$(basename "$p"); [ -s "$f" ] || curl -fsS --retry 5 -o "$f" "https://repo1.maven.org/maven2/$p"; done < jars.txt
ls jars | wc -l   # phải là 4
```

- Phải có `--no-deps` và ghim đủ gói phụ thuộc. pip tính điều kiện `python_version` theo Python của máy chủ, nên thiếu `typing_extensions` khi máy chủ dùng Python mới hơn 3.10.
- Máy arm64 (Mac M1 trở lên): đổi `x86_64` thành `aarch64`. **Chưa kiểm.**

## 5. Image

| Image | Nguồn | Digest đã kiểm |
|---|---|---|
| `matchlab/node:1.0` | tự dựng, 3,9 GB | – |
| `matchlab/dash:1.0` | tự dựng, 1,3 GB | – |
| `apache/hadoop:3.4.1` | chỉ để chép `/opt/hadoop` lúc dựng | `sha256:69ffa973…` |
| `apache/spark:4.0.1-scala2.13-java17-python3-ubuntu` | nền của node; cùng digest với tag `4.0.1` | `sha256:acfe7e06…` |
| `apache/kafka:4.1.0` | | `sha256:bff074a5…` |
| `cassandra:5.0.9` | | `sha256:f65a731d…` |
| `trinodb/trino:477` | | `sha256:ada485e4…` |
| `python:3.12-slim` | nền của dashboard | `sha256:df5f432e…` |

`node.Dockerfile`:

```dockerfile
FROM apache/hadoop:3.4.1 AS h
USER root
RUN rm -rf /opt/hadoop/share/doc /opt/hadoop/share/hadoop/tools/lib/bundle-*.jar /opt/hadoop/share/hadoop/tools/sources /opt/hadoop/share/hadoop/*/sources /opt/hadoop/share/hadoop/*/test
FROM apache/spark:4.0.1-scala2.13-java17-python3-ubuntu
USER root
COPY --from=h /opt/hadoop /opt/hadoop
COPY wheels /tmp/wheels
RUN python3 -m pip install --no-index --find-links /tmp/wheels numpy pandas pyarrow cassandra-driver confluent-kafka && rm -rf /tmp/wheels
COPY jars/ /opt/spark/jars/
COPY conf/ /opt/hadoop/etc/hadoop/
COPY entrypoint.sh /entrypoint.sh
RUN useradd -u 1000 -m -s /bin/bash hadoop && mkdir -p /data /tmp/hadoop-logs && chown -R hadoop /data /tmp/hadoop-logs && chmod 755 /entrypoint.sh && ldconfig
ENV HADOOP_HOME=/opt/hadoop HADOOP_CONF_DIR=/opt/hadoop/etc/hadoop YARN_CONF_DIR=/opt/hadoop/etc/hadoop HADOOP_MAPRED_HOME=/opt/hadoop PYSPARK_PYTHON=/usr/bin/python3 SPARK_LOCAL_DIRS=/data/spark-local PATH=/opt/java/openjdk/bin:/opt/spark/bin:/opt/hadoop/bin:/opt/hadoop/sbin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
USER hadoop
WORKDIR /home/hadoop
ENTRYPOINT ["/usr/bin/tini","--","/entrypoint.sh"]
```

`dash.Dockerfile`:

```dockerfile
FROM python:3.12-slim
COPY wheels-dash /w
RUN pip install --no-index --find-links /w streamlit plotly trino cassandra-driver confluent-kafka pandas && rm -rf /w
```

`entrypoint.sh`:

```bash
#!/bin/bash
# ROLES: namenode | resourcemanager | "datanode nodemanager" | client
set -e
export NM_MEM_MB=${NM_MEM_MB:-2048} NM_VCORES=${NM_VCORES:-2}
case "$ROLES" in
 client) exec sleep infinity;;
 namenode) [ -d /data/nn/current ] || hdfs namenode -format -nonInteractive -clusterId matchlab; exec hdfs namenode;;
 resourcemanager) exec yarn resourcemanager;;
esac
for r in $ROLES; do case $r in nodemanager) yarn --daemon start nodemanager;; *) hdfs --daemon start $r;; esac; done
trap 'kill $(cat /tmp/hadoop-*.pid) 2>/dev/null; exit 0' TERM INT
while ! ls /tmp/hadoop-logs/*.log >/dev/null 2>&1; do sleep 1; done; tail -F /tmp/hadoop-logs/*.log & wait
```

```bash
cd infra && ./fetch.sh
docker build -t matchlab/node:1.0 -f node.Dockerfile .
docker build -t matchlab/dash:1.0 -f dash.Dockerfile .
```

Nghiệm thu image:

```bash
docker run --rm --entrypoint bash matchlab/node:1.0 -c 'hadoop version | head -1; java -version 2>&1 | head -1; python3 --version; hadoop checknative 2>/dev/null | grep -E "^(zlib|bzip2|zstd)"; python3 -c "import cassandra, confluent_kafka, pandas, pyarrow; print(\"ok\")"'
```

Mong đợi: `Hadoop 3.4.1`, Java `17`, `Python 3.10.12`, ba dòng `true`, `ok`. Dòng lỗi về `libcrypto.so` là vô hại.

## 6. Cấu hình

### `compose.yml`

```yaml
name: matchlab
x-node: &node
  image: matchlab/node:1.0
  networks: [bd]
x-worker: &worker
  <<: *node
  environment: &wenv
    ROLES: "${WORKER_ROLES:-datanode nodemanager}"
    NM_MEM_MB: "${NM_MEM_MB:-2560}"
    NM_VCORES: "${NM_VCORES:-2}"
  mem_limit: ${WORKER_MEM:-3g}
  memswap_limit: ${WORKER_MEM:-3g}
  depends_on: {namenode: {condition: service_healthy}}
  healthcheck:
    test: ["CMD-SHELL","curl -sf localhost:9864/ >/dev/null && { ! echo $$ROLES | grep -q nodemanager || curl -sf localhost:8042/node >/dev/null; }"]
    interval: 5s
    timeout: 5s
    retries: 24
x-kafka: &kafka
  image: apache/kafka:4.1.0
  networks: [bd]
  mem_limit: 640m
  profiles: [stream]
  healthcheck:
    test: ["CMD-SHELL","/opt/kafka/bin/kafka-broker-api-versions.sh --bootstrap-server localhost:9092 >/dev/null 2>&1"]
    interval: 10s
    timeout: 20s
    retries: 12
x-kenv: &kenv
  CLUSTER_ID: "5L6g3nShT-eMCtK--X86sw"
  KAFKA_PROCESS_ROLES: broker,controller
  KAFKA_CONTROLLER_QUORUM_VOTERS: 1@kafka1:9093,2@kafka2:9093,3@kafka3:9093
  KAFKA_LISTENERS: PLAINTEXT://:9092,CONTROLLER://:9093
  KAFKA_LISTENER_SECURITY_PROTOCOL_MAP: PLAINTEXT:PLAINTEXT,CONTROLLER:PLAINTEXT
  KAFKA_CONTROLLER_LISTENER_NAMES: CONTROLLER
  KAFKA_INTER_BROKER_LISTENER_NAME: PLAINTEXT
  KAFKA_DEFAULT_REPLICATION_FACTOR: 3
  KAFKA_MIN_INSYNC_REPLICAS: 2
  KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 3
  KAFKA_TRANSACTION_STATE_LOG_REPLICATION_FACTOR: 3
  KAFKA_TRANSACTION_STATE_LOG_MIN_ISR: 2
  KAFKA_AUTO_CREATE_TOPICS_ENABLE: "false"
  KAFKA_LOG_DIRS: /var/lib/kafka/data
  KAFKA_HEAP_OPTS: "-Xms256m -Xmx256m"
x-cass: &cass
  image: cassandra:5.0.9
  networks: [bd]
  mem_limit: 1200m
  environment: &cenv
    CASSANDRA_CLUSTER_NAME: matchlab
    CASSANDRA_SEEDS: cassandra1
    CASSANDRA_ENDPOINT_SNITCH: GossipingPropertyFileSnitch
    CASSANDRA_DC: dc1
    MAX_HEAP_SIZE: 512M
    HEAP_NEWSIZE: 128M
  healthcheck:
    test: ["CMD-SHELL","cqlsh -e 'select now() from system.local' >/dev/null 2>&1"]
    interval: 10s
    timeout: 15s
    retries: 30
services:
  namenode:
    <<: *node
    hostname: namenode
    environment: {ROLES: namenode}
    mem_limit: 640m
    ports: ["127.0.0.1:9870:9870"]
    volumes: [nn:/data]
    healthcheck: {test: ["CMD-SHELL","curl -sf localhost:9870/ >/dev/null"], interval: 5s, retries: 24}
  resourcemanager:
    <<: *node
    hostname: resourcemanager
    environment: {ROLES: resourcemanager}
    mem_limit: 640m
    profiles: [batch,stream]
    ports: ["127.0.0.1:8088:8088"]
    healthcheck: {test: ["CMD-SHELL","curl -sf localhost:8088/cluster >/dev/null"], interval: 5s, retries: 24}
  worker1: {<<: *worker, hostname: worker1, volumes: [w1:/data]}
  worker2: {<<: *worker, hostname: worker2, volumes: [w2:/data]}
  worker3: {<<: *worker, hostname: worker3, volumes: [w3:/data]}
  client:
    <<: *node
    hostname: client
    environment: {ROLES: client}
    mem_limit: ${CLIENT_MEM:-1536m}
    volumes:
      - ../src:/app:ro
      - ${STATSBOMB_DIR:?}:/raw/statsbomb:ro
      - ${SKILLCORNER_DIR:?}:/raw/skillcorner:ro
  kafka1: {<<: *kafka, hostname: kafka1, volumes: [k1:/var/lib/kafka/data], environment: {<<: *kenv, KAFKA_NODE_ID: 1, KAFKA_ADVERTISED_LISTENERS: "PLAINTEXT://kafka1:9092"}}
  kafka2: {<<: *kafka, hostname: kafka2, volumes: [k2:/var/lib/kafka/data], environment: {<<: *kenv, KAFKA_NODE_ID: 2, KAFKA_ADVERTISED_LISTENERS: "PLAINTEXT://kafka2:9092"}}
  kafka3: {<<: *kafka, hostname: kafka3, volumes: [k3:/var/lib/kafka/data], environment: {<<: *kenv, KAFKA_NODE_ID: 3, KAFKA_ADVERTISED_LISTENERS: "PLAINTEXT://kafka3:9092"}}
  cassandra1: {<<: *cass, hostname: cassandra1, environment: {<<: *cenv, CASSANDRA_RACK: rack1}, profiles: [stream,serve], volumes: [c1:/var/lib/cassandra]}
  cassandra2: {<<: *cass, hostname: cassandra2, environment: {<<: *cenv, CASSANDRA_RACK: rack2}, profiles: [stream,serve], volumes: [c2:/var/lib/cassandra], depends_on: {cassandra1: {condition: service_healthy}}}
  cassandra3: {<<: *cass, hostname: cassandra3, environment: {<<: *cenv, CASSANDRA_RACK: rack3}, profiles: [stream,serve], volumes: [c3:/var/lib/cassandra], depends_on: {cassandra2: {condition: service_healthy}}}
  trino:
    image: trinodb/trino:477
    networks: [bd]
    hostname: trino
    profiles: [serve]
    mem_limit: 2560m
    ports: ["127.0.0.1:8080:8080"]
    volumes: ["./trino/jvm.config:/etc/trino/jvm.config:ro","./trino/config.properties:/etc/trino/config.properties:ro","./trino/catalog:/etc/trino/catalog:ro"]
  dashboard:
    image: matchlab/dash:1.0
    networks: [bd]
    profiles: [stream, serve]
    mem_limit: 384m
    ports: ["127.0.0.1:8501:8501"]
    volumes: ["../dashboard:/app:ro"]
    command: streamlit run /app/app.py --server.headless true --browser.gatherUsageStats false
    healthcheck: {test: ["CMD-SHELL","python -c \"import urllib.request as u;u.urlopen('http://localhost:8501/_stcore/health')\""], interval: 10s, retries: 12}
networks: {bd: {}}
volumes: {nn: , w1: , w2: , w3: , k1: , k2: , k3: , c1: , c2: , c3: }
```

### Biến môi trường theo profile

`.env` (chép từ `.env.example`, sửa đường dẫn):

```text
STATSBOMB_DIR=/đường/dẫn/open-data/data
SKILLCORNER_DIR=/đường/dẫn/skillcorner
```

| Biến | `batch.env` | `stream.env` | `serve.env` |
|---|---|---|---|
| `WORKER_ROLES` | `datanode nodemanager` | `datanode nodemanager` | `datanode` |
| `WORKER_MEM` | `3200m` | `2560m` | `640m` |
| `NM_MEM_MB` | `2816` | `2048` | `1024` |
| `NM_VCORES` | `2` | `3` | `1` |
| `CLIENT_MEM` | `1536m` | `768m` | `768m` |

### `conf/`

`core-site.xml`

```xml
<configuration>
<property><name>fs.defaultFS</name><value>hdfs://namenode:8020</value></property>
<property><name>hadoop.http.staticuser.user</name><value>hadoop</value></property>
<property><name>io.file.buffer.size</name><value>131072</value></property>
</configuration>
```

`hdfs-site.xml`

```xml
<configuration>
<property><name>dfs.replication</name><value>3</value></property>
<property><name>dfs.blocksize</name><value>134217728</value></property>
<property><name>dfs.namenode.name.dir</name><value>file:///data/nn</value></property>
<property><name>dfs.datanode.data.dir</name><value>file:///data/dn</value></property>
<property><name>dfs.namenode.rpc-bind-host</name><value>0.0.0.0</value></property>
<property><name>dfs.namenode.http-bind-host</name><value>0.0.0.0</value></property>
<property><name>dfs.namenode.heartbeat.recheck-interval</name><value>15000</value></property>
<property><name>dfs.heartbeat.interval</name><value>3</value></property>
<property><name>dfs.datanode.du.reserved</name><value>1073741824</value></property>
<property><name>dfs.client.block.write.replace-datanode-on-failure.policy</name><value>NEVER</value></property>
<property><name>dfs.permissions.superusergroup</name><value>hadoop</value></property>
</configuration>
```

- `replace-datanode-on-failure.policy=NEVER`: cụm chỉ có 3 DataNode nên không có máy thay. Cụm từ 4 máy thì bỏ dòng này.
- `recheck-interval` 15 giây: coi một DataNode là chết sau 60 giây, thay vì 10 phút 30 giây.

`yarn-site.xml`

```xml
<configuration>
<property><name>yarn.resourcemanager.hostname</name><value>resourcemanager</value></property>
<property><name>yarn.resourcemanager.bind-host</name><value>0.0.0.0</value></property>
<property><name>yarn.nodemanager.aux-services</name><value>mapreduce_shuffle</value></property>
<property><name>yarn.nodemanager.resource.memory-mb</name><value>${env.NM_MEM_MB}</value></property>
<property><name>yarn.nodemanager.resource.cpu-vcores</name><value>${env.NM_VCORES}</value></property>
<property><name>yarn.scheduler.minimum-allocation-mb</name><value>256</value></property>
<property><name>yarn.scheduler.maximum-allocation-mb</name><value>3072</value></property>
<property><name>yarn.nodemanager.vmem-check-enabled</name><value>false</value></property>
<property><name>yarn.nodemanager.pmem-check-enabled</name><value>true</value></property>
<property><name>yarn.log-aggregation-enable</name><value>true</value></property>
<property><name>yarn.nodemanager.remote-app-log-dir</name><value>/tmp/logs</value></property>
<property><name>yarn.nodemanager.local-dirs</name><value>/data/nm-local</value></property>
<property><name>yarn.nodemanager.log-dirs</name><value>/data/nm-logs</value></property>
<property><name>yarn.nm.liveness-monitor.expiry-interval-ms</name><value>60000</value></property>
<property><name>yarn.resourcemanager.am.max-attempts</name><value>4</value></property>
<property><name>yarn.am.liveness-monitor.expiry-interval-ms</name><value>60000</value></property>
<property><name>yarn.nodemanager.disk-health-checker.max-disk-utilization-per-disk-percentage</name><value>95</value></property>
<property><name>yarn.nodemanager.env-whitelist</name><value>JAVA_HOME,HADOOP_COMMON_HOME,HADOOP_HDFS_HOME,HADOOP_CONF_DIR,HADOOP_YARN_HOME,HADOOP_HOME,PATH,LANG,TZ,HADOOP_MAPRED_HOME</value></property>
</configuration>
```

`mapred-site.xml`

```xml
<configuration>
<property><name>mapreduce.framework.name</name><value>yarn</value></property>
<property><name>yarn.app.mapreduce.am.resource.mb</name><value>768</value></property>
<property><name>yarn.app.mapreduce.am.command-opts</name><value>-Xmx512m --add-opens=java.base/java.lang=ALL-UNNAMED</value></property>
<property><name>mapreduce.map.memory.mb</name><value>768</value></property>
<property><name>mapreduce.map.java.opts</name><value>-Xmx384m</value></property>
<property><name>mapreduce.reduce.memory.mb</name><value>768</value></property>
<property><name>mapreduce.reduce.java.opts</name><value>-Xmx384m</value></property>
<property><name>mapreduce.task.io.sort.mb</name><value>100</value></property>
<property><name>mapreduce.application.classpath</name><value>/opt/hadoop/share/hadoop/mapreduce/*:/opt/hadoop/share/hadoop/mapreduce/lib/*</value></property>
</configuration>
```

`capacity-scheduler.xml`: chép từ image Hadoop, sửa đúng một giá trị, `yarn.scheduler.capacity.maximum-am-resource-percent` từ `0.1` thành `0.5`:

```bash
docker run --rm --entrypoint cat apache/hadoop:3.4.1 /opt/hadoop/etc/hadoop/capacity-scheduler.xml > conf/capacity-scheduler.xml
python3 - <<'PY'
import re; p='conf/capacity-scheduler.xml'; s=open(p).read()
s,n=re.subn(r'(maximum-am-resource-percent</name>\s*<value>)0\.1',r'\g<1>0.5',s,count=1); assert n==1; open(p,'w').write(s)
PY
```

`hadoop-env.sh`

```bash
export JAVA_HOME=/opt/java/openjdk
export HADOOP_LOG_DIR=/tmp/hadoop-logs HADOOP_PID_DIR=/tmp
export HADOOP_OPTS="$HADOOP_OPTS --add-opens=java.base/java.lang=ALL-UNNAMED --add-opens=java.base/java.util=ALL-UNNAMED"
export HDFS_NAMENODE_OPTS="-Xmx${NN_HEAP:-384m} -XX:+UseSerialGC"
export HDFS_DATANODE_OPTS="-Xmx${DN_HEAP:-256m} -XX:+UseSerialGC"
export YARN_RESOURCEMANAGER_OPTS="-Xmx${RM_HEAP:-384m} -XX:+UseSerialGC"
export YARN_NODEMANAGER_OPTS="-Xmx${NM_HEAP:-256m} -XX:+UseSerialGC"
export HADOOP_CLIENT_OPTS="-Xmx512m"
```

### `trino/`

`config.properties`

```properties
coordinator=true
node-scheduler.include-coordinator=true
http-server.http.port=8080
discovery.uri=http://localhost:8080
query.max-memory-per-node=768MB
query.max-memory=768MB
memory.heap-headroom-per-node=384MB
```

`jvm.config`

```text
-server
-Xmx1536m
-XX:+UseG1GC
-XX:G1HeapRegionSize=16M
-XX:+ExplicitGCInvokesConcurrent
-XX:+ExitOnOutOfMemoryError
-XX:ReservedCodeCacheSize=256M
-Djdk.attach.allowAttachSelf=true
-Dfile.encoding=UTF-8
-DHADOOP_USER_NAME=hadoop
```

`catalog/lake.properties`

```properties
connector.name=hive
hive.metastore=file
hive.metastore.catalog.dir=hdfs://namenode:8020/warehouse/metastore
hive.metastore.user=hadoop
fs.hadoop.enabled=true
hive.non-managed-table-writes-enabled=true
hive.hdfs.impersonation.enabled=false
hive.max-partitions-per-writers=100
hive.parquet.use-column-names=true
```

`catalog/cassandra.properties`

```properties
connector.name=cassandra
cassandra.contact-points=cassandra1,cassandra2,cassandra3
cassandra.load-policy.dc-aware.local-dc=dc1
cassandra.consistency-level=LOCAL_QUORUM
```

### `topics.sh`

```bash
#!/bin/bash
# Chạy trong container kafka1. Chạy lại được.
K="/opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka1:9092,kafka2:9092,kafka3:9092"
mk(){ $K --create --if-not-exists --topic "$1" --partitions "$2" --replication-factor 3 \
      --config min.insync.replicas=2 --config retention.ms="$3" --config retention.bytes="$4" --config segment.bytes=33554432; }
mk match.events   6 604800000 134217728
mk match.tracking 6 7200000   67108864
mk match.dlq      1 604800000 67108864
$K --describe
```

### `cassandra/schema.cql`

```sql
CREATE KEYSPACE IF NOT EXISTS football
  WITH replication = {'class':'NetworkTopologyStrategy','dc1':3};

-- con trỏ bản Gold đang dùng (một dòng, kind='gold')
CREATE TABLE IF NOT EXISTS football.current_run (kind text PRIMARY KEY, run_id text, published_at timestamp);

-- LÔ. Màn hình trước trận: mọi BQ của một đối thủ ở một trận, một lần đọc
CREATE TABLE IF NOT EXISTS football.pre_match_answer (
  run_id text, match_id bigint, opponent_id int, bq text, rank int, part text, player_id int, label text,
  share double, league_share double, excess double, se double, z double, n int, is_answer boolean,
  PRIMARY KEY ((run_id, match_id, opponent_id), bq, rank, part));

-- LÔ. Từ câu trả lời ra trận: một dòng mỗi (ô, trận)
CREATE TABLE IF NOT EXISTS football.evidence_match (
  run_id text, bq text, team_id int, part text, match_date date, match_id bigint, opponent text, n int, shots int, shot_xg double,
  PRIMARY KEY ((run_id, bq, team_id), part, match_date, match_id))
  WITH CLUSTERING ORDER BY (part ASC, match_date DESC, match_id DESC);

-- LÔ. Từ trận ra pha: BQ1, BQ2, BQ4, BQ5
CREATE TABLE IF NOT EXISTS football.bq_evidence (
  run_id text, bq text, team_id int, part text, match_date date, match_id bigint, period int, event_index int,
  event_id text, event_type text, opponent text, clock text, player_id int, player text,
  x double, y double, end_x double, end_y double, note text, shot_event_id text, shot_xg double,
  PRIMARY KEY ((run_id, bq, team_id), part, match_date, match_id, period, event_index, event_id))
  WITH CLUSTERING ORDER BY (part ASC, match_date DESC, match_id DESC, period ASC, event_index ASC, event_id ASC);

-- LÔ. Bản đồ nhiệt BQ5: lưới 10x10, một dòng mỗi (cầu thủ, trận, ô)
CREATE TABLE IF NOT EXISTS football.player_grid (
  run_id text, team_id int, player_id int, match_date date, match_id bigint, gx int, gy int, n int, player text,
  PRIMARY KEY ((run_id, team_id, player_id), match_date, match_id, gx, gy))
  WITH CLUSTERING ORDER BY (match_date DESC, match_id DESC, gx ASC, gy ASC);

-- LUỒNG. BQ3 theo phút, nhìn từ đội nhà
CREATE TABLE IF NOT EXISTS football.bq3_minute (
  replay_id text, match_id bigint, period int, minute int, home_id int, away_id int,
  d5 int, d15 int, e_home double, r5 double, r15 double, signal text, signal_side text, baseline_run_id text, window_end timestamp,
  PRIMARY KEY ((replay_id, match_id), period, minute))
  WITH CLUSTERING ORDER BY (period DESC, minute DESC) AND default_time_to_live = 604800;

-- LUỒNG. Bằng chứng BQ3 (Pass có x >= 80) và số đối chiếu
CREATE TABLE IF NOT EXISTS football.live_evidence (
  replay_id text, match_id bigint, period int, minute int, event_index int, event_id text,
  team_id int, player text, x double, y double, end_x double, end_y double,
  PRIMARY KEY ((replay_id, match_id), period, minute, event_index, event_id)) WITH default_time_to_live = 604800;
CREATE TABLE IF NOT EXISTS football.match_totals (
  replay_id text, match_id bigint, team_id int, events bigint, passes bigint, shots bigint, goals bigint, xg double,
  last_event_time timestamp, PRIMARY KEY ((replay_id, match_id), team_id)) WITH default_time_to_live = 604800;

-- LUỒNG. Tải tracking: quãng đường và tốc độ theo phút
CREATE TABLE IF NOT EXISTS football.player_load (
  replay_id text, match_id bigint, player_id bigint, minute int, distance_m double, max_speed double, frames int,
  PRIMARY KEY ((replay_id, match_id), player_id, minute)) WITH default_time_to_live = 604800;

-- Màn hình sức khoẻ: một dòng mỗi micro-batch
CREATE TABLE IF NOT EXISTS football.stream_progress (
  query text, day date, ts timestamp, batch_id bigint, input_rows bigint, rows_per_s double, trigger_ms bigint,
  state_rows bigint, late_dropped bigint, dup_dropped bigint, max_lag bigint,
  PRIMARY KEY ((query, day), ts)) WITH CLUSTERING ORDER BY (ts DESC) AND default_time_to_live = 604800;
```

- `part` của BQ3 là phút. Của BQ5 là `<player_id>:tham gia` hoặc `<player_id>:<ô>`, để đọc theo cầu thủ mà không phải quét cả đội. Khoá logic trong `bq.md` (`bq, event_id, part`) vẫn duy nhất trong bảng này.
- Mọi lần ghi và đọc dùng `LOCAL_QUORUM`.
- BQ3 của các trận **đã đá** nằm trong `bq_evidence` với `team_id` là đội có đường chuyền. Trận đang phát đọc `live_evidence`.

## 7. Bật, tắt, đổi profile

`up.sh`

```bash
#!/bin/bash
# up.sh batch|stream|serve : tắt profile cũ, bật profile mới, giữ volume.
set -e; cd "$(dirname "$0")"; P=$1
docker compose --env-file .env --env-file $P.env --profile batch --profile stream --profile serve stop >/dev/null 2>&1 || true
docker compose --env-file .env --env-file $P.env --profile $P up -d --wait
docker compose --env-file .env --env-file $P.env exec -T client hdfs dfsadmin -safemode wait 2>/dev/null
echo "$P" > .profile
```

`c.sh`

```bash
#!/bin/bash
# c.sh <lệnh docker compose>: gọi compose đúng profile đang bật.
cd "$(dirname "$0")"; P=$(cat .profile); exec docker compose --env-file .env --env-file $P.env --profile $P "$@"
```

- Thứ tự khởi động do `depends_on` và healthcheck lo: NameNode → 3 worker; Cassandra 1 → 2 → 3. Kafka ba broker cùng lúc.
- Đổi profile sẽ tạo lại container worker với mức RAM mới. Volume giữ nguyên, dữ liệu không mất.
- Lần đầu bật Cassandra mất khoảng 3 phút rưỡi, vì ba node vào vòng lần lượt.
- `./c.sh down -v` xoá sạch, kể cả dữ liệu HDFS.

Lần đầu:

```bash
./up.sh batch
./up.sh stream
./c.sh exec -T kafka1 bash < topics.sh
./c.sh exec -T cassandra1 cqlsh < cassandra/schema.cql
```

## 8. Nghiệm thu từng dịch vụ

Gom vào `check.sh <profile>`; trượt dòng nào thì thoát mã khác 0. `X` là `./c.sh exec -T`.

| Dịch vụ | Lệnh | Mong đợi |
|---|---|---|
| Mọi container | `./c.sh ps` | `healthy` hết; `client` chỉ cần `Up` |
| HDFS | `X client hdfs dfsadmin -report` | `Live datanodes (3)` |
| HDFS an toàn | `X client hdfs dfsadmin -safemode get` | `Safe mode is OFF` |
| HDFS ghi, đọc | `X client bash -c 'echo hi \| hdfs dfs -put -f - /tmp/t && hdfs dfs -cat /tmp/t && hdfs dfs -stat %r /tmp/t'` | `hi`, `3` |
| HDFS bản sao | `X client hdfs fsck /data` | `Status: HEALTHY`, `Under-replicated blocks: 0` |
| YARN | `X client yarn node -list` | 3 dòng `RUNNING`, tên `worker1` tới `worker3` |
| Spark trên YARN | job `SparkPi` hoặc UDF trả `socket.gethostname()` | tên các worker, `3.10.12` |
| MapReduce | lệnh ở mục 9.3 | `completed successfully`, 10.555 khoá |
| Kafka | `X kafka1 /opt/kafka/bin/kafka-topics.sh --bootstrap-server kafka1:9092 --describe` | 6, 6, 1 partition; `Isr` đủ ba số |
| Cassandra | `X cassandra1 nodetool status` | 3 dòng `UN`, ba rack khác nhau |
| Cassandra lược đồ | `X cassandra1 cqlsh -e 'describe football' \| grep -c 'CREATE TABLE'` | `10` |
| Trino | `X trino trino --execute 'show catalogs'` | `cassandra`, `lake`, `system` |
| Trino đọc HDFS | `X trino trino --execute 'select count(*) from lake.silver.events'` | `13911986` |
| Dashboard | `curl -s localhost:8501/_stcore/health` | `ok` |

## 9. Chạy job

### 9.1. Tham số Spark

Lô, client mode, chạy trong container `client`:

```bash
spark-submit --master yarn --deploy-mode client \
  --driver-memory 900m --num-executors 3 --executor-cores 1 --executor-memory 1200m \
  --conf spark.executor.memoryOverhead=512m \
  --conf spark.sql.shuffle.partitions=12 \
  --conf spark.sql.files.maxPartitionBytes=33554432 \
  --conf spark.yarn.jars='local:/opt/spark/jars/*' \
  /app/<job>.py
```

Luồng, cluster mode, mỗi app một executor hai core:

```bash
spark-submit --master yarn --deploy-mode cluster --name speed-events \
  --driver-memory 640m --conf spark.driver.memoryOverhead=384m \
  --num-executors 1 --executor-cores 2 --executor-memory 900m --conf spark.executor.memoryOverhead=600m \
  --conf spark.sql.shuffle.partitions=3 \
  --conf spark.yarn.jars='local:/opt/spark/jars/*' \
  --conf spark.yarn.maxAppAttempts=4 --conf spark.yarn.submit.waitAppCompletion=false \
  --files /app/sink.py /app/<job>.py
```

- `local:` nghĩa là jar có sẵn trong image của mọi worker. Khỏi chép 405 MB lên HDFS (1,2 GB ba bản).
- `yarn.resourcemanager.am.max-attempts` trong `yarn-site.xml` chặn trên `maxAppAttempts`; đã đặt 4.
- `shuffle.partitions` mặc định 200 làm micro-batch chậm rõ trên máy 4 core.
- Container `client` có `/app`, worker thì không. Job cluster mode phải gửi file phụ bằng `--files`, dữ liệu tĩnh thì để trên HDFS.
- Tạo thư mục trước: `mkdir -p /data/spark-local` trong `client`.

### 9.2. Thứ tự pipeline lô

| Bước | Việc | Đo được |
|---|---|---|
| 1. `ingest.py` | gộp events 32 file, three-sixty 12 file, 4 tiến trình; đưa matches, lineups, tracking | 137–177 giây; 60 giây |
| 2. `silver.py` | lược đồ khai sẵn, sửa Q01, null → `Complete`, kẹp toạ độ, ghép giải | 88–154 giây (chưa gồm sửa Q01) |
| 3. `silver_360.py`, `silver_tracking.py` | mở mảng thành dòng | 33 giây cho three-sixty; tracking chưa đo |
| 4. `gold_bq*.py`, `gold_baseline.py` | BQ1, 2, 4, 5, mức thường BQ3, bằng chứng | chưa viết |
| 5. `dq.py` | luật D1 tới D12 | chưa viết |
| 6. `load_cassandra.py` | nạp bản mới, đếm lại | 4.800 dòng mỗi giây; khoảng 2 phút 20 giây cho 666.000 dòng |
| 7. `publish.py` | đăng ký partition, đổi con trỏ | dưới 1 giây |

`run_all.sh` chạy tuần tự, dừng ở bước lỗi, nhận `RUN_ID`. Chạy lại cùng `RUN_ID` thì ghi đè đúng thư mục ấy.

**Bước 1, cách ly.** Mỗi file gốc: đọc byte, tính sha256, `json.loads`. Lỗi thì chép **nguyên byte** vào `/data/quarantine/<loại>/<file>`, ghi `error` vào `_manifest.jsonl`, đi tiếp. Kết quả thật ở three-sixty: 425 file tốt, 1 file cách ly, lý do `JSONDecodeError: Expecting ',' delimiter: line 92794 column 3 (char 2637824)`.

**Bước 1, không ghi tạm.** Mỗi tiến trình nén và đẩy thẳng qua ống vào `hdfs dfs -put -f - <đích>`. Không tốn đĩa trung gian.

**Bước 2.** Luôn khai lược đồ. Để Spark tự đoán thì phải đọc 9 GB hai lần, và trường hiếm có thể mất. Đọc với `mode=PERMISSIVE` và cột `_corrupt`; dòng có `_corrupt` thì cách ly.

**Bước 4, BQ2.** Đừng viết join theo khoảng thời gian trần: Spark sẽ nhân chéo trong từng trận. Đổi thành join bằng: khoá `(match_id, period, floor(t/5000))`, cho mỗi Pressure thêm bản ở ô kế tiếp, rồi mới lọc đúng khoảng 5 giây và bỏ trùng theo `event_id`.

**Bước 7, đổi con trỏ** (đã chạy thật):

```python
jvm = spark.sparkContext._jvm; hc = spark.sparkContext._jsc.hadoopConfiguration()
P = jvm.org.apache.hadoop.fs.Path; R = jvm.org.apache.hadoop.fs.Options.Rename
fs = jvm.org.apache.hadoop.fs.FileSystem.get(hc)
fs.mkdirs(P('/data/gold/_pointer')); fs.mkdirs(P('/data/gold/_tmp'))
out = fs.create(P(f'/data/gold/_tmp/{run_id}.json'), True)
out.write(bytearray((json.dumps({'run_id': run_id, 'published_at': int(time.time())}) + '\n').encode())); out.close()
opts = spark.sparkContext._gateway.new_array(R, 1); opts[0] = R.OVERWRITE
jvm.org.apache.hadoop.fs.FileContext.getFileContext(hc).rename(
    P(f'/data/gold/_tmp/{run_id}.json'), P('/data/gold/_pointer/current.json'), opts)
```

**Trino, một lần cho mỗi bảng Gold:**

```sql
CREATE SCHEMA IF NOT EXISTS lake.gold WITH (location='hdfs://namenode:8020/warehouse/gold');
CREATE TABLE lake.gold.current_run(run_id varchar, published_at bigint)
  WITH (format='JSON', external_location='hdfs://namenode:8020/data/gold/_pointer');
CREATE TABLE lake.gold.<bảng>_all(<cột>, run_id varchar)
  WITH (format='PARQUET', external_location='hdfs://namenode:8020/data/gold/<bảng>', partitioned_by=ARRAY['run_id']);
CREATE VIEW lake.gold.<bảng> AS
  SELECT t.* FROM lake.gold.<bảng>_all t JOIN lake.gold.current_run c ON t.run_id = c.run_id;
```

Mỗi lần chạy, **trước** khi đổi con trỏ, cho từng bảng: `CALL lake.system.sync_partition_metadata('gold', '<bảng>_all', 'FULL')`.
Bảng Silver cũng vậy: tạo external table với `partitioned_by=ARRAY['competition_id']`, rồi gọi lệnh ấy.

- Trino chỉ bật ở profile `serve`, nên bước này chạy ở đó. Muốn chạy trọn trong `batch` thì bật riêng: `docker compose … --profile batch --profile serve up -d trino` (thêm 1 GB).

### 9.3. MapReduce đối chiếu

```bash
hadoop jar /opt/hadoop/share/hadoop/tools/lib/hadoop-streaming-3.4.1.jar \
  -D mapreduce.job.reduces=2 -D mapreduce.job.running.map.limit=3 \
  -files /app/mr_map.py,/app/mr_red.py \
  -mapper 'python3 mr_map.py' -combiner 'python3 mr_red.py' -reducer 'python3 mr_red.py' \
  -input /data/bronze/events -output /data/tmp/mr_out
```

- Phép tính: đếm đường chuyền thành công theo đội và ô sân 6×5. Phải ra 10.555 khoá, tổng 2.973.962 (Q13).
- `-files` phải đứng trước `-mapper`. Thư mục đích phải chưa có.
- File bắt đầu bằng `_` (như `_manifest.jsonl`) được Hadoop và Spark tự bỏ qua.

### 9.4. Bộ phát lại: `replay.py`

`replay.py --session N --kind events|tracking --speed S [--raw-ts] <match_id…>`, chạy trong `client`.

- Mỗi tin là JSON: `replay_id`, `match_id`, `event_time`, rồi `e` (sự kiện gốc, nguyên vẹn) hoặc `frame`, `period`, `ball`, `players`.
- `replay_id` = `r<N>`. Giờ bóng lăn giả lập = `2030-01-01 15:00 UTC` + N ngày. N phải lớn hơn mọi phiên trước.
- Mốc hiệp, giây: 1 → 0; 2 → 3.900; 3 → 7.200; 4 → 8.400; 5 → 9.600.
- Sửa Q01: đi theo `index`, giữ `timestamp` lớn nhất của từng hiệp; Ball Receipt* lùi quá 10 giây thì lấy số lớn nhất ấy. `--raw-ts` tắt phép sửa, để cho thấy tin bị watermark bỏ.
- Cố ý làm bẩn, `random.Random(7)`: 1% gửi trễ 40 giây, 1% gửi trùng sau 5 giây, 0,1% thêm một bản cắt cụt.
- Producer (`confluent-kafka`): `enable.idempotence=true`, `acks=all`, `compression.type=zstd`, `linger.ms=20`, `delivery.timeout.ms=120000`, key = `str(match_id)`.
- Cuối phiên in: số tin gửi, số được xác nhận, số lỗi. Số lỗi phải là 0.
- Tracking: bỏ khung `period` null và khung rỗng. Dùng số `frame`/10 làm giây.
- Trận tâm điểm: `3754290`. Muốn nhiều trận: các trận cùng ngày trong bốn giải.

### 9.5. Job luồng events

Hai truy vấn chính, thêm hai truy vấn phụ, chung một app. Mỗi truy vấn một checkpoint, trigger 10 giây.

1. `bq3_minute`, update. 2. `live_evidence`, append. 3. `match_totals`, update. 4. `match.dlq`, append, sink Kafka.

Lõi đã khớp 164 trên 164 dòng:

```python
g = (parsed.withWatermark('event_time', '2 minutes')
     .dropDuplicatesWithinWatermark(['replay_id', 'event_id'])
     .join(F.broadcast(baseline), 'match_id'))           # match_id, home_id, away_id, e_home

tilt = F.expr('case when ty=30 and x>=80 then case when tid=away_id then 1 else -1 end else 0 end')
w = (g.where('period in (1,2)').withColumn('f3', tilt)
     .withColumn('w', F.window('event_time', '15 minutes', '1 minute'))
     .withColumn('in5', F.expr('case when event_time >= w.end - interval 5 minutes then f3 else 0 end'))
     .groupBy('replay_id', 'match_id', 'period', 'home_id', 'away_id', 'e_home', 'w')
     .agg(F.sum('f3').cast('int').alias('d15'), F.sum('in5').cast('int').alias('d5')))
# minute = (w.end − đầu hiệp)/60 − 1; giữ 4..44; r5 = d5 − 5e; r15 = d15 − 15e, chỉ khi minute ≥ 14
# vàng: |r5| ≥ 10; đỏ: vàng và r15 cùng dấu, |r15| ≥ 20; signal_side: r5 > 0 là báo cho đội nhà
```

- `period` phải nằm trong khoá: cửa sổ đầu hiệp 2 không được dính cuối hiệp 1.
- **Không lọc trước khi gom.** Phút không có đường chuyền nào vẫn cần một dòng để kết luận.
- Phút đang đá dở cũng có dòng. Dashboard chỉ hiện phút có `window_end` ≤ `last_event_time` của trận.
- Cộng bàn cần cả Own Goal For; `period` 5 không tính.
- Đọc mức thường một lần lúc khởi động, theo con trỏ Gold; ghi `baseline_run_id` vào từng dòng.
- `startingOffsets=earliest`, không đặt `maxOffsetsPerTrigger` (lý do ở `architecture.md` 4.5).

Sink Cassandra: `foreachBatch` → `df.foreachPartition(ghi)`. Trong `ghi`: mở `Cluster` với `TokenAwarePolicy(DCAwareRoundRobinPolicy('dc1'))`, `prepare` câu `INSERT`, `execute_concurrent_with_args(..., concurrency=32, raise_on_first_error=True)`, đóng. Partition rỗng thì thoát trước khi mở kết nối.

`stream_progress`: một luồng phụ trong driver đọc `query.lastProgress` mỗi 5 giây và ghi khi `batchId` đổi. Lấy `numRowsDroppedByWatermark`, `numDroppedDuplicateRows` từ `stateOperators`.

### 9.6. Job luồng tracking

- `groupBy('replay_id','match_id').applyInPandasWithState(...)`, `outputMode('update')`, `maxOffsetsPerTrigger=40000`.
- Lấy một khung mỗi 5 khung (0,5 giây). Bỏ bước có khoảng cách trên 2 giây hoặc tốc độ trên 10 m/s (`eda.md` mục 4).
- State: vị trí cuối của từng cầu thủ, tổng của 3 phút gần nhất.
- **Phải phát kết quả trước rồi mới cắt state.** Làm ngược lại thì một batch lớn chỉ ra được 3 phút cuối, và không báo lỗi.
- `sum` theo 5 phút tính lúc đọc, từ 5 dòng phút.
- Đo được: 5.000 tới 7.400 khung mỗi giây với 3 executor một core. Bằng khoảng 500 trận ở tốc độ thật.
- 43% vị trí là ngoại suy. Ghi `frames` để biết mẫu số.

## 10. Bẫy đã gặp

| Thấy | Vì sao | Cách sửa |
|---|---|---|
| Job luồng đứng mãi ở `ACCEPTED`, `Queue's AM resource limit exceeded` | mặc định chỉ 10% RAM cụm cho Application Master | `maximum-am-resource-percent=0.5` |
| `SafeModeException` ngay sau khi bật | NameNode chờ báo cáo block thêm 30 giây | `up.sh` đã gọi `dfsadmin -safemode wait`. Đừng đưa vào healthcheck của NameNode: worker chờ NameNode, NameNode chờ worker, khoá chết |
| Phiên phát lại thứ hai ra 0 dòng | `event_time` nằm sau watermark | tăng số phiên |
| Luồng thiếu hàng nghìn sự kiện sau khi khởi động lại | `maxOffsetsPerTrigger` | bỏ giới hạn cho events |
| View Trino trả 0 dòng sau khi công bố | chưa đăng ký partition | đăng ký trước, đổi con trỏ sau |
| `Py4JException: Error while sending a command` khi dừng job | script Python thoát giữa một batch | `query.stop()` rồi `awaitTermination()`. Bật lại từ checkpoint vẫn đủ số |
| `Failed to acquire idempotence PID … Coordinator load in progress` | Kafka vừa tạo topic nội bộ | vô hại, producer tự thử lại |
| `usage: hadoop fs` thay vì lỗi mạng | container NameNode tắt thì tên miền cũng mất | xem `./c.sh ps` |
| `tail: cannot open …log` | log chưa kịp tạo | `entrypoint.sh` đã chờ |
| Worker `UNHEALTHY` | đĩa đầy quá ngưỡng | dọn đĩa; ngưỡng đã đặt 95% |
| Thiếu lệnh trong container khi viết script | mọi lệnh HDFS chạy trong `client`, bằng người dùng `hadoop` | `./c.sh exec -T client …` |
| Lỗi chứng chỉ khi tải, máy sau proxy | công cụ chưa tin CA của proxy | tải ở máy chủ, không tải trong container; đặt CA cho pip và curl |

Lệnh che lỗi như `2>/dev/null` từng giấu một lần nạp hỏng. Trong script, kiểm mã thoát và `hdfs dfs -test -e`.

## 11. Thứ tự làm cho người dựng

1. Mục 2 tới 6: tạo file, dựng image, nghiệm thu image.
2. `./up.sh batch`, chạy bảng mục 8 phần HDFS, YARN.
3. Chạy thử với 380 trận Premier League trước, rồi mới chạy đủ.
4. Silver đủ 13.911.986 dòng rồi mới viết Gold.
5. `./up.sh stream`, tạo topic và lược đồ, phát trận 3754290, so 180 dòng BQ3.
6. `./up.sh serve`, tạo bảng Trino, dashboard.
7. `test-matrix.md`.

## 12. Nếu có từ 3 máy thật

Tối thiểu 3 máy, mỗi máy 8 core, 32 GB RAM, một ổ SSD riêng cho dữ liệu, cùng mạng 1 Gbps trở lên, 1 giờ đồng hồ chung (chrony).

| Đổi | Thành |
|---|---|
| Xếp chỗ | mỗi máy: DataNode + NodeManager, một Kafka, một Cassandra. Máy 1 thêm NameNode, ResourceManager, Trino, dashboard |
| Mạng Docker `bd` | `network_mode: host`, tên máy thật trong `/etc/hosts` hoặc DNS. Đừng dùng mạng bridge qua nhiều máy |
| `compose.yml` | tách ba file, mỗi máy một file; `depends_on` không qua được máy khác nên bật theo thứ tự: NameNode, worker, Kafka, Cassandra lần lượt |
| Kafka `ADVERTISED_LISTENERS`, `QUORUM_VOTERS`; Cassandra `SEEDS`, `BROADCAST_ADDRESS` | tên hoặc IP thật; Cassandra lấy hai seed |
| Cassandra | mỗi máy một rack; heap 4 GB; ổ riêng cho commit log |
| HDFS | khai báo rack nếu có hơn một switch; `du.reserved` 10% ổ; bỏ `recheck-interval` đã rút ngắn |
| YARN | `NM_MEM_MB` khoảng 60% RAM; executor 4 core, 8 GB; `shuffle.partitions` bằng 2–3 lần tổng core |
| NameNode, ResourceManager | HA nếu cụm phải sống lâu: 2 NameNode, 3 JournalNode, 3 ZooKeeper. Đồ án thì chỉ cần nêu |
| Bảo mật | tường lửa chỉ mở trong cụm; mật khẩu Cassandra, SASL cho Kafka. Không bao giờ mở 8088, 9870, 9092, 9042 ra Internet: cổng 8088 hở là bị cài mã đào coin |

**Đo lại gì để thấy phân tán thật:** Silver với 1, 2, 3 máy; rút dây mạng một máy; so `Data-local map tasks` khi RF 1 và RF 3. Trên một máy, RF 3 với 3 node làm mọi task đều local nên không thấy gì.
Mục này **chưa kiểm**.
