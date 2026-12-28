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
  late boolean, -- chỉ BQ5: cầu thủ có mặt trong 15 giây cuối của đợt; màn hình luôn lọc true
  PRIMARY KEY ((run_id, bq, team_id), part, match_date, match_id, period, event_index, event_id))
  WITH CLUSTERING ORDER BY (part ASC, match_date DESC, match_id DESC, period ASC, event_index ASC, event_id ASC);

-- LÔ. Bản đồ nhiệt BQ5: lưới 10x10, một dòng mỗi (cầu thủ, trận, ô)
CREATE TABLE IF NOT EXISTS football.player_grid (
  run_id text, team_id int, player_id int, match_date date, match_id bigint, gx int, gy int, n int, player text,
  PRIMARY KEY ((run_id, team_id, player_id), match_date, match_id, gx, gy))
  WITH CLUSTERING ORDER BY (match_date DESC, match_id DESC, gx ASC, gy ASC);

-- LÔ. BQ5, để so với player_grid: người CÙNG VỊ TRÍ ở đội khác nhận bóng ở đâu, trước ngày đấu. Một dòng mỗi (trận sắp đấu, đầu mối);
-- cells là 96 tỉ trọng, ô [gx*8 + gy]. Để thành một list thay vì 96 dòng: luôn đọc cả lưới, không bao giờ đọc một ô
CREATE TABLE IF NOT EXISTS football.player_grid_ref (
  run_id text, match_id bigint, opponent_id int, player_id int, cells frozen<list<double>>,
  PRIMARY KEY ((run_id, match_id, opponent_id), player_id));

-- LÔ. Vùng ép BQ2, luật chung, trên 100 đường chuyền. zone 0..7; dải theo x: 10 = 0–30, 11 = 30–70, 12 = 0–20 (18 m đầu). scope: 'bon_giai' | 'giai_khac'
CREATE TABLE IF NOT EXISTS football.bq2_zone (
  run_id text, scope text, zone int, n_pressed bigint, n_not bigint, benefit double, risk double,
  net double, ci_lo double, ci_hi double,
  PRIMARY KEY ((run_id), scope, zone));
ALTER TABLE football.bq2_zone ADD IF NOT EXISTS (label text, benefit_xg double, risk_xg double, net_xg double, xg_ci_lo double, xg_ci_hi double);

-- LÔ. BQ3 của các trận đã đá, cùng khoá với bq3_minute, không TTL. source: 'history' | 'stream_archive'
CREATE TABLE IF NOT EXISTS football.bq3_minute_batch (
  run_id text, match_id bigint, period int, minute int, home_id int, away_id int,
  d5 int, d15 int, e_home double, r5 double, r15 double, signal text, signal_side text, source text,
  PRIMARY KEY ((run_id, match_id), period, minute))
  WITH CLUSTERING ORDER BY (period DESC, minute DESC);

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
  replay_id text, match_id bigint, team_id int, events bigint, passes bigint, shots bigint, goals bigint, goal_minutes list<int>, xg double,
  last_event_time timestamp, PRIMARY KEY ((replay_id, match_id), team_id)) WITH default_time_to_live = 604800;
ALTER TABLE football.match_totals ADD IF NOT EXISTS goal_minutes list<int>;  -- cụm dựng trước khi có cột này

-- LUỒNG. Tải tracking: quãng đường và tốc độ theo phút
CREATE TABLE IF NOT EXISTS football.player_load (
  replay_id text, match_id bigint, player_id bigint, minute int, distance_m double, max_speed double, frames int,
  PRIMARY KEY ((replay_id, match_id), player_id, minute)) WITH default_time_to_live = 604800;

-- Màn hình sức khoẻ: một dòng mỗi micro-batch
CREATE TABLE IF NOT EXISTS football.stream_progress (
  query text, day date, ts timestamp, batch_id bigint, input_rows bigint, rows_per_s double, trigger_ms bigint,
  state_rows bigint, late_dropped bigint, dup_dropped bigint, max_lag bigint, output_rows bigint,
  PRIMARY KEY ((query, day), ts)) WITH CLUSTERING ORDER BY (ts DESC) AND default_time_to_live = 604800;
ALTER TABLE football.stream_progress ADD IF NOT EXISTS output_rows bigint;
