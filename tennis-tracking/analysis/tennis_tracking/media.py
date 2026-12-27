"""Mono audio of a session: audio.wav when present, else the sound of video.mov through ffmpeg."""

from __future__ import annotations

import shutil
import subprocess

import numpy as np
from scipy.io import wavfile

from .formats import Session

RATE = 8000


def load_audio(session: Session) -> tuple[np.ndarray, float] | None:
    wav, video = session.path / "audio.wav", session.path / "video.mov"
    if wav.exists():
        rate, x = wavfile.read(wav)
        scale = np.iinfo(x.dtype).max if np.issubdtype(x.dtype, np.integer) else 1.0
        x = x if x.ndim == 1 else x.mean(axis=1)
        return (x / scale).astype(np.float32), float(rate)
    if video.exists() and shutil.which("ffmpeg"):
        command = ["ffmpeg", "-v", "error", "-i", str(video), "-vn", "-ac", "1", "-ar", str(RATE), "-f", "s16le", "-"]
        done = subprocess.run(command, capture_output=True, check=False)
        if done.returncode == 0 and done.stdout:
            return np.frombuffer(done.stdout, "<i2").astype(np.float32) / 32768, float(RATE)
    return None
