"use strict";

// One small file for all tones. Each slot is an isolated 200 ms take, including
// trailing silence. Split once so no playback-rate change can bleed into a neighbor.
class PercussionKit {
  static voices = {
    kick:  {label:'打底鼓', sign:'＋', trim:1.08},
    board: {label:'拍板',   sign:'＊', trim:1.03},
    slap:  {label:'拍弦',   sign:'×', trim:1.02}
  };

  constructor() {
    this.samples = null;
    this.levels = {kick:1, board:1, slap:1};
    this.next = {kick:0, board:0, slap:0};
    this.backup = {};
  }

  async load() {
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(), 20000);
    try {
      const response = await fetch('audio/percussion.wav', {signal:controller.signal});
      if (!response.ok) throw Error('HTTP ' + response.status);
      const Decoder = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const ctx = new Decoder(1, 1, 44100);
      const data = await ctx.decodeAudioData(await response.arrayBuffer());
      const slot = Math.round(data.sampleRate / 5);
      if (data.numberOfChannels !== 1 || data.length !== 9 * slot) throw Error('Invalid percussion kit');
      const raw = data.getChannelData(0), takes = {};
      let offset = 0;
      for (const key of Object.keys(PercussionKit.voices)) {
        takes[key] = Array.from({length:3}, ()=>{
          const b = ctx.createBuffer(1, slot, data.sampleRate);
          b.getChannelData(0).set(raw.subarray(offset, offset+slot));
          offset += slot;
          return b;
        });
      }
      this.samples = takes;
    } finally {
      clearTimeout(timer);
    }
  }

  // Offline/slow-connection fallback. Excite several damped body modes with
  // a short noise burst. On the low strings retain a brighter second contact.
  synth(ctx, key) {
    if (this.backup[key]) return this.backup[key];
    const rate = 24000;
    const buffer = ctx.createBuffer(1, rate/5, rate);
    const y = buffer.getChannelData(0);
    const modes = {
      kick: [[70,.50,.043],[138,.29,.024],[242,.09,.014]],
      board:[[175,.16,.019],[392,.23,.014],[625,.16,.012],[1150,.11,.007]],
      slap: [[136,.14,.017],[3190,.08,.009],[4160,.06,.013]]
    }[key];
    let seed = 92017, last = 0;
    for (let i=0; i<y.length; i++) {
      const t = i/rate;
      seed = (Math.imul(seed,1664525)+1013904223)>>>0;
      const noise = seed/2147483648-1;
      const attack = key==='slap' ? (noise-last)*(.22*Math.exp(-t/.014)+.07*Math.exp(-Math.abs(t-.006)/.003))
        : key==='board' ? noise*.39*Math.exp(-t/.008) : noise*.09*Math.exp(-t/.004);
      last = noise;
      let body = 0;
      for (const [f,amp,decay] of modes) body += amp*Math.sin(2*Math.PI*f*t)*Math.exp(-t/decay);
      y[i] = Math.tanh(attack+body)*Math.min(1,t/.001,(.2-t)/.02);
    }
    this.backup[key] = buffer;
    return buffer;
  }

  play(bus, key, strength=1, at=bus.context.currentTime, level=this.levels[key]) {
    if (!level || !strength) return;
    const ctx=bus.context, source=ctx.createBufferSource(), gain=ctx.createGain();
    const index=this.next[key];
    this.next[key]=(index+1)%3;
    source.buffer = this.samples?.[key][index] || this.synth(ctx,key);
    if(!this.samples)source.playbackRate.value=[1,.976,1.018][index];
    gain.gain.value=level*strength*PercussionKit.voices[key].trim;
    source.connect(gain).connect(bus);
    source.onended=()=>{source.disconnect();gain.disconnect()};
    source.start(at);
    return source;
  }

  // One physical strike per technique, even when the thumb crosses two strings.
  // Damp only the marked strings. A kick or board hit must not choke a chord.
  group(strings, h, downbeat, at) {
    const keys=Moves.kinds(h);
    if (!keys.length) return;
    if(keys.includes('slap')){
      for(const n of h.notes)if(Moves.slap(n,h))strings.damp(n[0],at);
    }
    const withNotes=h.notes.some(n=>n[1]>=0&&!Moves.slap(n,h)&&n[4]!=='延音');
    const strength=(keys.length>1 ? .76 : 1)*(withNotes ? .90 : 1)*(downbeat ? 1.06 : 1);
    for (const key of keys) {
      // Leave space for a quick hammer-on or pull-off between main accents.
      const lightKick=key==='kick'&&withNotes&&h.at>0;
      const weight=lightKick ? (h.at>.6 ? .70 : .84) : 1;
      const track=key==='slap'?'slap':'drums';
      this.play(strings.tracks[track],key,strength*weight,at);
    }
  }
}
