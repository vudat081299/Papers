"""Ghi một micro-batch vào Cassandra. Ghi giá trị tuyệt đối theo khoá chính nên chạy lại batch không nhân đôi."""
HOSTS = ["cassandra1", "cassandra2", "cassandra3"]


def connect():
    from cassandra import ConsistencyLevel
    from cassandra.cluster import EXEC_PROFILE_DEFAULT, Cluster, ExecutionProfile
    from cassandra.policies import DCAwareRoundRobinPolicy, TokenAwarePolicy
    p = ExecutionProfile(TokenAwarePolicy(DCAwareRoundRobinPolicy("dc1")), consistency_level=ConsistencyLevel.LOCAL_QUORUM, request_timeout=20)
    c = Cluster(HOSTS, execution_profiles={EXEC_PROFILE_DEFAULT: p})
    return c, c.connect("football")


def insert(table, cols):
    return f"INSERT INTO {table}({','.join(cols)}) VALUES({','.join('?' * len(cols))})"


def write_rows(table, cols):
    """Hàm cho foreachPartition, dùng được cả ở job lô."""
    def part(rows):
        from cassandra.concurrent import execute_concurrent_with_args
        rows = [tuple(r[c] for c in cols) for r in rows]
        if not rows:  # partition rỗng thì khỏi mở kết nối
            return
        c, k = connect()
        try:
            execute_concurrent_with_args(k, k.prepare(insert(table, cols)), rows, concurrency=32, raise_on_first_error=True)
        finally:
            c.shutdown()
    return part


def each_batch(table, cols):
    """Hàm cho foreachBatch."""
    return lambda df, batch_id: df.select(*cols).foreachPartition(write_rows(table, cols))
