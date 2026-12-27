# EPL monitoring starter: four business questions on the Zenodo match dataset

Starter code for the IT5425 project "sport monitoring" on Premier League matches 2000-01..2025-26.
It answers four business questions with four methods. It runs on one laptop, with or without the Docker stack.
How each step is built and why: the project's build page
(https://vudat081299.github.io/Papers/masters-degree/data-management-visualization/sports-monitoring-build.html).

| Question | Method | Module |
|---|---|---|
| BQ-1 Which matches are unusual on several dimensions at once? | robust z per season + MCD Mahalanobis + Benjamini-Hochberg | `pipelines/analytics/outliers.py` |
| BQ-2 Do referees give cards at rates different from the league average? | ANOM for rates, per era, overdispersion-adjusted | `pipelines/analytics/anom.py` |
| BQ-3 When did a team's form shift, and does it line up with a manager change? | two-sided tabular CUSUM + permutation base rate | `pipelines/analytics/cusum.py` |
| BQ-4 Is home advantage real, and did it fall to 50-50 without crowds? | Wald SPRT on home wins among decisive matches | `pipelines/analytics/sprt.py` |

## Run

    python3 -m venv .venv && . .venv/bin/activate      # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    python -m pipelines.run_local                       # whole batch, about 30 s after the first download
    python -m pytest                                    # offline; real-data checks run once data/ exists

The first run downloads the Zenodo CSV (4.5 MB, SHA-256 checked) and 26 Wikipedia pages (one every 2 s,
cached in `data/cache/`; URL and revision id of each page in `data/bronze/manifest_wiki.csv` and the
`revision_id` column of `bronze.wiki_manager_coverage`). `--from-file EPL.csv` uses a CSV you downloaded by hand;
`--offline` uses only what is already on disk and stops at once if the CSV is missing. Every module also runs alone, e.g. `python -m pipelines.analytics.sprt`.

Outputs (all gitignored): `data/bronze|silver|gold/*.parquet`, `data/epl_local.duckdb` (one schema per
layer), `results/*.csv`, `results/fig/*.png`, `results/timings.csv`, `results/run_meta.json`.

## Layout

    pipelines/common/      paths, polite HTTP client, season ids + crowd calendar, team names, Parquet/DuckDB IO
    pipelines/ingestion/   zenodo_matches.py (DS-01), wiki_managers.py (DS-02)       -> bronze
                           landing.py: landing copy + checksum, row contract -> quarantine
    pipelines/transform/   silver.py, managers.py, quality.py (DQ rules, WAP gate)   -> silver, gold.dq_*
    pipelines/analytics/   outliers.py, anom.py, cusum.py, sprt.py                   -> gold.bq*
    pipelines/reporting/   figures.py (PNG: loops over BQS; each BQ module draws its own), style.py;
                           run by hand: eda.py (act 1 baseline), data_dictionary.py (writes docs/data-dictionary.md)
    pipelines/run_local.py the whole batch in asset order
    pipelines/streaming/   Phase 2, optional: events.py (message, contract check, running-table SQL), replay.py
                           (one season -> Kafka), job.py (Spark: Kafka -> bronze.match_events, gold.match_live), status.py
    orchestration/         definitions.py (Dagster assets, job, schedule), lakehouse.py (Iceberg / local store)
    dbt/                   staging -> silver -> gold_staging models, DQ tests; targets ci (samples), lite, dev
    infra/                 docker-compose.yml, Postgres and Polaris bootstrap, smoke test, gold parity check, Superset;
                           spark/Dockerfile and smoke_stream.py (Phase 2); README.md (Vietnamese)
    Makefile               up, build, smoke, run, parity, test, down, clean, up-lite, run-lite, export-bi, import-bi;
                           Phase 2: up-stream, replay, smoke-stream, down-stream
    bi/superset/           epl_dashboards.zip: the two Superset dashboards (make export-bi / make import-bi)
    tests/                 ingestion/, transform/, analytics/ (hand-calculated, simulation, anti-leakage), infra/ (registry, dbt = silver.py, WAP store), streaming/ (messages, contract, running table, checkpoint), reporting/ (EDA, data dictionary), test_real_data.py
    samples/               self-made fixtures only (make_samples.py writes zenodo_mini.csv); never real rows
    contracts/schemas/     zenodo_matches.schema.json (one CSV row; broken rows go to quarantine),
                           match_event.schema.json (one Kafka message; broken ones go to epl.dlq.v1)
    docs/                  questions, scope, sources, licences, data-dictionary, data-card, data-model, dq-rules,
                           dq-issues, eda-findings, analysis-plan, chart-rules, demo, data-freeze, limitations (.md); adr/
    report/                report.md (13 chapters), limitations.md (L-xx, S-xx)
    slides/                slides.md (Marp, four acts)

Rules kept from the team architecture: compute functions are pure (DataFrame + params in, DataFrame out,
no file IO, no plotting); bronze keeps every raw column plus `_source_id`, `_ingested_at`, `_run_id`,
`_schema_version`; missing xG stays NULL, never 0; baselines use only matches before the monitored ones
(`tests/analytics/test_cusum.py`); an `error` DQ rule stops the run before any gold table.

## From local folders to the lakehouse

The stack is in this folder: `make up && make smoke && make run` (Docker; steps, expected output, times and
fallbacks in `infra/README.md`). Postgres holds the Polaris catalog and the metadata of Dagster and Superset, one
database and login each. `make parity` checks that every `gold.*` table equals `run_local` on the same raw files.
`make up-lite` runs the same Dagster graph on local Parquet without Polaris, MinIO or Postgres, plus a Superset that
reads `data/epl_local.duckdb` read-only. Phase 2 (optional): `make up-stream` adds Kafka and a Spark streaming job
writing to the same catalog (`infra/README.md`, "Luồng").

| Here | In the stack (`orchestration/definitions.py`, `dbt/`) |
|---|---|
| `data/bronze/zenodo_matches_raw.parquet` | asset `bronze_zenodo_matches` (svc_ingest) -> Iceberg `bronze.zenodo_matches_raw`, append-only; rejected rows -> `quarantine.zenodo_matches_rejected`; counts -> `ops.ingest_checks` |
| `data/bronze/wiki_manager_changes.parquet` | asset `bronze_wiki_managers` -> `bronze.wiki_manager_changes` |
| `transform/silver.py` | dbt `stg_zenodo_matches` -> `silver.fact_match`, `silver.fact_team_match`, `dim_team`, `dim_season`, `dim_referee` (asset `silver_matches`) |
| `transform/managers.py` | stays Python (a loop over each team's timeline): asset `silver_manager_events` -> `silver.manager_events` |
| `transform/quality.py` | dbt tests on `silver.fact_match` (`error` = DQ-0xx stops dbt, `warn` = DQ-1xx, DQ-301 = warn + xG dropped from `gold_staging.bq1_match_totals`, `bq3_team_signal`) and asset `dq_gate` (all rules, `gold.dq_results`) |
| `analytics/*.py` | one asset per `BQS` entry (`gold_bq1` ... `gold_bq4`) -> `gold_staging.*`; `gold_audit`, then `promote_gold` -> `gold.*` |
| `data/epl_local.duckdb` | lite mode only (the lite Superset opens it read-only); in the stack Superset reads `gold.*` through Polaris as `svc_bi`, read-only |
| `reporting/figures.py` | lite mode: asset `serving`; in the stack: Superset dashboards `epl-product` (one row of panels per BQ) and `epl-data-health` (`infra/superset/register.py`, export in `bi/superset/`) |
| `results/timings.csv` | `ops.pipeline_runs` (one row per asset, Dagster `run_id`) |
| (nothing: Parquet files are replaced in place) | asset `iceberg_maintenance`: compaction, snapshot expiry (keep 4), orphan files in silver, gold_staging, gold, ops; bronze and quarantine kept whole; one row per table in `ops.iceberg_maintenance` |
| (no local counterpart: Phase 2, optional) | profile `streaming` (`make up-stream`, `make replay SEASON=2020-21`, `make smoke-stream`): `pipelines/streaming/replay.py` -> Kafka `epl.match.events.v1` -> Spark job `pipelines/streaming/job.py` as `svc_stream` -> `bronze.match_events` (append) + `gold.match_live` (running table, MERGE); broken messages -> `epl.dlq.v1`. The batch never reads these tables; `iceberg_maintenance` and `make parity` skip them |

Each module's `main()` is the CLI; a Dagster asset calls the same pure function with the table it reads
from Iceberg, so the code is shared between the CLI and the orchestrator. `pipelines/analytics/__init__.py`
holds `BQS`, the registry `run_local.py`, `figures.py` and Dagster loop over: a new question is one module
(compute + figures) plus one line there, and `dbt/models/gold_staging/<id>_*.sql` if it has an SQL half
(`orchestration/definitions.py` finds it by name); its dashboard panels are lines in `CHARTS` of
`infra/superset/register.py`. That holds while the question reads silver tables listed in `SILVER_INPUTS`; a new
source also needs assets in `orchestration/definitions.py` (its docstring lists the places).
`tests/infra/test_registry.py` checks these rules.

## Locked analysis plan

Methods, parameters and seeds per question: `docs/analysis-plan.md`. The defaults sit in the `Params` dataclass of
each analytics module and are written to `results/run_meta.json`. Change one only with a written reason, before
rerunning: one line in "Deviations from the plan" of that file.

## Data and licences

- DS-01 Zenodo record 22055597 (CC BY-NC 4.0), DS-02 Wikipedia season articles (CC BY-SA 4.0): `docs/sources.md`,
  `docs/licences.md`. What the columns can be used for, and the crowd calendar: `docs/data-card.md`.
- Never commit `data/` or `results/`. `samples/` holds only invented rows.
