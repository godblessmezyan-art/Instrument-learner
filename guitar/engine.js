"use strict";

// Apply this once to the combined signal, including the click. Preserve
// the quiet parts and leave headroom for coincident pick and body attacks.
function createOutput(ctx) {
  const trim = ctx.createGain(), guard = ctx.createWaveShaper();
  trim.gain.value = .90;
  guard.curve = Float32Array.from({length:4097}, (_, i) => {
    const x = i/2048 - 1, a = Math.abs(x);
    return a <= .80 ? x : Math.sign(x) * (.80 + .15 * Math.tanh((a-.80)/.15));
  });
  trim.connect(guard).connect(ctx.destination);
  return trim;
}

// A bank holds independently decodable mono MP3 notes. Only the selected
// instrument stays resident. Discard an outstanding load on a rapid switch.
class InstrumentBank {
  async load(id) {
    this.request?.abort();
    this.samples = null;
    if (id === 'synth') return;
    const request = this.request = new AbortController();
    const timeout = setTimeout(() => request.abort(), 30000);
    try {
      const response = await fetch('audio/' + id + '.bank', {signal:request.signal});
      if (!response.ok) throw Error('HTTP ' + response.status);
      const bytes = await response.arrayBuffer();
      const size = new DataView(bytes).getUint32(0, true);
      const rows = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, size)));
      const Decoder = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const decoder = new Decoder(1, 1, 44100);
      const samples = [];
      let i = 0;
      async function worker() {
        while (i < rows.length) {
          if (request.signal.aborted) throw Error('Cancelled');
          const [string, midi, offset, length] = rows[i++];
          const start = 4 + size + offset;
          const buffer = await decoder.decodeAudioData(bytes.slice(start, start + length));
          samples.push({string, midi, buffer});
        }
      }
      await Promise.all(Array.from({length:4}, worker));
      if (!samples.length || request.signal.aborted) throw Error('Unavailable');
      this.samples = samples.sort((a,b) => a.midi - b.midi);
    } finally {
      clearTimeout(timeout);
    }
  }

  nearest(string, midi) {
    let best, distance = Infinity;
    for (const sample of this.samples || []) {
      // Prefer the actual guitar string, except for extreme alternate tunings.
      const d = Math.abs(sample.midi - midi) + (sample.string && sample.string !== string ? 8 : 0);
      if (d < distance) { best = sample; distance = d; }
    }
    return best;
  }
}

// Find a phase-aligned splice in the resonant part of a note. Crossfade
// into it once per loop. Never loop the pick attack or the recording's end.
function sustainLoop(ctx, sample) {
  if (sample.loop) return sample.loop;
  const {buffer, midi} = sample, rate = buffer.sampleRate;
  const x = buffer.getChannelData(0);
  const start = Math.round(rate * Math.min(.52, buffer.duration * .28));
  const fade = Math.round(rate * .10);
  const end = Math.round(rate * Math.min(1.26, buffer.duration * .69));
  const period = Math.ceil(rate / (440 * 2**((midi-69)/12)));
  let error = Infinity, splice = end;
  for (let j = end; j < end + period; j += 2) {
    let cost = 0;
    for (let k = 0; k < fade; k += 16) cost += (x[start+k] - x[j+k]) ** 2;
    if (cost < error) { error = cost; splice = j; }
  }
  const copy = ctx.createBuffer(1, splice + fade, rate);
  const y = copy.getChannelData(0);
  y.set(x.subarray(0, y.length));
  for (let k = 0; k < fade; k++) {
    const mix = .5 - .5 * Math.cos(Math.PI * k / fade);
    y[splice+k] += (x[start+k] - y[splice+k]) * mix;
  }
  sample.loop = {buffer:copy, loopStart:(start+fade)/rate, loopEnd:copy.duration, loop:true};
  return sample.loop;
}

class StringPlayer {
  constructor(ctx, output, bank) {
    this.ctx = ctx;
    this.bank = bank;
    this.strings = new Map();
    this.bus = ctx.createDynamicsCompressor();
    this.bus.threshold.value = -13;
    this.bus.knee.value = 12;
    this.bus.ratio.value = 5;
    this.bus.attack.value = .004;
    this.bus.release.value = .16;
    this.bus.connect(output);
    // All three stems run on the same transport. Keep the gates ahead of
    // the compressor so muted attacks cannot duck the tracks being heard.
    this.tracks = {};
    for (const key of ['drums','slap','guitar']) {
      const input = ctx.createGain();
      input.connect(this.bus);
      this.tracks[key] = input;
    }
  }

  setMix(levels, immediate = false) {
    const now = this.ctx.currentTime;
    for (const [key, value] of Object.entries(levels)) {
      const param = this.tracks[key].gain;
      if (immediate) param.setValueAtTime(value, now);
      else param.setTargetAtTime(value, now, .005);
    }
  }

  damp(string, at = this.ctx.currentTime) {
    const old = this.strings.get(string);
    if (!old) return;
    this.strings.delete(string);
    // Separate gate so a pending attack or release cannot undo a mute.
    old.gate.gain.setTargetAtTime(0, at, .007);
    old.source.stop(Math.min(old.end, at + .045));
  }

  silence() {
    for (const string of this.strings.keys()) this.damp(string);
  }

  pluck(string, midi, effect, duration, delay = 0, volume = 1, when = this.ctx.currentTime) {
    const ctx = this.ctx, at = when + delay;
    const previous = this.strings.get(string);
    if (effect === '延音' && previous?.midi === midi && previous.end > at) return;
    this.damp(string, at);
    const sample = this.bank.nearest(string, midi);
    const legato = ['击弦','勾弦','滑入','延音','点弦'].includes(effect);
    const slide = effect === '滑入' && previous && Math.abs(previous.midi - midi) <= 12;
    const seconds = effect === '轻触' ? .22 : Math.max(.1, Math.min(24, duration));
    const gain = ctx.createGain(), gate = ctx.createGain();
    const source = sample ? ctx.createBufferSource() : ctx.createOscillator();
    const pitch = sample ? source.playbackRate : source.frequency;
    const target = sample ? 2 ** ((midi - sample.midi) / 12) : 440 * 2 ** ((midi-69)/12);
    const extended = sample && seconds > 3.5;
    if (extended) Object.assign(source, sustainLoop(ctx, sample));
    else if (sample) source.buffer = sample.buffer;
    else source.type = 'triangle';
    if (slide) {
      pitch.setValueAtTime(target * 2 ** ((previous.midi-midi)/12), at);
      pitch.exponentialRampToValueAtTime(target, at + .09);
    } else pitch.setValueAtTime(target, at);

    const peak = volume * (sample ? .60 : .14) * (legato ? .81 : 1) *
      (effect === '轻触' ? .72 : effect === '扫弦' ? .87 : 1);
    const attack = legato ? .023 : .003;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    // Natural mode keeps the original sample envelope; extended mode adds
    // a decaying sustain, then releases. A new pluck takes over at any time.
    const release = seconds * (extended ? .62 : .72);
    if (sample && release > .35) gain.gain.exponentialRampToValueAtTime(peak * .79, at + .32);
    gain.gain.exponentialRampToValueAtTime(peak * (extended ? .27 : sample ? .72 : .13), at + release);
    gain.gain.exponentialRampToValueAtTime(.0001, at + seconds);
    source.connect(gain).connect(gate).connect(this.tracks.guitar);
    const note = {source, gate, midi, end:at + seconds};
    this.strings.set(string, note);
    source.onended = () => {
      if (this.strings.get(string) === note) this.strings.delete(string);
      source.disconnect(); gain.disconnect(); gate.disconnect();
    };
    source.start(at);
    source.stop(note.end + .01);
  }
}
