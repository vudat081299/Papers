"""So kết quả MapReduce (đọc Bronze) với cùng phép đếm bằng Spark (đọc Silver). Lệch một khoá là thoát mã 2."""
import sys

from pyspark.sql import functions as F

from common import SILVER, Timer, expected, is_full, metric, session

s = session("mr_compare")
r = s.read.option("sep", "\t").schema("k string, n long").csv(sys.argv[1]).cache()
t = Timer()
d = (s.read.parquet(f"{SILVER}/events").where("type_name='Pass' and outcome='Complete'")
     .groupBy(F.expr("concat_ws('|', team_id, least(cast(floor(x/20) as int),5), least(cast(floor(y/16) as int),4))").alias("k")).agg(F.count("*").alias("n")).cache())
keys, total = r.count(), r.agg(F.sum("n")).first()[0]
diff = r.exceptAll(d).count() + d.exceptAll(r).count()
X = expected()
ok = diff == 0 and (not is_full(s) or (keys, total) == (X["mr_keys"], X["mr_total"]))
metric("mr_compare", seconds=t.lap(), rows_in=total, rows_out=keys, rejected=diff, reason="" if ok else "lệch")
s.stop()
sys.exit(0 if ok else 2)
