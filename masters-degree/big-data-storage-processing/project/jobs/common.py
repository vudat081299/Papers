"""Phần dùng chung của các job lô: phiên Spark, đường dẫn, thao tác HDFS, ghi số đo."""
import json
import os
import time

from pyspark.sql import SparkSession

DATA = os.environ.get("DATA_ROOT", "/data")  # gốc trên HDFS; phép thử đổi sang chỗ khác
BRONZE, SILVER, GOLD, QUAR = (f"{DATA}/{d}" for d in ("bronze", "silver", "gold", "quarantine"))
HERE = os.path.dirname(os.path.abspath(__file__))
N = "struct<id:int,name:string>"


def expected():
    """Số neo của commit dữ liệu đã ghim. Chỉ dùng khi chạy đủ dữ liệu."""
    with open(f"{HERE}/expected.json", encoding="utf-8") as f:
        return json.load(f)


def session(name):
    s = SparkSession.builder.appName(name).getOrCreate()
    s.sparkContext.setLogLevel("ERROR")
    return s


def metric(step, **kv):
    """Một dòng METRIC trên stdout; run_batch.sh gom lại thành CSV."""
    print("METRIC " + json.dumps({"step": step, **kv}, ensure_ascii=False), flush=True)


class Hdfs:
    """Các thao tác HDFS cần dùng, qua JVM của driver."""

    def __init__(self, spark):
        self.jvm, self.sc = spark.sparkContext._jvm, spark.sparkContext
        self.conf = spark.sparkContext._jsc.hadoopConfiguration()
        self.fs = self.jvm.org.apache.hadoop.fs.FileSystem.get(self.conf)

    def path(self, p):
        return self.jvm.org.apache.hadoop.fs.Path(p)

    def exists(self, p):
        return self.fs.exists(self.path(p))

    def ls(self, p):
        return [x.getPath().getName() for x in self.fs.listStatus(self.path(p))] if self.exists(p) else []

    def rm(self, p):
        return self.fs.delete(self.path(p), True)

    def size(self, p):
        """(số file dữ liệu, số byte một bản)"""
        it, n, b = self.fs.listFiles(self.path(p), True), 0, 0
        while it.hasNext():
            f = it.next()
            if not f.getPath().getName().startswith(("_", ".")):
                n, b = n + 1, b + f.getLen()
        return n, b

    def mtime(self, p):
        return self.fs.getFileStatus(self.path(p)).getModificationTime()

    def newest(self, p):
        """Giờ ghi (mili giây) của file dữ liệu mới nhất dưới p."""
        it, t = self.fs.listFiles(self.path(p), True), 0
        while it.hasNext():
            f = it.next()
            if "_tmp" not in str(f.getPath()):
                t = max(t, f.getModificationTime())
        return t

    def read_text(self, p):
        i = self.fs.open(self.path(p))
        try:
            return self.jvm.org.apache.commons.io.IOUtils.toString(i, "UTF-8")
        finally:
            i.close()

    def write_text(self, p, text):
        o = self.fs.create(self.path(p), True)
        o.write(bytearray(text.encode()))
        o.close()

    def rename_over(self, src, dst):
        """Đổi tên đè lên đích. Một thao tác nguyên tử của NameNode, chỉ dùng cho file."""
        R = self.jvm.org.apache.hadoop.fs.Options.Rename
        opts = self.sc._gateway.new_array(R, 1)
        opts[0] = R.OVERWRITE
        self.jvm.org.apache.hadoop.fs.FileContext.getFileContext(self.conf).rename(self.path(src), self.path(dst), opts)

    def swap_dir(self, new, dst):
        """Thay cả thư mục: chỉ gọi khi bản mới đã ghi xong và đã kiểm."""
        old = f"{dst}.__old"
        self.rm(old)
        self.fs.mkdirs(self.path(dst).getParent())
        if self.exists(dst) and not self.fs.rename(self.path(dst), self.path(old)):
            raise RuntimeError(f"không đổi tên được {dst}")
        if not self.fs.rename(self.path(new), self.path(dst)):
            raise RuntimeError(f"không đổi tên được {new}")
        self.rm(old)


def write_table(spark, df, name, part=None, root=None):
    """Ghi Parquet zstd ra chỗ tạm rồi thay thế. Job chết giữa chừng thì bản cũ còn nguyên."""
    h, dst = Hdfs(spark), f"{root or SILVER}/{name}"
    tmp = f"{root or SILVER}/_tmp/{name}"
    h.rm(tmp)
    w = df.write.mode("overwrite").option("compression", "zstd")
    (w.partitionBy(part) if part else w).parquet(tmp)
    h.swap_dir(tmp, dst)
    return dst


def manifest(spark, kind):
    """Manifest của một loại ở Bronze: một dòng mỗi file gốc."""
    # đọc từng dòng: tên bắt đầu bằng "_" bị Spark bỏ qua nên không dùng read.json
    h = Hdfs(spark)
    p = f"{BRONZE}/{kind}/_manifest.jsonl"
    if not h.exists(p):
        return []
    return [json.loads(x) for x in h.read_text(p).split("\n") if x.strip()]


def is_full(spark):
    """True nếu Bronze là bản đủ, không phải bản nhỏ."""
    return not Hdfs(spark).exists(f"{BRONZE}/_scope.json")


class Timer:
    def __init__(self):
        self.t = time.time()

    def lap(self):
        now = time.time()
        d, self.t = now - self.t, now
        return round(d, 1)
