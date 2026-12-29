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

    settings = synth.Settings(strokes=a.strokes, trial_effect=a.trial_effect, gap_at=a.gap_at, video_fps=a.video_fps)
    for truth in synth.make_many(a.out, a.players, a.sessions, a.seed, settings):
        print(f"{truth['folder']}  {len(truth['strokes'])} strokes (synthetic)")


def cmd_analyse(a):
    from . import devices, hands, pipeline

    predict, info = _load_model(a.model) if a.model else (None, {"classes": config.MODEL_CLASSES, "version": None})
    other = None
    if a.other_wrist_model:
        ask, about = _load_model(a.other_wrist_model)
        other = (ask, about["version"])
    for s in formats.find_sessions(a.sessions):
        rows = pipeline.analyse(s, predict, info["classes"], info["version"], a.redo_sync, other)
        print(f"{s.id}: {len(rows)} shots, clock {(s.sync() or {'status': 'not matched'})['status']}")
        if predict and not s.film_only and devices.can_name_kinds(s) and "none" in info["classes"] and (found := hands.check(s.motion(), s.info, predict)) not in (hands.FINE, hands.TOO_FEW):
            pipeline.warn(f"{s.id}: the declared hands may be wrong ({found}); ask the player")


def cmd_recover(a):
    for s in formats.find_sessions(a.sessions):
        old = s.manifest() or {}
        m = formats.recover_motion(s.path, s.id, old.get("sample_rate", config.SAMPLE_RATE))
        print(f"{s.id}: {m['sample_count']:,} samples in {len(m['chunks'])} chunks, {len(m['gaps'])} gaps")


def cmd_import_recording(a):
    from . import devices, import_recording

    folder = import_recording.run(a.csv, a.device, a.out, player=a.player, racket_hand=a.racket_hand, started_at=a.started_at, drill=a.drill)
    s = formats.Session(folder)
    m = s.manifest()
    print(f"{folder}  {m['sample_count']:,} samples at {m['sample_rate']:g}/s, {len(m['gaps'])} gaps")
    if not devices.measures(s, "rotation"):
        print("no rotation: strokes cannot be found in this recording")
    elif not devices.can_name_kinds(s):
        print("strokes will be found but not named: that needs acceleration, gravity, the axes of Core Motion and 50 samples/s")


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


def cmd_export_web(a):
    from . import webexport

    found = webexport.export(formats.find_sessions(a.sessions), a.player, a.seed)
    size = webexport.write(found, a.out)
    if found["answers"] is None:
        print("no answers in the file: other sessions of this player lie beside the given ones, and an answer needs all of them")
    print(f"{a.out}  {len(found['sessions'])} sessions, {sum(len(s['strokes']) for s in found['sessions'])} strokes, {size:,} bytes"
          + (" (synthetic)" if found["synthetic"] else ""))


def cmd_web_samples(a):
    from . import silent_impact, websample

    for path in websample.write_all(silent_impact.read_array(a.silent_impact), a.out, a.seed):
        print(f"{path}  {path.stat().st_size:,} bytes")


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
    if a.silent_impact:
        from . import silent_impact

        cut, whole = (silent_impact.read_array(p) for p in a.silent_impact)
        data, dropped = silent_impact.clips(cut)
        print("dropped:", dropped)
        parts += [data, datasets.from_recordings(silent_impact.sessions(whole, guess=True), credits=(silent_impact.CREDIT,))]
    if not parts:
        raise ValueError("give session folders, --csv with --mapping, or --silent-impact")
    data = datasets.join(parts)
    data.save(a.out)
    kinds = {k: int((data.y == k).sum()) for k in config.MODEL_CLASSES}
    print(f"{a.out}: {len(data)} windows, {len(set(data.person))} people, {kinds}")


def cmd_train(a):
    from . import datasets, recordings, train

    classes = config.MODEL_CLASSES if a.classes == 6 else config.STROKE_KINDS
    found = [recordings.from_session(s) for s in recordings.usable(formats.find_sessions(a.sessions), "end-to-end scoring")] if a.sessions else []
    if a.silent_impact_sessions:
        from . import silent_impact

        found += silent_impact.sessions(silent_impact.read_array(a.silent_impact_sessions))
    m = train.run(datasets.Windows.load(a.data), a.out, classes, a.epochs, a.seed, a.personalise, found)
    if m["synthetic"]:
        print("SYNTHETIC DATA: these scores say nothing about real strokes")
    e = m["evaluation"]
    if e is None:
        print("no evaluation: the data has one person and one session")
    else:
        print(f"{e['split']}: CNN mean F1 {e['cnn']['mean_f1']:.3f} (sensor turned at random {e['cnn_turned']['mean_f1']:.3f}), Extra Trees {e['extra_trees']['mean_f1']:.3f} ({e['cnn']['n']} windows)")
        if "end_to_end" in e:
            _print_chain(e["end_to_end"])
    for name, r in (m.get("personalisation") or {}).items():
        print(f"{name}: mean F1 {r['mean_f1']:.3f} ({r['n']} windows)")
    print(f"{a.out}/model.pt  {m['model_version']}, {m['parameters']:,} parameters")


def cmd_train_other_wrist(a):
    from . import silent_impact, train_scan

    m = train_scan.run(*(silent_impact.read_array(p) for p in a.silent_impact), a.out, a.epochs, a.seed)
    _print_chain(m["evaluation"]["end_to_end"])
    print(f"{a.out}/model.pt  {m['model_version']}, {m['parameters']:,} parameters")


def _print_chain(e: dict) -> None:
    show = lambda v: "   -" if v is None else f"{v:.2f}"  # noqa: E731
    print(f"whole recordings: {e['sessions']} sessions, {e['seconds'] / 60:.0f} minutes, {e['labels']} strokes; "
          f"found {show(e['detection_recall'])}, real among reported {show(e['detection_precision'])}, mean F1 {show(e['mean_kind_f1'])}")
    for kind, k in e["kinds"].items():
        print(f"  {kind:16} {k['labels']:5} strokes  recall {show(k['recall'])}  precision {show(k['precision'])}  worst case {show(k['precision_worst'])}  F1 {show(k['f1'])}")
    if e["other_labels"]:
        print(f"  {e['other_labels']} more strokes have no clear kind; {e['other_reported']} of them were reported")


def cmd_evaluate(a):
    from . import evaluate, recordings

    predict, info = _load_model(a.model)
    if "none" not in info["classes"]:
        raise ValueError("end-to-end evaluation needs a model with the none class")
    sessions = formats.find_sessions(a.sessions)
    seen = [s for s in sessions if s.id in info["sessions"] or s.info["player_id"] in info["persons"]]
    if seen:
        print(f"warning: {len(seen)} of {len(sessions)} sessions come from people the model was trained on; scores will be too high")
    parts = [evaluate.end_to_end(recordings.from_session(s), predict, info["classes"]) for s in recordings.usable(sessions, "scoring")]
    if not parts:
        raise ValueError("none of these sessions can be scored")
    print(json.dumps(evaluate.total(parts) | {"seen_in_training": len(seen)}, indent=1))


def cmd_export(a):
    from . import export, model

    net, info = model.load(a.model)
    r = export.export(net, info, a.out)
    core = "skipped, needs macOS" if r["coreml_difference"] is None else f"{r['coreml_difference']:.2g}"
    print(f"{r['path']}  {r['model_version']}; traced vs original {r['trace_difference']:.2g}, Core ML vs PyTorch {core} ({r['windows']} windows)")


def cmd_reference(a):
    from . import export, model

    export.reference({"StrokeClassifier": model.load(a.model), "StrokeClassifierOtherWrist": model.load(a.other_wrist_model)}, a.out)
    print(a.out)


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
    p.add_argument("--video-fps", type=int, default=60)
    p = add("recover", cmd_recover, "close chunks left open by a crash and rebuild the manifest")
    p.add_argument("sessions", nargs="+")
    p = add("import-recording", cmd_import_recording, "turn a CSV of another sensor into a session folder")
    p.add_argument("csv")
    p.add_argument("--device", required=True, help="the device block, see examples/device.example.json")
    p.add_argument("--out", required=True, help="the folder that holds the session folders")
    p.add_argument("--player", required=True, help="player_id")
    p.add_argument("--racket-hand", required=True, choices=("right", "left"))
    p.add_argument("--started-at", help="ISO 8601 with a time zone; now when left out")
    p.add_argument("--drill")
    p = add("analyse", cmd_analyse, "write strokes.json, sync.json, plays.json and shots.csv")
    p.add_argument("sessions", nargs="+")
    p.add_argument("--model", help="model.pt; without it every stroke is unknown until labelled")
    p.add_argument("--other-wrist-model", help="model.pt for sessions with the Watch on the wrist without the racket")
    p.add_argument("--redo-sync", action="store_true", help="replace an existing sync.json")
    p = add("report", cmd_report, "answer BQ1-BQ8 in Vietnamese")
    p.add_argument("sessions", nargs="+")
    p.add_argument("--out")
    p.add_argument("--seed", type=int, default=1, help="of the permutation test")
    p = add("export-web", cmd_export_web, "write the file that pages/tennis-dashboard.html opens")
    p.add_argument("sessions", nargs="+")
    p.add_argument("--out", required=True, help="for example tennis-2026-01-31.json")
    p.add_argument("--player", help="player_id; needed when the sessions belong to several players")
    p.add_argument("--seed", type=int, default=1, help="of the permutation test")
    p = add("web-samples", cmd_web_samples, "write the two sample files of pages/tennis-dashboard.html")
    p.add_argument("--silent-impact", required=True, metavar="SESSIONS", help="the sessions of the racket arm, .pkl or .npy")
    p.add_argument("--out", required=True, help="the folder for both files")
    p.add_argument("--seed", type=int, default=4, help="of the made-up season")
    p = add("eda", cmd_eda, "answer the eight EDA questions with figures")
    p.add_argument("sessions", nargs="*")
    p.add_argument("--windows")
    p.add_argument("--out", required=True)
    p = add("dataset", cmd_dataset, "build one labelled-windows file")
    p.add_argument("sessions", nargs="*")
    p.add_argument("--csv", nargs="+")
    p.add_argument("--mapping")
    p.add_argument("--silent-impact", nargs=2, metavar=("CLIPS", "SESSIONS"), help="the two arrays of the racket arm, .pkl or .npy")
    p.add_argument("--unlabelled", choices=("none", "skip"), default="none", help="what a peak without a label becomes")
    p.add_argument("--out", required=True)
    p = add("train", cmd_train, "evaluate by person, then train the final model")
    p.add_argument("--data", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--classes", type=int, choices=(5, 6), default=6)
    p.add_argument("--epochs", type=int, default=25)
    p.add_argument("--seed", type=int, default=0)
    p.add_argument("--personalise", action="store_true")
    p.add_argument("--sessions", nargs="+", help="continuous recordings for the end-to-end score")
    p.add_argument("--silent-impact-sessions", metavar="SESSIONS", help="the same score on the Silent Impact sessions")
    p = add("train-other-wrist", cmd_train_other_wrist, "the model for a watch on the wrist without the racket")
    p.add_argument("--silent-impact", nargs=2, required=True, metavar=("CLIPS", "SESSIONS"), help="the two arrays of the other arm, .pkl or .npy")
    p.add_argument("--out", required=True)
    p.add_argument("--epochs", type=int, default=8)
    p.add_argument("--seed", type=int, default=0)
    p = add("evaluate", cmd_evaluate, "end-to-end score of a saved model on recordings")
    p.add_argument("--model", required=True)
    p.add_argument("sessions", nargs="+")
    p = add("export", cmd_export, "write the Core ML package")
    p.add_argument("--model", required=True)
    p.add_argument("--out", required=True)
    p = add("reference", cmd_reference, "write what the shipped models must answer, for the test in the app")
    p.add_argument("--model", required=True)
    p.add_argument("--other-wrist-model", required=True)
    p.add_argument("--out", type=Path, default=FIXTURES / "model.json")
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
