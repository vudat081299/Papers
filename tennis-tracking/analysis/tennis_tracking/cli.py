"""python -m tennis_tracking <command>"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from . import config, formats

FIXTURES = Path(__file__).resolve().parents[2] / "fixtures"


def _load_model(path):
    from . import model

    net, info = model.load(path)
    return (lambda x: model.predict(net, x)), info


def cmd_fixtures(a):
    from . import fixtures

    for path in fixtures.write_all(a.out):
        print(f"{path}  {path.stat().st_size:,} bytes")


def cmd_synth(a):
    from . import synth

    settings = synth.Settings(strokes=a.strokes, trial_effect=a.trial_effect, gap_at=a.gap_at)
    for truth in synth.make_many(a.out, a.players, a.sessions, a.seed, settings):
        print(f"{truth['folder']}  {len(truth['strokes'])} strokes (synthetic)")


def cmd_analyse(a):
    from . import pipeline

    predict, info = _load_model(a.model) if a.model else (None, {"classes": config.MODEL_CLASSES, "version": None})
    for s in formats.find_sessions(a.sessions):
        rows = pipeline.analyse(s, predict, info["classes"], info["version"], a.redo_sync)
        print(f"{s.id}: {len(rows)} shots, clock {(s.sync() or {'status': 'not matched'})['status']}")


def cmd_recover(a):
    for s in formats.find_sessions(a.sessions):
        old = s.manifest() or {}
        m = formats.recover_motion(s.path, s.id, old.get("sample_rate", config.SAMPLE_RATE))
        print(f"{s.id}: {m['sample_count']:,} samples in {len(m['chunks'])} chunks, {len(m['gaps'])} gaps")


def cmd_report(a):
    from . import report

    answers = report.answer_all(formats.find_sessions(a.sessions), a.seed)
    text = "\n".join(report.render(p, r) for p, r in answers.items())
    print(text)
    if a.out:
        out = Path(a.out)
        out.mkdir(parents=True, exist_ok=True)
        (out / "report.md").write_text(text, encoding="utf-8")
        formats.write_json(out / "answers.json", answers)


def cmd_eda(a):
    from . import datasets, eda, figures

    if bool(a.sessions) == bool(a.windows):
        raise ValueError("give session folders, or --windows file.npz")
    m = eda.from_windows(datasets.Windows.load(a.windows)) if a.windows else eda.from_sessions(formats.find_sessions(a.sessions))
    for r in figures.write_report(m, a.out):
        print(f"{r['question']} {r['sentence']}")


def cmd_dataset(a):
    from . import datasets

    parts = []
    if a.sessions:
        parts.append(datasets.from_sessions(formats.find_sessions(a.sessions), a.unlabelled))
    if a.csv:
        if not a.mapping:
            raise ValueError("--csv needs --mapping")
        data, dropped = datasets.from_csv(a.csv, datasets.load_mapping(a.mapping))
        print("dropped:", dropped)
        parts.append(data)
    if not parts:
        raise ValueError("give session folders, or --csv with --mapping")
    data = datasets.join(parts)
    data.save(a.out)
    kinds = {k: int((data.y == k).sum()) for k in config.MODEL_CLASSES}
    print(f"{a.out}: {len(data)} windows, {len(set(data.person))} people, {kinds}")


def cmd_train(a):
    from . import datasets, train

    classes = config.MODEL_CLASSES if a.classes == 6 else config.STROKE_KINDS
    sessions = formats.find_sessions(a.sessions) if a.sessions else []
    m = train.run(datasets.Windows.load(a.data), a.out, classes, a.epochs, a.seed, a.personalise, sessions)
    if m["synthetic"]:
        print("SYNTHETIC DATA: these scores say nothing about real strokes")
    e = m["evaluation"]
    if e is None:
        print("no evaluation: the data has one person and one session")
    else:
        print(f"{e['split']}: CNN mean F1 {e['cnn']['mean_f1']:.3f}, Extra Trees {e['extra_trees']['mean_f1']:.3f} ({e['cnn']['n']} windows)")
        if "end_to_end" in e:
            print("end to end:", json.dumps(e["end_to_end"]))
    for name, r in (m.get("personalisation") or {}).items():
        print(f"{name}: mean F1 {r['mean_f1']:.3f} ({r['n']} windows)")
    print(f"{a.out}/model.pt  {m['model_version']}, {m['parameters']:,} parameters")


def cmd_evaluate(a):
    from . import evaluate

    predict, info = _load_model(a.model)
    if "none" not in info["classes"]:
        raise ValueError("end-to-end evaluation needs a model with the none class")
    sessions = formats.find_sessions(a.sessions)
    seen = [s for s in sessions if s.id in info["sessions"] or s.info["player_id"] in info["persons"]]
    if seen:
        print(f"warning: {len(seen)} of {len(sessions)} sessions come from people the model was trained on; scores will be too high")
    scores = evaluate.recordings(sessions, predict, info["classes"])
    if scores is None:
        raise ValueError("none of these sessions has labels")
    print(json.dumps(scores | {"seen_in_training": len(seen)}, indent=1))


def cmd_export(a):
    from . import export, model

    net, info = model.load(a.model)
    r = export.export(net, info, a.out)
    core = "skipped, needs macOS" if r["coreml_difference"] is None else f"{r['coreml_difference']:.2g}"
    print(f"{r['path']}  {r['model_version']}; traced vs original {r['trace_difference']:.2g}, Core ML vs PyTorch {core} ({r['windows']} windows)")


def parser() -> argparse.ArgumentParser:
    top = argparse.ArgumentParser(prog="tennis_tracking", description=__doc__)
    sub = top.add_subparsers(dest="command", required=True)

    def add(name, run, help):
        p = sub.add_parser(name, help=help)
        p.set_defaults(run=run)
        return p

    p = add("fixtures", cmd_fixtures, "write the shared answers for the Swift tests")
    p.add_argument("--out", default=FIXTURES, type=Path)
    p = add("synth", cmd_synth, "write synthetic sessions with known truth")
    p.add_argument("--out", required=True)
    p.add_argument("--players", type=int, default=2)
    p.add_argument("--sessions", type=int, default=6, help="per player")
    p.add_argument("--strokes", type=int, default=120, help="per session")
    p.add_argument("--seed", type=int, default=1)
    p.add_argument("--trial-effect", type=float, help="adds old/new blocks; change of the miss logit with the new way")
    p.add_argument("--gap-at", type=float, help="drop 0.4 s of samples this many seconds after the start")
    p = add("recover", cmd_recover, "close chunks left open by a crash and rebuild the manifest")
    p.add_argument("sessions", nargs="+")
    p = add("analyse", cmd_analyse, "write strokes.json, sync.json and shots.csv")
    p.add_argument("sessions", nargs="+")
    p.add_argument("--model", help="model.pt; without it every stroke is unknown until labelled")
    p.add_argument("--redo-sync", action="store_true", help="replace an existing sync.json")
    p = add("report", cmd_report, "answer BQ1-BQ8 in Vietnamese")
    p.add_argument("sessions", nargs="+")
    p.add_argument("--out")
    p.add_argument("--seed", type=int, default=1, help="of the permutation test")
    p = add("eda", cmd_eda, "answer the eight EDA questions with figures")
    p.add_argument("sessions", nargs="*")
    p.add_argument("--windows")
    p.add_argument("--out", required=True)
    p = add("dataset", cmd_dataset, "build one labelled-windows file")
    p.add_argument("sessions", nargs="*")
    p.add_argument("--csv", nargs="+")
    p.add_argument("--mapping")
    p.add_argument("--unlabelled", choices=("none", "skip"), default="none", help="what a peak without a label becomes")
    p.add_argument("--out", required=True)
    p = add("train", cmd_train, "evaluate by person, then train the final model")
    p.add_argument("--data", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--classes", type=int, choices=(5, 6), default=6)
    p.add_argument("--epochs", type=int, default=15)
    p.add_argument("--seed", type=int, default=0)
    p.add_argument("--personalise", action="store_true")
    p.add_argument("--sessions", nargs="+", help="continuous recordings for the end-to-end score")
    p = add("evaluate", cmd_evaluate, "end-to-end score of a saved model on recordings")
    p.add_argument("--model", required=True)
    p.add_argument("sessions", nargs="+")
    p = add("export", cmd_export, "write the Core ML package")
    p.add_argument("--model", required=True)
    p.add_argument("--out", required=True)
    return top


def main(argv=None) -> int:
    args = parser().parse_args(argv)
    try:
        args.run(args)
    except (ValueError, OSError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 1
    except ModuleNotFoundError as error:
        if error.name not in ("torch", "coremltools"):
            raise
        print(f"error: {error.name} is missing; install with: pip install -e '.[train]'", file=sys.stderr)
        return 1
    return 0
