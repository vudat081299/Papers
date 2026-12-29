import numpy as np
import pytest

from tennis_tracking import jolts
from tennis_tracking.formats import FormatError

# The same bytes as in JoltTests.swift.
FILE = bytes.fromhex("544a4c5401000800" "0000000000002940" "0000000000802840" "02000000" "e7fffe53" "0000000200fc0001" "4b00ff7f000000e0")


def test_the_bytes_of_the_watch():
    (jolt,) = jolts.decode(FILE)
    assert jolt.center == 12.5 and jolt.t == pytest.approx([12.25, 12.2515], abs=1.1e-5)
    np.testing.assert_allclose(jolt.force, [[1, -2, 0.5], [64, 0, -16]], atol=0.01)


def test_what_is_cut_off_or_damaged_ends_the_file():
    assert len(jolts.decode(FILE + FILE[8:])) == 2
    assert len(jolts.decode(FILE + FILE[8:-1])) == 1
    assert jolts.decode(FILE[:-1] + b"\0") == []
    with pytest.raises(FormatError):
        jolts.decode(b"hello world")
