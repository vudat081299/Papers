export JAVA_HOME=/opt/java/openjdk
export HADOOP_LOG_DIR=/tmp/hadoop-logs HADOOP_PID_DIR=/tmp
export HADOOP_OPTS="$HADOOP_OPTS --add-opens=java.base/java.lang=ALL-UNNAMED --add-opens=java.base/java.util=ALL-UNNAMED"
export HDFS_NAMENODE_OPTS="-Xmx${NN_HEAP:-384m} -XX:+UseSerialGC"
export HDFS_DATANODE_OPTS="-Xmx${DN_HEAP:-256m} -XX:+UseSerialGC"
export YARN_RESOURCEMANAGER_OPTS="-Xmx${RM_HEAP:-384m} -XX:+UseSerialGC"
export YARN_NODEMANAGER_OPTS="-Xmx${NM_HEAP:-256m} -XX:+UseSerialGC"
export HADOOP_CLIENT_OPTS="-Xmx512m"
