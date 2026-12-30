'use strict';
// Elevator music for the card table: a small original bossa nova, played live with Web Audio, so there is no sound file.
{
const BPM = 116, STEP = 60 / BPM / 2; // one step is an eighth note, 8 steps to a bar
const CH = { F: [41, 57, 60, 64, 67], Dm: [38, 57, 60, 64, 65], Gm: [43, 58, 62, 65, 69], C: [36, 58, 62, 64, 69], Bb: [46, 57, 62, 65, 69], Eb: [39, 55, 61, 65, 68], Am: [45, 55, 60, 64, 67], D: [38, 54, 60, 64, 69] };
const BARS = 'F Dm Gm C F Dm Gm C Bb Eb Am D Gm C F C'.split(' ');
// tune: per bar, [step, note, length]
const TUNE = [
  [[0, 72, 3], [3, 69, 1], [4, 76, 3], [7, 74, 1]], [[0, 72, 5], [6, 69, 1], [7, 72, 1]], [[0, 74, 3], [3, 70, 1], [4, 69, 2], [6, 67, 2]], [[1, 69, 1], [2, 70, 1], [3, 74, 4]],
  [[0, 72, 3], [3, 69, 1], [4, 76, 3], [7, 77, 1]], [[0, 76, 3], [3, 74, 1], [4, 72, 4]], [[0, 70, 2], [2, 74, 2], [4, 77, 3], [7, 76, 1]], [[0, 74, 6]],
  [[0, 77, 3], [3, 74, 1], [4, 69, 3], [7, 70, 1]], [[0, 73, 3], [3, 70, 1], [4, 67, 4]], [[0, 72, 3], [3, 67, 1], [4, 76, 3], [7, 72, 1]], [[0, 74, 2], [2, 72, 2], [4, 69, 4]],
  [[0, 70, 2], [2, 74, 2], [4, 77, 2], [6, 74, 2]], [[0, 76, 3], [3, 74, 1], [4, 70, 3], [7, 67, 1]], [[0, 69, 7]], [],
];
const hz = m => 440 * 2 ** ((m - 69) / 12);

function tone(c, out, type, f, t, len, vol, attack = .008) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(vol / 60, t + len); g.gain.linearRampToValueAtTime(0, t + len + .03);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + .05);
}
function setup(c) {
  const out = c.createGain(), soft = c.createBiquadFilter();
  soft.type = 'lowpass'; soft.frequency.value = 3600; out.gain.value = .5;
  out.connect(soft).connect(c.destination);
  const noise = c.createBuffer(1, c.sampleRate * .06, c.sampleRate), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  return { out, noise };
}
function step(c, k, n, t) {
  const bar = Math.floor(n / 8) % 16, s = n % 8, [low, ...chord] = CH[BARS[bar]];
  if (s === 0 || s === 4) tone(c, k.out, 'triangle', hz(s ? low + 7 : low), t, STEP * 3, .3);        // bass
  if (s === 3 || s === 7) tone(c, k.out, 'triangle', hz(s === 3 ? low + 7 : low), t, STEP, .16);
  if ((bar % 2 ? [1, 4, 6] : [0, 3, 6]).includes(s)) for (const m of chord) { tone(c, k.out, 'sine', hz(m), t, STEP * 1.7, .06); tone(c, k.out, 'triangle', hz(m), t, STEP, .02); } // electric piano
  for (const [at, m, len] of TUNE[bar]) if (at === s) { tone(c, k.out, 'sine', hz(m), t, STEP * len + .5, .17); tone(c, k.out, 'sine', hz(m) * 4, t, .18, .03, .002); } // vibraphone
  const b = c.createBufferSource(), g = c.createGain(), h = c.createBiquadFilter();                    // shaker
  b.buffer = k.noise; h.type = 'highpass'; h.frequency.value = 5000; g.gain.value = s % 2 ? .035 : .06;
  b.connect(h).connect(g).connect(k.out); b.start(t);
}

let ctx, kit, timer, n = 0, at = 0;
globalThis.Music = {
  on: false,
  start() { // call from a click: browsers keep sound off until then
    if (this.on) return;
    try { ctx ||= new (self.AudioContext || self.webkitAudioContext)(); } catch { return; }
    kit ||= setup(ctx); this.on = true; ctx.resume().catch(() => {});
    at = Math.max(at, ctx.currentTime + .1);
    timer = setInterval(() => { if (at < ctx.currentTime) at = ctx.currentTime + .05; while (at < ctx.currentTime + 1.3) { step(ctx, kit, n++, at); at += STEP; } }, 200);
  },
  stop() { this.on = false; clearInterval(timer); ctx?.suspend().catch(() => {}); },
  hush(hidden) { if (this.on) hidden ? ctx.suspend() : ctx.resume(); },
  async render(seconds) { const c = new OfflineAudioContext(1, 44100 * seconds, 44100), k = setup(c); for (let i = 0; i * STEP < seconds; i++) step(c, k, i, i * STEP); return c.startRendering(); }, // for tests
};
}
