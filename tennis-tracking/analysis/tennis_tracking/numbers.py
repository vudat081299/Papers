from __future__ import annotations

import math


def rounded(value: float | None, digits: int) -> float | int | None:
    """Halves go away from zero, like `rounded()` in Swift; Python's own `round` does not."""
    if value is None or not math.isfinite(value):
        return None
    scaled = math.copysign(math.floor(abs(value) * 10**digits + 0.5), value)
    return int(scaled) if digits == 0 else scaled / 10**digits + 0.0
