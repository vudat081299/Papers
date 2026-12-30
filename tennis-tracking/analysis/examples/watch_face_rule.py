"""Which side of the Watch leads into the ball? Back first: forehand; screen first: backhand. A test of that rule, not used by the app.

    python examples/watch_face_rule.py Detection_Dominant.pkl

The strokes are the named ones of the whole Silent Impact sessions. The side is read from the wrist's velocity, in the axes of
the sensor, averaged over the last 0.06 s before the impact."""

import sys

import numpy as np

from tennis_tracking import config, silent_impact, wrist

SEARCH_S = 0.35  # the swing is this close to its label
LAST_S = (-0.06, -0.005)  # before the impact


def screen_leads(t, force, gyro, center) -> bool | None:
    """None without every sample of the window. The velocity is found as in `wrist.path`, then turned back into the sensor's axes."""
    first = np.searchsorted(t, center - config.WRIST_WINDOW_S, side="right") - 1
    last = np.searchsorted(t, center + config.WRIST_WINDOW_S)
    if first < 0 or last >= len(t):
        return None
    t, force, gyro = t[first : last + 1] - center, force[first : last + 1], gyro[first : last + 1]
    turned = [np.eye(3)]
    for step in wrist.turns((gyro[1:] + gyro[:-1]) / 2 * np.diff(t)[:, None]):
        turned.append(turned[-1] @ step)
    turned = np.array(turned)
    felt = np.einsum("nij,nj->ni", turned, force)
    speed = wrist._summed(t, (felt - felt.mean(axis=0)) * wrist.GRAVITY)
    speed -= wrist._summed(t, speed)[-1] / (t[-1] - t[0])
    seen = np.einsum("nji,nj->ni", turned, speed)  # z comes out of the screen
    return bool(seen[(t >= LAST_S[0]) & (t <= LAST_S[1]), 2].mean() > 0)


def main(path):
    found = {}
    for r in silent_impact.sessions(silent_impact.read_array(path)):
        spin = np.linalg.norm(r.gyro, axis=1)
        for at, kind in zip(r.label_times, r.label_kinds):
            first, last = np.searchsorted(r.t, [at - SEARCH_S, at + SEARCH_S])
            if last <= first:
                continue
            peak = r.t[first + int(np.argmax(spin[first:last]))]
            snap = wrist.snap(r.t, r.force, peak)
            side = screen_leads(r.t, r.force, r.gyro, peak if snap is None else snap)
            if side is not None:
                found.setdefault(kind, []).append((side, r.person))
    for kind, rows in found.items():
        print(f"{kind:16s} {len(rows):4d} strokes, {len({p for _, p in rows}):2d} players, back first {sum(not s for s, _ in rows):4d}, screen first {sum(s for s, _ in rows):4d}")


if __name__ == "__main__":
    main(sys.argv[1])
