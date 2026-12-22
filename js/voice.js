// Proximity voice chat: the closer another player is, the louder you hear them. The sound goes straight from
// browser to browser (WebRTC); the game server and the other links only pass on the introduction. Nothing is recorded
// or kept. Off until you switch it on, and only then does the browser ask for the microphone. Without a microphone you
// can still listen. The rules are in voiceData.js.
import { MAX_PEERS, calls, cleanMode, distance, storedMode, validSignal, voicePan, voiceVolume, wanted } from './voiceData.js';

const KEY = 'nijmegen3d.voice';
const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const MIC = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } };

export class Voice {
  // api: id(), me() -> {x,y,z,heading}, players(), send(message), context() -> AudioContext, audible(), toast(), onChange()
  constructor(api) {
    this.api = api; this.peers = new Map(); this.muted = new Set(); this.tried = new Map();
    this.mic = null; this.micError = ''; this.talking = false; this.t = 0; this.turn = 0;
    let saved = null; try { saved = localStorage.getItem(KEY); } catch {}
    this.mode = 'uit'; this.saved = storedMode(saved);
  }
  get supported() { return typeof RTCPeerConnection === 'function'; }
  get on() { return this.mode !== 'uit'; }
  // after the start of the game, which is a click, so sound is allowed
  start() { if (!this.on && this.saved !== 'uit') this.setMode(this.saved); }
  async setMode(mode) {
    mode = cleanMode(mode);
    if (mode !== 'uit' && !this.supported) { this.api.toast('Deze browser kan geen voicechat aan.'); return; }
    this.mode = mode; this.talking = false;
    try { localStorage.setItem(KEY, mode); } catch {}
    const turn = ++this.turn;
    if (mode === 'uit') {
      for (const id of [...this.peers.keys()]) this.close(id, true);
      this.stopMic(); this.micError = '';
    } else {
      this.api.context();
      if (!this.mic) await this.openMic(turn);
    }
    this.syncMic(); this.api.onChange();
  }
  async openMic(turn) {
    let stream = null; this.micError = '';
    try { stream = await navigator.mediaDevices.getUserMedia(MIC); }
    catch (e) { this.micError = e?.name === 'NotAllowedError' ? 'geen toegang tot je microfoon' : 'geen microfoon gevonden'; }
    if (turn !== this.turn && (this.mode === 'uit' || this.mic)) { stream?.getTracks().forEach(t => t.stop()); return; }   // changed your mind meanwhile
    if (!stream) { this.api.toast(`🎙️ Voicechat: ${this.micError}. Je kunt wel meeluisteren.`); return; }
    this.mic = stream.getAudioTracks()[0];
    this.mic.enabled = false;
    this.mic.onended = () => { this.mic = null; this.micError = 'je microfoon is losgekoppeld'; this.api.onChange(); };
    for (const p of this.peers.values()) p.sender?.replaceTrack(this.mic).catch(() => {});
  }
  stopMic() { if (this.mic) { this.mic.onended = null; this.mic.stop(); this.mic = null; } }
  setTalking(on) { if (this.talking !== !!on) { this.talking = !!on; this.syncMic(); } }
  // on the air: never while the game is in the background
  get live() { return !!this.mic && !document.hidden && (this.mode === 'open' || (this.mode === 'druk' && this.talking)); }
  syncMic() { if (this.mic && this.mic.enabled !== this.live) { this.mic.enabled = this.live; } }
  toggleMute(id) { if (this.muted.has(id)) this.muted.delete(id); else this.muted.add(id); this.api.onChange(); }

  // ---------------------------------------------------------- connections
  make(id, call) {
    this.close(id);
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const p = { pc, call, t: performance.now(), sender: null, gain: null, level: 0 };
    this.peers.set(id, p);
    pc.ontrack = (e) => this.play(p, e.track);
    pc.onconnectionstatechange = () => {
      if (this.peers.get(id) !== p) return;
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.close(id);
      this.api.onChange();
    };
    return p;
  }
  attach(p, transceiver) {
    transceiver.direction = 'sendrecv'; p.sender = transceiver.sender;
    return this.mic ? p.sender.replaceTrack(this.mic) : null;
  }
  // wait until the addresses are in, so one message each way is enough
  async describe(p, id, kind) {
    const pc = p.pc;
    await pc.setLocalDescription();
    if (pc.iceGatheringState !== 'complete') await new Promise((done) => {
      const timer = setTimeout(done, 1500);
      pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(timer); done(); } });
    });
    if (this.peers.get(id) === p) this.api.send({ type: 'rtc', id: this.api.id(), target: id, call: p.call, kind, sdp: pc.localDescription.sdp });
  }
  async call(id) {
    this.tried.set(id, performance.now());
    const p = this.make(id, Math.random().toString(36).slice(2, 12));
    try { await this.attach(p, p.pc.addTransceiver('audio')); await this.describe(p, id, 'offer'); }
    catch { if (this.peers.get(id) === p) this.close(id); }
  }
  // the same message can come in over several links: only the first counts
  async receive(d) {
    if (!this.on || !validSignal(d, this.api.id())) return;
    const p = this.peers.get(d.id);
    if (d.kind === 'end') { if (p?.call === d.call) this.close(d.id); return; }
    if (d.kind === 'answer') {
      if (p?.call !== d.call || p.pc.signalingState !== 'have-local-offer' || p.answered) return;
      p.answered = true;
      try { await p.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp }); } catch { if (this.peers.get(d.id) === p) this.close(d.id); }
      return;
    }
    if (p?.call === d.call || !calls(d.id, this.api.id())) return;
    // only from players you can see here, close enough to talk to
    if (!wanted(this.self(), this.api.players(), new Set([d.id, ...this.peers.keys()])).includes(d.id)) return;
    const q = this.make(d.id, d.call);
    try {
      await q.pc.setRemoteDescription({ type: 'offer', sdp: d.sdp });
      await this.attach(q, q.pc.getTransceivers()[0]);
      await this.describe(q, d.id, 'answer');
    } catch { if (this.peers.get(d.id) === q) this.close(d.id); }
  }
  close(id, tell = false) {
    const p = this.peers.get(id);
    if (!p) return;
    this.peers.delete(id);
    if (tell) this.api.send({ type: 'rtc', id: this.api.id(), target: id, call: p.call, kind: 'end' });
    p.pc.ontrack = p.pc.onconnectionstatechange = null; p.pc.close();
    try { p.source?.disconnect(); p.gain?.disconnect(); p.pan?.disconnect(); } catch {}
    if (p.audio) p.audio.srcObject = null;
  }

  // ---------------------------------------------------------- sound
  play(p, track) {
    const ctx = this.api.context();
    if (!ctx) return;
    const stream = new MediaStream([track]);
    // Chrome only lets the sound through when a media element plays it too; that one is silent
    p.audio = new Audio(); p.audio.muted = true; p.audio.srcObject = stream; p.audio.play().catch(() => {});
    p.source = ctx.createMediaStreamSource(stream);
    p.gain = ctx.createGain(); p.gain.gain.value = 0;
    p.meter = ctx.createAnalyser(); p.meter.fftSize = 512; p.samples = new Float32Array(p.meter.fftSize);
    p.source.connect(p.meter); p.source.connect(p.gain);
    if (ctx.createStereoPanner) { p.pan = ctx.createStereoPanner(); p.gain.connect(p.pan).connect(ctx.destination); }
    else p.gain.connect(ctx.destination);
  }
  self() { return { ...this.api.me(), id: this.api.id() }; }
  update(dt) {
    if (!this.on) return;
    this.syncMic();
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.1;
    const me = this.self(), list = this.api.players(), byId = new Map(list.map(o => [o.id, o])), now = performance.now();
    const want = new Set(wanted(me, list, this.peers));
    for (const [id, p] of [...this.peers]) {
      if (!want.has(id)) { this.close(id, true); continue; }
      const state = p.pc.connectionState;
      if (state !== 'connected' && now - p.t > (state === 'disconnected' ? 20000 : 25000)) { this.close(id, true); continue; }
      if (state === 'connected') p.t = now;
      if (!p.gain) continue;
      const o = byId.get(id), v = this.muted.has(id) || !this.api.audible() ? 0 : voiceVolume(distance(me, o));
      const at = p.gain.context.currentTime;
      p.gain.gain.setTargetAtTime(v, at, 0.08);
      p.pan?.pan.setTargetAtTime(voicePan(me, me.heading, o), at, 0.08);
      p.meter.getFloatTimeDomainData(p.samples);
      let sum = 0; for (const s of p.samples) sum += s * s;
      p.level = Math.max(Math.sqrt(sum / p.samples.length), p.level * 0.7);
      p.volume = v;
    }
    for (const id of want) if (!this.peers.has(id) && this.peers.size < MAX_PEERS && calls(me.id, id) && now - (this.tried.get(id) ?? -1e9) > 6000) this.call(id);
  }
  // who is talking within earshot
  speakers() { return [...this.peers].filter(([, p]) => p.volume > 0.01 && p.level > 0.012).map(([id]) => id); }
  connected(id) { return this.peers.get(id)?.pc.connectionState === 'connected'; }
  status() {
    if (!this.on) return 'Uit. Zet voicechat aan om spelers in je buurt te horen; je browser vraagt dan om je microfoon.';
    const n = [...this.peers.keys()].filter(id => this.connected(id)).length;
    const who = n ? `Verbonden met ${n} speler${n > 1 ? 's' : ''} in de buurt.` : 'Nog niemand met voicechat in de buurt (binnen 60 meter).';
    return `${who} ${this.mic ? (this.mode === 'open' ? 'Je microfoon staat open.' : 'Houd P of 🎙️ ingedrukt om te praten.') : `Je luistert alleen mee${this.micError ? `: ${this.micError}` : ''}.`}`;
  }
}
