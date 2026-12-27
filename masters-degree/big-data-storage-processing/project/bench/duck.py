"""M10: cùng phép đếm trên một máy bằng DuckDB, 4 luồng, 8 GB. python duck.py <thư mục events JSON> <thư mục Parquet> <file kết quả MapReduce>"""
import json
import sys
import time

import duckdb

raw, pq, ref = sys.argv[1:]
want = dict(x.rstrip("\n").split("\t") for x in open(ref))
Q = """select concat_ws('|', team_id, least(floor(x/20)::int,5), least(floor(y/16)::int,4)) k, count(*) n from ({}) group by 1"""
SRC = {
    "duckdb_json": f"""select team.id team_id, location[1] x, location[2] y from read_json('{raw}/*.json', format='array', maximum_object_size=67108864,
        columns={{type:'STRUCT(name VARCHAR)', team:'STRUCT(id INT)', location:'DOUBLE[]', pass:'STRUCT(outcome STRUCT(id INT))'}})
        where type.name='Pass' and pass.outcome is null""",
    "duckdb_parquet": f"select team_id, x, y from read_parquet('{pq}/*/*.parquet') where type_name='Pass' and outcome='Complete'"}
for rep in range(4):  # lần 0 là nháp
    for name, src in SRC.items():
        c = duckdb.connect(config={"threads": 4, "memory_limit": "8GB"})
        t = time.time()
        r = c.execute(Q.format(src)).fetchall()
        s = time.time() - t
        c.close()
        same = {k: str(n) for k, n in r} == want
        print("BENCH " + json.dumps({"variant": name, "rep": rep, "seconds": round(s, 3), "keys": len(r), "total": sum(n for _, n in r), "same_as_mapreduce": same}), flush=True)
