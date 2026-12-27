-- Chỉ để đo S3 (docs/test-matrix.md): RF 1, mỗi khoá ở đúng một node. Xoá sau khi đo: DROP KEYSPACE demo_rf1;
CREATE KEYSPACE IF NOT EXISTS demo_rf1 WITH replication = {'class':'NetworkTopologyStrategy','dc1':1};
CREATE TABLE IF NOT EXISTS demo_rf1.evidence_match (
  run_id text, bq text, team_id int, part text, match_date date, match_id bigint, opponent text, n int, shots int, shot_xg double,
  PRIMARY KEY ((run_id, bq, team_id), part, match_date, match_id))
  WITH CLUSTERING ORDER BY (part ASC, match_date DESC, match_id DESC);
