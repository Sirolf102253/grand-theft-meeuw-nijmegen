// Over-the-top sound effects, synthesised with Web Audio plus one local Nijmeegse horn recording.
const MALE_VOICE_NAME = /(?:male|maarten|ruben|xander|david|daniel|fred|alex|adam|anthony|arthur|bram|brian|carlos|christopher|diego|edward|eric|george|guy|henk|henrique|jack|jacob|james|jan|jasper|john|jorge|jos|juan|lucas|mark|matthew|michael|oliver|oscar|piet|rishi|sem|thomas|tom|willem)/i;
const FEMALE_VOICE_NAME = /(?:female|woman|samantha|victoria|karen|moira|tessa|fiona|serena|susan|allison|ava|emma|lotte|sophie|anna|maria|elena|monica|paulina|zira|helena|alicia|andrea|annie|auntie|belinda)/i;

function maleVoiceScore(voice) {
  const name = String(voice.name || ''), gender = String(voice.gender || '').toLowerCase();
  if (gender === 'female' || FEMALE_VOICE_NAME.test(name)) return -Infinity;
  const namedMale = MALE_VOICE_NAME.test(name), genderedMale = gender === 'male';
  if (!namedMale && !genderedMale) return -Infinity;
  return (String(voice.lang || '').toLowerCase().startsWith('nl') ? 50 : 0) + (genderedMale ? 20 : 0) + (namedMale ? 10 : 0);
}

export class Sound {
  constructor() {
    this.ctx = null;
    this.on = true;
    this.mode = 'car';
    this.gullT = 3;
    this.heAudio = null;
    this.hePlayToken = 0;
  }

  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain();
    this.master.gain.value = this.on ? 0.55 : 0;
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp).connect(c.destination);
    // a second of white noise, reused by every noisy effect
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // engine: two detuned saws and a square, driven hard through a waveshaper
    this.eng = c.createGain(); this.eng.gain.value = 0;
    const drive = c.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 4); }
    drive.curve = curve;
    this.engF = c.createBiquadFilter(); this.engF.type = 'lowpass'; this.engF.frequency.value = 900; this.engF.Q.value = 6;
    this.oscs = [['sawtooth', 1], ['sawtooth', 1.012], ['square', 0.5]].map(([type, mul]) => {
      const o = c.createOscillator(); o.type = type; o.frequency.value = 60; o.start();
      const g = c.createGain(); g.gain.value = type === 'square' ? 0.35 : 0.5;
      o.connect(g).connect(drive);
      return { o, mul };
    });
    // propeller / wing beat flutter
    this.lfo = c.createOscillator(); this.lfo.frequency.value = 0; this.lfoG = c.createGain(); this.lfoG.gain.value = 0;
    this.lfo.connect(this.lfoG).connect(this.eng.gain); this.lfo.start();
    drive.connect(this.engF).connect(this.eng).connect(this.master);
    // wind and tyre squeal from looping noise
    const loop = (type, f, q) => {
      const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.start();
      const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const g = c.createGain(); g.gain.value = 0;
      s.connect(fl).connect(g).connect(this.master);
      return { g, fl };
    };
    this.wind = loop('bandpass', 500, 0.6);
    this.squeal = loop('bandpass', 2600, 18);
    this.water = loop('lowpass', 400, 1);
    this.hePlayer()?.load?.();
  }

  setOn(v) {
    this.on = v;
    if (this.master) this.master.gain.setTargetAtTime(v ? 0.55 : 0, this.ctx.currentTime, 0.05);
    if (!v) {
      this.heAudio?.pause();
      try { window.speechSynthesis?.cancel(); } catch {}
    }
  }

  // called every frame
  update(dt, mode, v, input) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime, k = 0.08;
    const spd = Math.abs(v.speed);
    let f = 0, vol = 0, cut = 900, lfoF = 0, lfoA = 0, wind = 0, squeal = 0, water = 0;
    if (mode === 'car') {
      // fake gearbox: rpm climbs, drops at each shift
      const gears = [0, 9, 17, 26, 36, 48, 70];
      let g = 1; while (g < gears.length - 1 && spd > gears[g]) g++;
      const r = (spd - gears[g - 1]) / (gears[g] - gears[g - 1]);
      const rpm = 900 + Math.min(1, Math.max(0, r)) * 5200 + (input.y > 0 ? 400 : 0);
      f = rpm / 60 * 1.2;
      vol = 0.14 + Math.max(0, input.y) * 0.22 + (input.boost ? 0.12 : 0);
      cut = 500 + rpm * 0.35 + (input.boost ? 1500 : 0);
      squeal = (spd > 9 && Math.abs(input.x) > 0.6 ? (spd - 9) / 30 : 0) + (input.action && spd > 4 ? 0.5 : 0);
      wind = spd / 140;
    } else if (mode === 'boat') {
      f = 38 + spd * 3.2; vol = 0.12 + Math.max(0, input.y) * 0.18; cut = 380 + spd * 40;
      water = 0.08 + spd / 40;
    } else if (mode === 'plane') {
      f = 70 + spd * 1.6; vol = 0.16 + (input.boost ? 0.12 : 0); cut = 1400 + spd * 20;
      lfoF = 18 + spd * 0.4; lfoA = 0.08; wind = 0.08 + spd / 300;
    } else if (mode === 'bird') {
      vol = 0; wind = 0.05 + spd / 60;
    } else if (mode === 'heli') {
      const sp = v.spool || 0;
      f = 40 + sp * 30; vol = 0.05 + sp * 0.16; cut = 300 + sp * 500; lfoF = 4 + sp * 14; lfoA = 0.6 * sp; wind = spd / 150;
    } else if (mode === 'train' || mode === 'bus') {
      f = (mode === 'train' ? 28 : 45) + spd * 1.4; vol = 0.05 + spd / 300; cut = 260 + spd * 12; lfoF = spd * 0.35; lfoA = 0.12; wind = spd / 200;
    } else if (mode === 'bike' || mode === 'horse') {
      vol = 0; wind = spd / 90;
    } else if (mode === 'foot') {
      vol = 0; wind = 0;
    }
    for (const o of this.oscs) o.o.frequency.setTargetAtTime(Math.max(20, f * o.mul), t, k);
    this.eng.gain.setTargetAtTime(vol, t, k);
    this.engF.frequency.setTargetAtTime(cut, t, k);
    this.lfo.frequency.setTargetAtTime(lfoF, t, k);
    this.lfoG.gain.setTargetAtTime(lfoA, t, k);
    this.wind.g.gain.setTargetAtTime(Math.min(0.5, wind), t, 0.2);
    this.wind.fl.frequency.setTargetAtTime(300 + spd * 12, t, 0.2);
    this.squeal.g.gain.setTargetAtTime(Math.min(0.35, squeal), t, 0.05);
    this.water.g.gain.setTargetAtTime(Math.min(0.4, water), t, 0.2);
    if (mode === 'bird') {
      this.gullT -= dt;
      if (this.gullT < 0) { this.gull(); this.gullT = 4 + Math.random() * 7; }
      if (input.action && v.energy > 0 && !v.exhausted) this.flap();
    }
  }

  // ---- one-shots
  env(node, peak, a, d) {
    const t = this.ctx.currentTime;
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(peak, t + a);
    node.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  burst(type, f0, f1, dur, peak, q = 1) {
    const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    s.connect(fl).connect(g).connect(this.master);
    this.env(g, peak, 0.005, dur);
    s.start(t, Math.random()); s.stop(t + dur + 0.1);
  }
  tone(type, f0, f1, dur, peak, at = 0) {
    const c = this.ctx, t = c.currentTime + at;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  ok() { return this.ctx && this.ctx.state === 'running'; }

  trainHorn(vol = 1) {
    if (!this.ok()) return;
    // two-tone train horn
    for (const [f, at] of [[370, 0], [311, 0.55]]) { this.tone('sawtooth', f, f, 0.5, 0.22 * vol + 0.01, at); this.tone('square', f * 1.5, f * 1.5, 0.5, 0.08 * vol + 0.01, at); }
  }
  horn() {
    if (!this.ok()) return;
    // a silly three-tone honk
    [[466, 0], [370, 0.18], [311, 0.36]].forEach(([f, at]) => { this.tone('square', f, f * 0.98, 0.22, 0.18, at); this.tone('sawtooth', f * 1.26, f * 1.24, 0.22, 0.1, at); });
  }
  hePlayer() {
    if (this.heAudio || !window.Audio) return this.heAudio;
    const audio = this.heAudio = new window.Audio(new URL('../assets/audio/nijmeegse-he.wav', import.meta.url).href);
    audio.preload = 'auto'; audio.volume = 0.85;
    return audio;
  }
  speakHe() {
    if (!this.on) return;
    try {
      if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
        const voice = (window.speechSynthesis.getVoices?.() || [])
          .map(v => ({ voice: v, score: maleVoiceScore(v) }))
          .filter(v => v.score > 0)
          .sort((a, b) => b.score - a.score)[0]?.voice;
        if (voice) {
          const utterance = new window.SpeechSynthesisUtterance('Hé, jong!');
          utterance.voice = voice; utterance.lang = voice.lang || 'nl-NL';
          utterance.rate = 0.82; utterance.pitch = 0.55; utterance.volume = 0.9;
          window.speechSynthesis.cancel(); window.speechSynthesis.speak(utterance);
          return;
        }
      }
    } catch {}
    if (this.ok()) { this.tone('sawtooth', 240, 180, 0.16, 0.16); this.tone('sine', 520, 390, 0.22, 0.12, 0.08); }
  }
  he() {
    if (!this.on) return;
    const audio = this.hePlayer(), token = ++this.hePlayToken;
    if (audio) {
      try {
        audio.pause(); audio.currentTime = 0;
        const playing = audio.play();
        if (playing?.catch) playing.catch(() => { if (token === this.hePlayToken) this.speakHe(); });
        return;
      } catch {}
    }
    this.speakHe();
  }
  crash(strength = 1) {
    if (!this.ok()) return;
    this.burst('lowpass', 3000, 120, 0.7, 0.9 * strength);
    this.tone('sine', 120, 35, 0.5, 0.9 * strength);
    for (let i = 0; i < 6; i++) this.tone('square', 600 + Math.random() * 2400, 300 + Math.random() * 900, 0.15 + Math.random() * 0.35, 0.06, Math.random() * 0.35);
    this.burst('highpass', 6000, 2500, 0.9, 0.25, 0.7); // glass
  }
  explosion() {
    if (!this.ok()) return;
    this.burst('lowpass', 1800, 40, 2.2, 1.0);
    this.tone('sine', 90, 22, 1.6, 1.0);
    this.tone('sawtooth', 60, 25, 1.2, 0.3);
    for (let i = 0; i < 8; i++) this.burst('bandpass', 400 + Math.random() * 1200, 100, 0.3, 0.3, 2), 0;
  }
  splash() {
    if (!this.ok()) return;
    this.burst('lowpass', 4000, 200, 1.4, 0.9);
    this.tone('sine', 300, 60, 0.4, 0.5);
    for (let i = 0; i < 10; i++) this.tone('sine', 700 + Math.random() * 900, 1200 + Math.random() * 900, 0.06, 0.12, 0.2 + Math.random() * 0.9);
  }
  scrape() { if (this.ok()) this.burst('bandpass', 900, 300, 0.6, 0.5, 3); }
  gull() {
    if (!this.ok()) return;
    // a loud gull: rising then falling squawks
    for (let i = 0; i < 3 + (Math.random() * 3 | 0); i++) {
      const at = i * 0.24, f = 1300 + Math.random() * 300;
      this.tone('sawtooth', f * 0.8, f * 1.4, 0.09, 0.12, at);
      this.tone('sawtooth', f * 1.4, f * 0.7, 0.14, 0.12, at + 0.09);
    }
  }
  flap() {
    if (!this.ok() || this.flapT > this.ctx.currentTime) return;
    this.flapT = this.ctx.currentTime + 0.28;
    this.burst('bandpass', 700, 250, 0.16, 0.35, 1.2);
  }
  whoosh() { if (this.ok()) this.burst('bandpass', 300, 2500, 0.5, 0.4, 1.5); }
  siren(dt, dist) {
    if (!this.ok()) return;
    if (!this.sir) {
      const c = this.ctx;
      const o = c.createOscillator(); o.type = 'square'; o.start();
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1000; f.Q.value = 2;
      const g = c.createGain(); g.gain.value = 0;
      o.connect(f).connect(g).connect(this.master);
      this.sir = { o, g, t: 0 };
    }
    this.sir.t += dt;
    const t = this.ctx.currentTime;
    this.sir.o.frequency.setTargetAtTime(Math.floor(this.sir.t / 0.6) % 2 ? 950 : 700, t, 0.02);
    this.sir.g.gain.setTargetAtTime(dist < 700 ? 0.12 * (1 - dist / 700) : 0, t, 0.1);
  }
  // an original little chiptune loop, as the default soundtrack
  startTune() {
    if (!this.ok() || this.tune) return;
    const c = this.ctx, bus = c.createGain(); bus.gain.value = 0.16; bus.connect(this.master);
    const lead = [0, 4, 7, 12, 11, 7, 4, 7, 5, 9, 12, 9, 7, 4, 2, 4, 0, 4, 7, 12, 14, 12, 11, 7, 9, 7, 5, 4, 2, 4, 7, -1];
    const bass = [0, 0, 5, 5, 7, 7, 0, 0];
    const root = 262, step = 0.16;
    let n = 0, next = c.currentTime + 0.1;
    const note = (f, t, d, type, g) => {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f;
      const e = c.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + 0.01); e.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(e).connect(bus); o.start(t); o.stop(t + d + 0.02);
    };
    this.tune = { bus, timer: setInterval(() => {
      while (next < c.currentTime + 0.4) {
        const l = lead[n % lead.length];
        if (l >= 0) note(root * 2 ** (l / 12), next, step * 0.9, 'square', 0.25);
        if (n % 4 === 0) note(root / 2 * 2 ** (bass[(n / 4 | 0) % bass.length] / 12), next, step * 3.6, 'triangle', 0.5);
        if (n % 2 === 0) { const s = c.createBufferSource(); s.buffer = this.noise; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000; const e = c.createGain(); e.gain.setValueAtTime(0.12, next); e.gain.exponentialRampToValueAtTime(0.0001, next + 0.05); s.connect(hp).connect(e).connect(bus); s.start(next, Math.random()); s.stop(next + 0.06); }
        next += step; n++;
      }
    }, 100) };
  }
  stopTune() { if (this.tune) { clearInterval(this.tune.timer); this.tune.bus.disconnect(); this.tune = null; } }
  tambourine(vol = 1) {
    if (!this.ok()) return;
    const c = this.ctx, t = c.currentTime;
    for (let i = 0; i < 4; i++) {
      const at = t + i * 0.012;
      const s = c.createBufferSource(); s.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 6000 + Math.random() * 3000; f.Q.value = 8;
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.35 * vol + 0.001, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
      s.connect(f).connect(g).connect(this.master); s.start(at, Math.random()); s.stop(at + 0.2);
    }
    this.tone('sine', 200, 120, 0.08, 0.2 * vol + 0.001);
  }
  kwak() {
    if (!this.ok()) return;
    [0, 0.22].forEach(at => { this.tone('square', 330, 190, 0.18, 0.3, at); this.tone('sawtooth', 660, 380, 0.18, 0.12, at); });
  }
  scream() {
    if (!this.ok()) return;
    this.tone('sawtooth', 700, 1100, 0.15, 0.2); this.tone('sawtooth', 1100, 380, 0.45, 0.2, 0.15);
  }
  rain(level) {
    if (!this.ctx) return;
    if (!this.rainN) {
      const c = this.ctx;
      const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.start();
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
      const g = c.createGain(); g.gain.value = 0;
      s.connect(hp).connect(lp).connect(g).connect(this.master);
      this.rainN = g;
    }
    this.rainN.gain.setTargetAtTime(level * 0.18, this.ctx.currentTime, 0.8);
  }
  bell() { if (this.ok()) { for (const d of [0, 0.16]) { this.tone('sine', 2350, 2350, 0.35, 0.22, d); this.tone('sine', 3130, 3130, 0.25, 0.14, d); } } }
  ding() { if (this.ok()) { this.tone('sine', 1320, 1320, 0.25, 0.25); this.tone('sine', 1760, 1760, 0.4, 0.2, 0.12); } }
}
