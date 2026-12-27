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
