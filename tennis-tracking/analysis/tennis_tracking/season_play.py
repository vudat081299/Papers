"""One made-up session, stroke by stroke, and the habits put into it on purpose.

One chance of a miss carries every habit: their logits add up. `Effects` is the only place that says how large they are."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from . import config
from .season_court import Feet

CROSS, MATCH, SERVE, FED = "Thuận tay chéo sân", "Đấu tập", "Giao bóng", "Bóng mớm"
OTHER_WRIST, FILM = "other wrist", "film"  # sessions without a name for the drill


@dataclass(frozen=True)
class Effects:
    """Logits, on top of `base`."""

    base: float = -1.65
    cell: float = 1.00  # a backhand 1-2 m behind the baseline
    speed: float = 0.25  # for each standard deviation harder
    second: float = 0.40  # the second way of a forehand or a backhand
    run: float = 0.40  # when the ball is far and the player is still running
    month: float = -0.60  # the last 30 days
    form: float = 0.20  # one standard deviation from day to day
    bad_day: float = 1.60
    trial: float = 0.45  # added with the old way, taken off with the new
    closer: float = 0.70  # the same for the trial of what the page advises, where the new way is
    closer_m: float = 0.7  # to stand this much nearer to the baseline
    drop_m: float = 0.09  # how much lower the wrist of a missed forehand of the usual way comes in, around 0.14 s before the ball

    # Not logits: what the arm does, whatever the result
    second_on_the_run: float = 0.14  # how much more often the second way comes out on the run
    drilled: float = 0.13  # how much less often the forehand's second way comes out in practice in the last 30 days; matches stay as they were
    fade: float = 0.025  # how much softer every ten minutes


HOME = {CROSS: (-1.1, 6.5), MATCH: (-1.2, 5.5), SERVE: (-1.0, 5.5), FED: (-1.1, 5.5), OTHER_WRIST: (-1.1, 5.5), FILM: (-1.2, 5.5)}
SECOND_WAY = {"forehand": 0.20, "backhand": 0.28}  # of the strokes, standing
BACKHANDS = {CROSS: 0.30, MATCH: 0.42, FED: 0.35, OTHER_WRIST: 0.40, FILM: 0.42}
SHORT_BALLS = {CROSS: 0.02, MATCH: 0.14, FED: 0.03, OTHER_WRIST: 0.05, FILM: 0.1}
NET = 11.885
BENCH = (NET, -1.6)


@dataclass
class Hit:
    t: float
    kind: str
    z: float  # how hard, in standard deviations of this session
    miss: bool
    block: int | None
    second: bool  # played in the second way of its kind


class Play:
    """One session, stroke by stroke: what comes next depends on how the last one ended."""

    def __init__(self, rng, drill: str, count: int, day: float, e: Effects, arms_of_blocks: list[str], recent: bool = False, closer: bool = False):
        self.rng, self.drill, self.count, self.day, self.e, self.blocks, self.recent = rng, drill, count, day, e, arms_of_blocks, recent
        self.closer = closer
        self.home = np.array(HOME[drill]) + rng.normal(0, 0.12, 2)
        self.feet = Feet(self.home)
        self.hits: list[Hit] = []
        self.sounds: list[float] = []  # of the opponent's strokes
        self.ends = [0.0]  # when the player changed ends
        self.t = 0.0
        self.rushed = False
        self.run()

    def far(self, t: float) -> bool:
        return sum(t >= v for v in self.ends) % 2 == 0

    def run(self) -> None:
        rng, since = self.rng, 0
        self.t = 12 + 6 * rng.random()
        while len(self.hits) < self.count:
            before = len(self.hits)
            {SERVE: self.one_serve, FED: self.feeds}.get(self.drill, self.rally)()
            since += len(self.hits) - before
            if len(self.hits) < self.count:
                pause = since >= {SERVE: 25, FED: 0}.get(self.drill, 34)
                since = 0 if pause else since
                self.rest() if pause else self.between()
        self.duration = self.t + 6 + 4 * rng.random()

    # What happens between rallies

    def between(self) -> None:
        """Slows down, walks to a ball, comes back in time."""
        gap = self.rng.uniform(8, 14) if self.drill == SERVE else self.rng.uniform(8, 17)
        now, self.t = self.t, self.t + gap
        rng, feet = self.rng, self.feet
        self.settle(now)
        spare = (gap - 4.5) * 0.9 / 2
        spot = np.array([rng.uniform(-4.5, 4), rng.uniform(0.5, 10.5)])
        way = spot - feet.place
        if spare > 1:
            arrived = feet.walk(feet.free + rng.uniform(0.2, 0.6), feet.place + way * min(1, spare / np.linalg.norm(way)))
            feet.walk(max(arrived + 0.4, self.t - 2.2 - np.linalg.norm(feet.place - self.wait()) / 1.0), self.wait())
        else:
            feet.walk(feet.free, self.wait())

    def rest(self) -> None:
        now, feet, rng = self.t, self.feet, self.rng
        self.settle(now)
        if self.drill == FED:  # everybody picks up balls
            end = now + rng.uniform(32, 45)
            while feet.free < end - 14:
                feet.walk(feet.free + rng.uniform(0.5, 1.5), (feet.place[0] + rng.uniform(-4, 5), rng.uniform(1, 10)) if feet.place[0] < 5 else (1, 4))
        else:
            sits = feet.walk(feet.free + 0.5, BENCH) + (rng.uniform(150, 210) if self.drill == CROSS else rng.uniform(25, 45))
            end = sits + 14
            if self.drill == MATCH:
                feet.change_ends(sits)
                self.ends.append(feet.moves[-1][0])
                feet.walk(feet.free, (NET - 1, 11.8))
        self.t = max(end, feet.walk(feet.free + 0.5, self.wait()) + 2.2)

    def settle(self, now: float) -> None:
        """The last steps of a run."""
        self.feet.go(now + 0.25, now + 1.5, self.feet.place + self.rng.normal(0, 0.35, 2) + 0.25 * (self.home - self.feet.place))

    def wait(self) -> np.ndarray:
        if self.drill == SERVE:
            return self.serving_spot()
        return self.home + self.rng.normal(0, 0.15, 2)

    # Strokes

    def hit(self, kind: str, depth: float) -> bool:
        e, i = self.e, len(self.hits)
        z = self.rng.normal()
        block = i // config.TRIAL_BLOCK_STROKES if self.arm() else None
        logit = e.base + self.day + e.speed * z
        logit += e.cell * (kind == "backhand" and 1 <= depth < 2)
        rushed = self.rushed and kind in SECOND_WAY
        second = kind in SECOND_WAY and bool(self.rng.random() < self.share(kind) + e.second_on_the_run * rushed)
        logit += e.second * second + e.run * rushed
        if block is not None:
            helps = e.closer if self.closer else e.trial
            logit += helps if self.arm() == "old" else -helps
        miss = bool(self.rng.random() < 1 / (1 + np.exp(-logit)))
        self.hits.append(Hit(self.t, kind, z, miss, block, second))
        return miss

    def arm(self) -> str | None:
        """Which way the next stroke is to be played, when it belongs to a trial."""
        block = len(self.hits) // config.TRIAL_BLOCK_STROKES
        return self.blocks[block] if block < len(self.blocks) else None

    def share(self, kind: str) -> float:
        return SECOND_WAY[kind] - self.e.drilled * (kind == "forehand" and self.recent and self.drill != MATCH)

    def serving_spot(self) -> np.ndarray:
        right = len(self.hits) % 2 == 0
        return np.array([-0.35, 6.3 if right else 4.7]) + self.rng.normal(0, 0.12, 2)

    def one_serve(self) -> bool:
        """The feet stay behind the line until the ball is gone, then land inside the court."""
        self.feet.walk(self.t - 3, self.feet.place)
        miss = self.hit("overhead", -self.feet.place[0])
        self.feet.go(self.t + 0.05, self.t + 0.9, self.feet.place + [1.0, 0.0])
        return miss

    def run_to(self, start: float, place) -> None:
        """In time for a near ball; a far one is hit on the run."""
        self.rushed = far = bool(np.linalg.norm(place - self.feet.place) > 1.7)
        self.feet.go(start, self.t + (self.rng.uniform(0.1, 0.4) if far else self.rng.uniform(-0.25, 0.1)), place, self.rng.normal(0, 0.08))

    def target(self) -> tuple[str, np.ndarray]:
        """Where the next ground stroke is played: forehands on the right of where the player waits."""
        rng = self.rng
        backhand = rng.random() < BACKHANDS[self.drill]
        wide = rng.gamma(3.0, 0.95) - 0.2
        y = self.home[1] + (-wide if backhand else wide * 0.9)
        short = rng.random() < SHORT_BALLS[self.drill]
        x = rng.uniform(0.8, 2.8) if short else -np.clip(rng.normal(1.25, 0.8), -0.6, 3.6)
        if self.closer and not short and self.arm() == "new":
            x += self.e.closer_m
        return "backhand" if backhand else "forehand", np.array([x, np.clip(y, -0.6, 11.6)])

    def feeds(self) -> None:
        """A basket of balls at a steady pace; a miss changes nothing."""
        rng, feet = self.rng, self.feet
        for i in range(min(rng.integers(13, 19), self.count - len(self.hits))):
            if i:
                self.t += rng.normal(3.5, 0.12)
            self.sounds.append(self.t - 1.2)
            kind, place = self.target()
            place = self.home + 0.75 * (place - self.home)
            feet.go(self.t - 1.15, self.t + rng.uniform(-0.15, 0.1), place, rng.normal(0, 0.06))
            self.hit(kind, -feet.at(self.t)[0, 0])
            feet.go(self.t + 0.3, self.t + 1.75, self.home + rng.normal(0, 0.3, 2), rng.normal(0, 0.06))

    def rally(self) -> None:
        rng, feet = self.rng, self.feet
        order, near_net = 0, False
        serving = self.drill in (MATCH, FILM) and (len(self.ends) + len(self.hits) // 18) % 2 == 0
        if serving:
            feet.walk(self.t - 5.5, self.serving_spot())
            self.t = max(self.t, feet.free + 1.5)
            over = self.one_serve() or rng.random() < 0.3
        else:
            self.sounds.append(self.t - 1.6)
            kind, place = self.target()
            self.run_to(self.t - 1.4, self.home + 0.85 * (place - self.home))
            over = self.hit(kind, -feet.at(self.t)[0, 0]) or rng.random() < 0.16
        while not over and len(self.hits) < self.count:
            order += 1
            gap = float(np.clip(rng.normal(3.2, 0.6), 2.0, 4.7))
            if serving and order == 1:
                gap = max(gap, 2.6)
            half, now = self.t + gap / 2, self.t
            self.t += gap
            self.sounds.append(half)
            here = feet.place
            comes_in = not near_net and here[0] > 0.6 and rng.random() < 0.75
            near_net = near_net or comes_in
            if near_net:
                feet.go(now + 0.2, half + 0.1, (max(here[0], 6.2) + rng.normal(0, 0.3), 5.5 + rng.normal(0, 0.5)))
            else:
                # Some recoveries stop early: the player watches the ball.
                share = rng.uniform(0.85, 1.0) if rng.random() < 0.46 else rng.uniform(0.0, 0.3)
                feet.go(now + 0.2, half + 0.05, here + share * (self.home + rng.normal(0, 0.3, 2) - here), rng.normal(0, 0.08))
            if near_net:
                high = rng.random() < 0.18
                right = rng.random() < 0.55
                kind = "overhead" if high else "forehand_volley" if right else "backhand_volley"
                place = np.array([rng.uniform(5.5, 7) if high else rng.uniform(7.8, 9.6), feet.place[1] + rng.uniform(0.3, 1.8) * (1 if right else -1)])
            else:
                kind, place = self.target()
            self.run_to(half + 0.2, place)
            over = self.hit(kind, -feet.at(self.t)[0, 0]) or rng.random() < (0.45 if near_net else 0.16)
