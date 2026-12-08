"""Local, offline speech-to-text with word-level timestamps (no API, no cost).

Usage: python3 whisper_transcribe.py <audio> <out.json> [model] [language]
"""
import json
import os
import subprocess
import sys
import tempfile
import time
import wave

import numpy as np
from faster_whisper import WhisperModel


def load_audio_16k(path):
    """Decode any audio/video file to a 16 kHz mono float32 array with ffmpeg.

    Done here instead of faster-whisper's PyAV decoder so the script does not
    depend on a PyAV build that still supports its API.
    """
    tmp = tempfile.mktemp(suffix=".wav")
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "wav", tmp],
        check=True,
    )
    with wave.open(tmp, "rb") as w:
        raw = w.readframes(w.getnframes())
    os.unlink(tmp)
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0

audio, out = sys.argv[1], sys.argv[2]
model_name = sys.argv[3] if len(sys.argv) > 3 else "small"
language = sys.argv[4] if len(sys.argv) > 4 else "ar"

t0 = time.time()
model = WhisperModel(model_name, device="cpu", compute_type="int8", cpu_threads=1,
                     download_root="/downloads/models")
audio_samples = load_audio_16k(audio)
segs, info = model.transcribe(
    audio_samples,
    language=language,
    word_timestamps=True,
    vad_filter=True,
    beam_size=1,
    condition_on_previous_text=False,
    initial_prompt=os.environ.get('WHISPER_PROMPT') or None,
)
words, segments, text = [], [], []
for s in segs:
    segments.append({"start": round(s.start, 3), "end": round(s.end, 3), "text": s.text.strip()})
    text.append(s.text.strip())
    for w in (s.words or []):
        token = w.word.strip()
        if token:
            words.append({"w": token, "s": round(w.start, 3), "e": round(w.end, 3)})

json.dump(
    {
        "text": " ".join(text),
        "words": words,
        "segments": segments,
        "language": getattr(info, "language", language),
        "duration": round(segments[-1]["end"], 3) if segments else 0,
        "model": f"local-whisper:{model_name}",
        "elapsed": round(time.time() - t0, 1),
    },
    open(out, "w"),
    ensure_ascii=False,
)
print(f"local whisper {model_name}: {len(words)} words in {round(time.time() - t0, 1)}s", flush=True)
