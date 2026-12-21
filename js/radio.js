// The car radio. All music is made on the spot with Web Audio: a sequencer of sixteen steps per bar and a few
// instruments per style. Between the songs a DJ talks: always as text, and aloud if the device has a Dutch voice.
import { STATIONS, ADS, WEATHER_LINES } from './extrasData.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };

export class Radio {
  constructor(sound, api) {
    this.sound = sound; this.api = api;                // api: news(), weather(), time()
    this.id = 'uit'; this.audible = false; this.bus = null;
    this.talkT = 14; this.saying = ''; this.sayT = 0; this.sung = 0;
  }
  get station() { return STATIONS.find(s => s.id === this.id) || null; }
  get text() { const s = this.station; return s ? `${s.icon} ${s.name}` : '📻 Radio uit'; }
  set(id) {
    this.id = STATIONS.some(s => s.id === id) ? id : 'uit';
    this.hush(); this.talkT = 5; this.bar = 0; this.step = 0; this.next = 0; this.melody = null; this.song();
  }
  cycle() { const ids = [...STATIONS.map(s => s.id), 'uit']; this.set(ids[(ids.indexOf(this.id) + 1) % ids.length]); return this.id; }
  // a new song: another key and another tune
  song() { this.shift = pick([-3, -2, 0, 0, 2, 3]); this.melody = Array.from({ length: 32 }, () => Math.random()); this.bars = 0; this.length = 24 + 8 * Math.floor(Math.random() * 3); }

  start() {
    const c = this.sound.ctx;
    if (this.bus || !c) return;
    this.bus = c.createGain(); this.bus.gain.value = 0;
    // a small loudspeaker in the dashboard
    const lo = c.createBiquadFilter(); lo.type = 'highpass'; lo.frequency.value = 130;
    const hi = c.createBiquadFilter(); hi.type = 'lowpass'; hi.frequency.value = 6500;
    this.bus.connect(lo).connect(hi).connect(this.sound.master);
  }
  note(type, n, t, d, g, slide = 1) {
    const c = this.sound.ctx, o = c.createOscillator(), e = c.createGain();
    o.type = type; o.frequency.setValueAtTime(hz(n), t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(hz(n) * slide, t + d);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + 0.012); e.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(e).connect(this.bus); o.start(t); o.stop(t + d + 0.03);
  }
  hit(t, freq, d, g, type = 'highpass') {
    const c = this.sound.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), e = c.createGain();
    s.buffer = this.sound.noise; f.type = type; f.frequency.value = freq;
    e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f).connect(e).connect(this.bus); s.start(t, Math.random()); s.stop(t + d + 0.02);
  }
  kick(t, g = 0.7) { this.note('sine', 45, t, 0.16, g, 0.45); }

  // one sixteenth note
  play(s, step, t, beat) {
    const chord = s.chords[this.bar % s.chords.length], root = s.root + this.shift, q = beat / 4, r = this.melody;
    const tune = (k, oct, mode) => { const sc = SCALE[mode], n = Math.floor(r[k % 32] * 7); return root + oct * 12 + (k % 4 === 0 ? pick3(chord, r[k % 32]) : sc[n]); };
    if (s.style === 'polka') {
      if (step % 8 === 0) { this.note('triangle', root - 12 + chord[step === 8 ? 2 : 0], t, q * 3, 0.5); this.kick(t, 0.4); }
      if (step % 8 === 4) { for (const n of chord) for (const dt of [0, 0.08]) this.note('sawtooth', root + 12 + n + dt, t, q * 1.6, 0.05); this.hit(t, 3000, 0.07, 0.12); }
      if (step % 2 === 0 && r[(step + this.bar % 2 * 16)] > 0.22) { const n = tune(step + this.bar % 2 * 16, 2, 'major'); this.note('square', n, t, q * 1.9, 0.07); this.note('sawtooth', n + 0.1, t, q * 1.9, 0.05); }
    } else if (s.style === 'techno') {
      if (step % 4 === 0) this.kick(t, 0.8);
      if (step % 4 === 2) { this.hit(t, 8000, 0.05, 0.16); }
      if (step % 8 === 4) this.hit(t, 1800, 0.12, 0.2, 'bandpass');
      if (step % 4 !== 0) this.note('sawtooth', root - 12 + chord[0], t, q * 0.8, 0.16);
      if (r[step] > 0.5 && this.bars % 8 > 1) this.note('square', root + 12 + chord[step % 3], t, q * 0.9, 0.06);
      if (step === 0 && this.bars % 8 > 3) for (const n of chord) this.note('sawtooth', root + 12 + n, t, beat * 3.6, 0.025);
    } else if (s.style === 'lofi') {
      const swing = step % 4 === 2 ? q * 0.35 : 0;
      if (step === 0 || step === 7 || step === 10) this.kick(t + swing, 0.45);
      if (step === 4 || step === 12) this.hit(t, 1500, 0.15, 0.16, 'bandpass');
      if (step % 2 === 0) this.hit(t + swing, 7000, 0.04, 0.05);
      if (step === 0 || step === 9) for (const n of chord) this.note('triangle', root + n, t, beat * 2.2, 0.09);
      if (step === 0) this.note('sine', root - 12 + chord[0], t, beat * 1.8, 0.35);
      if (step % 4 === 2 && r[step + this.bar % 2 * 16] > 0.45) this.note('sine', tune(step + this.bar % 2 * 16, 2, 'major'), t + swing, beat, 0.09);
    } else if (s.style === 'barok') {
      // a harpsichord: broken chords on top, a walking bass, a short melody with an echo
      if (step % 2 === 0) { const k = [0, 1, 2, 1, 0, 2, 1, 2][step / 2]; this.note('sawtooth', root + 12 + chord[k], t, q * 3, 0.07); this.note('square', root + 24 + chord[k], t, q * 1.5, 0.02); }
      if (step % 4 === 0) this.note('sawtooth', root - 12 + chord[[0, 1, 2, 1][step / 4]], t, beat * 0.9, 0.12);
      if (step % 4 === 0 && r[step / 4 + this.bar % 4 * 4] > 0.2) { const n = tune(step / 4 + this.bar % 4 * 4, 2, 'major'); this.note('triangle', n, t, beat * 1.2, 0.13); this.note('triangle', n, t + beat / 2, beat, 0.04); }
    } else {
      // ska: the guitar on the off-beat, a brass riff, and now and then a gull that sings along
      if (step === 0 || step === 8) this.kick(t, 0.6);
      if (step === 8) this.hit(t, 1500, 0.14, 0.25, 'bandpass');
      if (step % 4 === 2) { for (const n of chord) this.note('square', root + 12 + n, t, q * 0.8, 0.05); this.hit(t, 6000, 0.04, 0.08); }
      if (step % 4 === 0) this.note('triangle', root - 12 + chord[[0, 1, 2, 1][step / 4]], t, beat * 0.8, 0.4);
      if (this.bars % 8 > 3 && step % 2 === 0 && r[step] > 0.45) this.note('sawtooth', tune(step, 1, 'major') + 12, t, q * 1.7, 0.07);
      if (step === 12 && this.bars % 16 === 7) { this.note('sawtooth', root + 36, t, 0.3, 0.08, 0.6); this.note('sawtooth', root + 34, t + 0.35, 0.35, 0.08, 0.6); }
    }
  }
  talk() {
    const s = this.station; if (!s) return;
    const r = Math.random(), news = this.api.news();
    let line;
    if (news && r < 0.35) line = `Het nieuws van ${this.api.time()}. ${news.title}. ${news.text}`;
    else if (r < 0.5) line = `Het weer. ${WEATHER_LINES[this.api.weather()] || WEATHER_LINES.bewolkt}`;
    else if (r < 0.7) line = pick(ADS);
    else line = `${s.dj}: ${pick(s.lines)}`;
    this.saying = line; this.sayT = Math.max(6, line.length / 13);
    this.speak(line.replace(/^[^:]{2,24}: /, ''));
  }
  speak(line) {
    const S = window.speechSynthesis;
    if (!S || !this.sound.on || !window.SpeechSynthesisUtterance) return;
    try {
      const voice = S.getVoices().find(v => String(v.lang).toLowerCase().startsWith('nl'));
      if (!voice || S.speaking) return;
      const u = new window.SpeechSynthesisUtterance(line);
      u.voice = voice; u.lang = voice.lang; u.volume = 0.75; u.rate = 1.05;
      S.speak(u); this.spoken = true;
    } catch {}
  }
  hush() { this.saying = ''; this.sayT = 0; if (this.spoken) { this.spoken = false; try { window.speechSynthesis.cancel(); } catch {} } }

  // every frame; `on` when the player sits in something with a radio and is not paused
  update(dt, on) {
    const s = this.station, live = !!(on && s);
    if (!live && this.audible) this.hush();
    if (live && !this.audible) { this.next = 0; this.talkT = Math.min(this.talkT, 18); }
    this.audible = live;
    if (live) {
      if (this.sayT > 0) { if ((this.sayT -= dt) <= 0) { this.saying = ''; this.talkT = 35 + Math.random() * 30; } }
      else if ((this.talkT -= dt) <= 0) this.talk();
    }
    const c = this.sound.ctx;
    if (!c || c.state !== 'running') return;
    this.start();
    this.bus.gain.setTargetAtTime(!live ? 0 : s.gain * (this.sayT > 0 ? 0.17 : 0.55), c.currentTime, live ? 0.25 : 0.06);
    if (!live) return;
    const beat = 60 / s.bpm;
    if (!this.next || this.next < c.currentTime - 0.3) { this.next = c.currentTime + 0.06; }
    while (this.next < c.currentTime + 0.22) {
      this.play(s, this.step, this.next, beat);
      this.next += beat / 4;
      if (++this.step === 16) { this.step = 0; this.bar++; if (++this.bars >= this.length) { this.bar = 0; this.song(); } }
    }
  }
}
function pick3(chord, f) { return chord[Math.min(chord.length - 1, Math.floor(f * chord.length))]; }
