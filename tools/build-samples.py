"""Build the self-contained CC0 instrument banks. Requires Python 3.10+, numpy and FFmpeg."""
import argparse
import hashlib
import json
import shutil
import struct
import subprocess
import tempfile
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
RATE = 44100
BANKS = json.loads((ROOT / 'tools/sources.json').read_text(encoding='utf8'))


def source(bank, name, sha, cache):
    info = BANKS[bank]
    filepath = cache / bank / name
    if not filepath.exists():
        filepath.parent.mkdir(exist_ok=True, parents=True)
        url = 'https://raw.githubusercontent.com/{}/{}/{}/{}'.format(
            info['repo'], info['revision'], info['directory'], urllib.parse.quote(name))
        with urllib.request.urlopen(url, timeout=45) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != sha:
            raise ValueError('Unexpected download for ' + name)
        filepath.write_bytes(data)
    if hashlib.sha256(filepath.read_bytes()).hexdigest() != sha:
        raise ValueError('Unexpected sample in cache: ' + name)
    return filepath


def encode(entry, bank, cache, ffmpeg):
    string, midi, name, sha = entry
    src = source(bank, name, sha, cache)
    common = [ffmpeg, '-nostdin', '-hide_banner', '-loglevel', 'error', '-threads', '1']
    raw = subprocess.check_output(common + ['-i', str(src), '-ac', '1', '-ar', str(RATE),
                                            '-f', 'f32le', '-'])
    wav = np.frombuffer(raw, '<f4')
    # Retain the attack, including 4 ms of lead-in, and the natural string resonance.
    peak = np.max(np.abs(wav))
    onset = max(0, int(np.argmax(np.abs(wav) > peak * .026)) - round(.004 * RATE))
    wav = wav[onset:onset + round(7.5 * RATE)].copy()
    if peak < .00001 or len(wav) < .40 * RATE:
        raise ValueError('Invalid audio: ' + name)
    rms = np.sqrt(np.mean(wav[:int(RATE * .35)] ** 2))
    wav *= min(.84 / peak, .153 / max(.0001, rms))
    end = min(len(wav) // 6, round(.33 * RATE))
    wav[-end:] *= np.linspace(1, 0, end)
    wav[:36] *= np.linspace(0, 1, 36)
    # A seekable MP3 output preserves the gapless encoder-delay metadata.
    with tempfile.TemporaryDirectory() as td:
        target = Path(td) / 'note.mp3'
        subprocess.run(common + ['-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-',
                                 '-map_metadata', '-1', '-codec:a', 'libmp3lame',
                                 '-b:a', '112k', str(target)], input=wav.tobytes(), check=True)
        return string, midi, target.read_bytes(), len(wav) / RATE


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=ROOT / '.sample-cache')
    parser.add_argument('--ffmpeg', default=shutil.which('ffmpeg'))
    args = parser.parse_args()
    if not args.ffmpeg:
        parser.error('Expecting ffmpeg on PATH or --ffmpeg /path/to/ffmpeg')
    path = ROOT / 'guitar/audio'
    path.mkdir(exist_ok=True)
    for bank, spec in BANKS.items():
        index, payload, durations = [], bytearray(), []
        with ThreadPoolExecutor(max_workers=4) as pool:
            for string, midi, mp3, seconds in pool.map(
                lambda e: encode(e, bank, args.cache, args.ffmpeg), sorted(spec['samples'])
            ):
                index.append([string, midi, len(payload), len(mp3)])
                payload.extend(mp3)
                durations.append(seconds)
        header = json.dumps(index, separators=(',', ':')).encode('ascii')
        (path / (bank + '.bank')).write_bytes(struct.pack('<I', len(header)) + header + payload)
        print(bank, len(index), len(payload), 'bytes', round(min(durations), 2),
              'to', round(max(durations), 2), 's', flush=True)


if __name__ == '__main__':
    main()
