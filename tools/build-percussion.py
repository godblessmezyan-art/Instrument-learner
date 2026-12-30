"""Rebuild the nine one-shots from the supplied performance, without including the recording.
Requires Python 3.10+, NumPy, SciPy and FFmpeg. Timestamps refer to the original 44.1 kHz mono file.
"""
import argparse
import shutil
import subprocess
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io.wavfile import write

SR = 44100
SLOT = SR // 5  # 200 ms per slot, including trailing silence
# Each window is a lone technique, with no simultaneous picked note.
TAKES = {
    'kick':  [86.0389, 190.3304, 30.8454],
    'board': [63.1659, 131.7525, 60.3147],
    'slap':  [259.0746, 63.3753, 190.5339],
}
DEST = Path(__file__).resolve().parents[1] / 'guitar/audio/percussion.wav'


def rms(x):
    return np.sqrt(np.mean(x ** 2))


def band(x, lo, hi):
    sos = signal.butter(3, [lo, hi], btype='bandpass', fs=SR, output='sos')
    return signal.sosfiltfilt(sos, x)


def clean(x, at):
    # Estimate the ringing chord before the strike; attenuate sustained partials
    # without softening the leading edge of the new hit.
    start = round((at - .003) * SR)
    pre = round(.085 * SR)
    y = x[start-pre:start+SLOT]
    if len(y) != pre + SLOT or rms(y[pre:pre+2205]) < .02:
        raise ValueError(f'Missing attack at {at}s')
    kwargs = dict(fs=SR, nperseg=1024, noverlap=896)
    _, t, z = signal.stft(y, **kwargs)
    floor = np.median(abs(z[:, (t > .012) & (t < .070)]), axis=1, keepdims=True)
    snr = abs(z) / (floor + .0001)
    z *= snr**2 / (snr**2 + 4.5)
    _, out = signal.istft(z, **kwargs)
    return out[pre:pre+SLOT]


def shape(y, key):
    t = np.arange(SLOT) / SR
    def layer(lo, hi, level, hold, decay):
        s = band(y, lo, hi)
        # Match only the first 40 ms. Decay and actual take length remain independent.
        return s * level / max(.001, rms(s[:1764])) * np.exp(-np.maximum(t-hold, 0) / decay)

    if key == 'kick':
        # Keep the low body modes and a small hand impact for phone speakers.
        hit = (layer(36, 114, .185, .055, .081) + layer(116, 320, .108, .038, .034)
               + layer(340, 1150, .032, .012, .014) + layer(1400, 7400, .019, .005, .009))
        # The close-miked low mode decays very quickly. Carry it through the
        # release without extending the much shorter high-frequency contact.
        low = band(y, 47, 91)
        tail = (t >= .026) & (t <= .076)
        mode = np.exp(2j*np.pi*69*t)
        phase = np.angle(np.vdot(mode[tail], low[tail]))
        hit += (mode*np.exp(1j*phase)).real * .068 * np.exp(-np.maximum(t-.035, 0)/.058) * np.clip((t-.024)/.023,0,1)
        end = .182
    elif key == 'board':
        # Broad, short wood contact with the fingers. Reduce the low thump.
        hit = (layer(92, 205, .085, .034, .032) + layer(215, 850, .102, .021, .025)
               + layer(860, 2800, .065, .015, .022) + layer(2850, 9200, .044, .009, .012))
        end = .116
    else:
        # A brief thumb impact under the metal-on-fret rattle.
        hit = (layer(55, 192, .073, .021, .019) + layer(210, 980, .040, .017, .018)
               + layer(1080, 4700, .066, .024, .022) + layer(4800, 11200, .042, .016, .018))
        end = .097
    # Diffuse early reflections, printed into each take to avoid a separate
    # convolver on mobile. Keep enough silence between adjacent slots.
    room = np.zeros(SLOT)
    rng = np.random.default_rng(92)
    room[425:3510] = rng.standard_normal(3085) * np.exp(-np.arange(3085)/1170)
    room *= (.14 if key == 'kick' else .225) / np.linalg.norm(room)
    hit += signal.fftconvolve(band(hit, 78, 5600), room)[:SLOT]
    hit *= np.sin(np.clip(t/.002, 0, 1)*np.pi/2)**2
    hit *= np.sin(np.clip((end-t)/.030, 0, 1)*np.pi/2)**2
    # Soft peak rounding on the hardest transients.
    return .75 * np.tanh(hit/.75)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('--ffmpeg', default=shutil.which('ffmpeg'))
    parser.add_argument('--output', type=Path, default=DEST)
    args = parser.parse_args()
    if not args.ffmpeg:
        parser.error('Provide --ffmpeg or put ffmpeg on PATH')
    raw = subprocess.check_output([args.ffmpeg, '-nostdin', '-v', 'error', '-i', str(args.input),
                                   '-vn', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'])
    x = np.frombuffer(raw, dtype='<f4')
    hits = []
    for key, takes in TAKES.items():
        for at in takes:
            hit = shape(clean(x, at), key)
            print(key, at, 'peak %.3f, RMS (50ms) %.3f' % (abs(hit).max(), rms(hit[:2205])))
            hits.append(hit)
    write(args.output, SR, np.round(32767*np.concatenate(hits)).astype('<i2'))


if __name__ == '__main__':
    main()
