// The rules of proximity voice chat, without a browser: tested in tools/voice.test.mjs.
export const VOICE_MODES = ['uit', 'druk', 'open'];       // off, push to talk, open microphone
export const FULL = 4, SILENT = 45;                       // metres: as loud as can be, and out of earshot
export const CONNECT = 60, DISCONNECT = 80;               // connect a little before you can hear each other
export const MAX_PEERS = 8;
export const MAX_SDP = 12000;

export const cleanMode = (m) => (VOICE_MODES.includes(m) ? m : 'uit');
// after a reload an open microphone comes back as push to talk, so nobody is on the air without knowing it
export const storedMode = (m) => (cleanMode(m) === 'open' ? 'druk' : cleanMode(m));

// 1 close by, 0 out of earshot, falling off quickly at first like a real voice
export function voiceVolume(d) {
  if (!(d >= 0)) return 0;
  if (d <= FULL) return 1;
  if (d >= SILENT) return 0;
  return ((SILENT - d) / (SILENT - FULL)) ** 2;
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
// -1 left, 1 right, for someone at p who looks in direction heading (0 is +z, so right is -x)
export function voicePan(p, heading, o) {
  const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
  if (d < 1) return 0;
  return Math.max(-1, Math.min(1, (-Math.cos(heading) * dx + Math.sin(heading) * dz) / d)) * 0.7;
}
// who to be connected with: the nearest ones with voice chat on, and those already connected a bit longer
export function wanted(me, players, connected) {
  return players.filter(o => o.voice && o.id !== me.id)
    .map(o => ({ id: o.id, d: distance(me, o) }))
    .filter(o => o.d < (connected.has(o.id) ? DISCONNECT : CONNECT))
    .sort((a, b) => a.d - b.d).slice(0, MAX_PEERS).map(o => o.id);
}
// of two players one calls, always the same one, so they do not call each other at the same time
export const calls = (me, other) => me < other;

const text = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;
export function validSignal(d, me) {
  return !!d && d.type === 'rtc' && d.target === me && text(d.id, 16) && d.id !== me && text(d.call, 24)
    && (d.kind === 'end' || ((d.kind === 'offer' || d.kind === 'answer') && text(d.sdp, MAX_SDP) && d.sdp.startsWith('v=0')));
}
