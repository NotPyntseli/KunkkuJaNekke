'use strict';
// All the sound in the game, made live with Web Audio, so there are no sound files. The tunes are original.
// A player can also pick a music file of their own: it plays only in their browser and is never sent anywhere.
{
const hz = m => 440 * 2 ** ((m - 69) / 12);

/* ---------- instruments ---------- */
function tone(c, out, type, f, t, len, vol, attack = .008, bend = 0) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (bend) o.frequency.exponentialRampToValueAtTime(bend, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(vol / 60, t + len); g.gain.linearRampToValueAtTime(0, t + len + .03);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + .05);
}
// a steady note, for accordion, guitar and chip sounds
function hold(c, out, type, f, t, len, vol, detune = 0) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = f; o.detune.value = detune;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.setValueAtTime(vol, t + Math.max(.013, len - .03)); g.gain.linearRampToValueAtTime(0, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + .02);
}
function hiss(c, k, t, len, vol, type = 'highpass', f = 5000) {
  const b = c.createBufferSource(), g = c.createGain(), h = c.createBiquadFilter();
  b.buffer = k.noise; h.type = type; h.frequency.value = f;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(vol / 80, t + len);
  b.connect(h).connect(g).connect(k.out); b.start(t, Math.random() * .3, len + .02);
}
const kick = (c, k, t, v = .7) => tone(c, k.out, 'sine', 130, t, .2, v, .003, 42);
const snare = (c, k, t, v = .3) => { hiss(c, k, t, .16, v, 'bandpass', 2100); tone(c, k.out, 'triangle', 200, t, .1, v * .8, .003, 130); };
const noiseOf = c => { const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };

/* ---------- tunes: step(c, k, n, t) plays step number n at time t ---------- */
const at = (bar, s, f) => { for (const [i, m, len] of bar) if (i === s) f(m, len); }; // bars are lists of [step, note, length]

const LIFT = {
  chords: { F: [41, 57, 60, 64, 67], Dm: [38, 57, 60, 64, 65], Gm: [43, 58, 62, 65, 69], C: [36, 58, 62, 64, 69], Bb: [46, 57, 62, 65, 69], Eb: [39, 55, 61, 65, 68], Am: [45, 55, 60, 64, 67], D: [38, 54, 60, 64, 69] },
  bars: 'F Dm Gm C F Dm Gm C Bb Eb Am D Gm C F C'.split(' '),
  tune: [
    [[0, 72, 3], [3, 69, 1], [4, 76, 3], [7, 74, 1]], [[0, 72, 5], [6, 69, 1], [7, 72, 1]], [[0, 74, 3], [3, 70, 1], [4, 69, 2], [6, 67, 2]], [[1, 69, 1], [2, 70, 1], [3, 74, 4]],
    [[0, 72, 3], [3, 69, 1], [4, 76, 3], [7, 77, 1]], [[0, 76, 3], [3, 74, 1], [4, 72, 4]], [[0, 70, 2], [2, 74, 2], [4, 77, 3], [7, 76, 1]], [[0, 74, 6]],
    [[0, 77, 3], [3, 74, 1], [4, 69, 3], [7, 70, 1]], [[0, 73, 3], [3, 70, 1], [4, 67, 4]], [[0, 72, 3], [3, 67, 1], [4, 76, 3], [7, 72, 1]], [[0, 74, 2], [2, 72, 2], [4, 69, 4]],
    [[0, 70, 2], [2, 74, 2], [4, 77, 2], [6, 74, 2]], [[0, 76, 3], [3, 74, 1], [4, 70, 3], [7, 67, 1]], [[0, 69, 7]], [],
  ],
};
// rock: eighth notes in E. null = let it ring, 0 = silence
const RIFF = [[40, 0, 40, 43, 0, 45, 46, 45], [40, 0, 40, 50, 0, 47, 45, 43], [40, 0, 40, 43, 0, 45, 46, 45], [47, null, 45, null, 43, null, 42, null]];
const CHORUS = [[48, null, null, 48, null, null, 48, null], [50, null, null, 50, null, null, 50, null], [40, null, null, 40, null, null, 43, null], [45, null, null, 47, null, null, null, null]];
const ROCK = [...RIFF, ...RIFF, ...CHORUS, ...CHORUS];
const SOLO = [[[0, 76, 3], [3, 79, 1], [4, 76, 4]], [[0, 74, 3], [3, 76, 1], [4, 78, 4]], [[0, 79, 2], [2, 76, 2], [4, 74, 2], [6, 71, 2]], [[0, 73, 3], [3, 75, 5]], [[0, 76, 1], [1, 79, 1], [2, 83, 4], [6, 79, 2]], [[0, 81, 3], [3, 78, 1], [4, 74, 4]], [[0, 76, 2], [2, 79, 2], [4, 81, 2], [6, 83, 2]], [[0, 81, 3], [3, 83, 5]]];
// arcade: sixteenth notes
const CHIP = { roots: [45, 41, 48, 43, 45, 41, 43, 40], minor: [1, 0, 0, 0, 1, 0, 0, 0], tune: [
  [[0, 76, 3], [3, 72, 3], [6, 69, 2], [8, 72, 4], [12, 76, 4]], [[0, 77, 3], [3, 76, 3], [6, 72, 2], [8, 69, 6]], [[0, 79, 3], [3, 76, 3], [6, 72, 2], [8, 76, 4], [12, 79, 4]], [[0, 74, 3], [3, 71, 3], [6, 74, 2], [8, 79, 6]],
  [[0, 81, 3], [3, 76, 3], [6, 72, 2], [8, 81, 4], [12, 84, 4]], [[0, 81, 3], [3, 77, 3], [6, 72, 2], [8, 77, 6]], [[0, 79, 2], [2, 77, 2], [4, 74, 2], [6, 71, 2], [8, 74, 4], [12, 77, 4]], [[0, 76, 4], [4, 80, 4], [8, 83, 6]]] };
// Memes: notes, bass and drums sent in by NotPyntseli, sixteenth notes. drums: 36 = kick, 38 = snare
const BOUNCE = { roots: [43, 43, 50, 50, 48, 48, 43, 43], minor: [0, 0, 0, 0, 0, 0, 0, 0], tune: [
  [[0, 74, 3], [3, 74, 3], [6, 76, 2], [8, 79, 4], [12, 76, 2], [14, 74, 2]], [[0, 71, 3], [3, 71, 3], [6, 74, 2], [8, 76, 4], [12, 74, 2], [14, 71, 2]],
  [[0, 76, 3], [3, 76, 3], [6, 79, 2], [8, 83, 4], [12, 81, 2], [14, 79, 2]], [[0, 76, 3], [3, 74, 3], [6, 71, 2], [8, 74, 4], [12, 71, 4]],
  [[0, 74, 3], [3, 76, 3], [6, 79, 2], [8, 81, 4], [12, 79, 2], [14, 76, 2]], [[0, 83, 3], [3, 81, 3], [6, 79, 2], [8, 76, 4], [12, 74, 4]],
  [[0, 71, 3], [3, 74, 3], [6, 76, 2], [8, 79, 4], [12, 76, 2], [14, 74, 2]], [[0, 71, 4], [4, 74, 4], [8, 67, 4], [12, 71, 4]]],
  bass: [[43, 50, 43, 50], [43, 50, 43, 50], [50, 57, 50, 57], [50, 57, 50, 57], [48, 55, 48, 55], [48, 55, 48, 55], [43, 50, 43, 50], [43, 50, 43, 43]].map(b => b.map((m, i) => [i * 4, m, 4])),
  drums: [38, 38, 38, 38, 38, 38, 38, 36].map(last => [[0, 36, 2], [4, 38, 2], [8, 36, 2], [12, last, 2]]) };
// humppa: a Finnish dance, four eighth notes to a bar
const HUM = { Dm: [38, 62, 65, 69], Gm: [43, 62, 67, 70], A: [45, 61, 64, 67], F: [41, 60, 65, 69], C: [36, 60, 64, 67], Bb: [46, 62, 65, 70] };
const HUMPPA = { bars: 'Dm Dm A A A A Dm Dm F C Bb F Gm Dm A Dm'.split(' '), tune: [
  [[0, 74, 1], [1, 77, 1], [2, 81, 2]], [[0, 80, 1], [1, 81, 1], [2, 77, 2]], [[0, 76, 1], [1, 79, 1], [2, 82, 2]], [[0, 81, 1], [1, 79, 1], [2, 76, 2]], [[0, 73, 1], [1, 76, 1], [2, 79, 2]], [[0, 78, 1], [1, 79, 1], [2, 76, 2]], [[0, 77, 1], [1, 76, 1], [2, 74, 1], [3, 69, 1]], [[0, 74, 3]],
  [[0, 81, 2], [2, 84, 1], [3, 81, 1]], [[0, 79, 2], [2, 76, 1], [3, 79, 1]], [[0, 77, 1], [1, 79, 1], [2, 82, 1], [3, 79, 1]], [[0, 81, 3]], [[0, 82, 1], [1, 81, 1], [2, 79, 1], [3, 77, 1]], [[0, 81, 1], [1, 77, 1], [2, 74, 2]], [[0, 76, 1], [1, 79, 1], [2, 76, 1], [3, 73, 1]], [[0, 74, 3]]] };

const SONGS = {
  elevator: { name: 'Elevator bossa', bpm: 116, div: 2, tone: 3600, vol: .5, step(c, k, n, t, S) {
    const bar = Math.floor(n / 8) % 16, s = n % 8, [low, ...chord] = LIFT.chords[LIFT.bars[bar]];
    if (s === 0 || s === 4) tone(c, k.out, 'triangle', hz(s ? low + 7 : low), t, S * 3, .3);
    if (s === 3 || s === 7) tone(c, k.out, 'triangle', hz(s === 3 ? low + 7 : low), t, S, .16);
    if ((bar % 2 ? [1, 4, 6] : [0, 3, 6]).includes(s)) for (const m of chord) { tone(c, k.out, 'sine', hz(m), t, S * 1.7, .06); tone(c, k.out, 'triangle', hz(m), t, S, .02); }
    at(LIFT.tune[bar], s, (m, len) => { tone(c, k.out, 'sine', hz(m), t, S * len + .5, .17); tone(c, k.out, 'sine', hz(m) * 4, t, .18, .03, .002); });
    hiss(c, k, t, .05, s % 2 ? .035 : .06);
  } },
  rock: { name: 'Rock riff', bpm: 134, div: 2, tone: 7000, vol: .3, step(c, k, n, t, S) {
    const bar = Math.floor(n / 8) % 16, s = n % 8, row = ROCK[bar], m = row[s], chorus = bar >= 8;
    if (!k.amp) { // a guitar amplifier: overdrive, then a speaker that takes the fizz off
      const shape = c.createWaveShaper(), box = c.createBiquadFilter(), curve = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) curve[i] = Math.tanh((i / 512 - 1) * 9);
      shape.curve = curve; shape.oversample = '2x'; box.type = 'lowpass'; box.frequency.value = 2900;
      k.amp = c.createGain(); k.amp.gain.value = .5; const after = c.createGain(); after.gain.value = .34; k.amp.connect(shape).connect(box).connect(after).connect(k.out);
    }
    if (m) {
      let len = 1; while (s + len < 8 && row[s + len] === null) len++;
      const time = S * len * (len > 1 ? .97 : .82);
      for (const [up, v] of [[0, .3], [7, .24], [12, .16]]) hold(c, k.amp, 'sawtooth', hz(m + up), t, time, v, up ? 5 : -4);
      hold(c, k.out, 'triangle', hz(m - (m > 45 ? 12 : 0)), t, time, .34);
    }
    if (chorus) at(SOLO[bar - 8], s, (note, len) => { hold(c, k.out, 'sawtooth', hz(note), t, S * len * .95, .075); hold(c, k.out, 'square', hz(note), t, S * len * .95, .035, 8); });
    if (s === 0 || s === 4 || s === (bar % 2 ? 3 : 5)) kick(c, k, t);
    if (s === 2 || s === 6 || (bar % 8 === 7 && s > 3)) snare(c, k, t, .42);
    if (s === 0 && bar % 4 === 0) hiss(c, k, t, .8, .2, 'highpass', 4000); else hiss(c, k, t, s % 2 ? .04 : .07, .13, 'highpass', 7000);
  } },
  humppa: { name: 'Humppa', bpm: 128, div: 2, tone: 4200, vol: .42, step(c, k, n, t, S) {
    const bar = Math.floor(n / 4) % 16, s = n % 4, [low, ...chord] = HUM[HUMPPA.bars[bar]];
    if (s % 2 === 0) { tone(c, k.out, 'triangle', hz(s ? low + (low > 42 ? -5 : 7) : low), t, S * .9, .5); kick(c, k, t, .25); }
    else { for (const m of chord) hold(c, k.out, 'sawtooth', hz(m), t, S * .45, .035); hiss(c, k, t, .06, .12, 'bandpass', 3000); }
    at(HUMPPA.tune[bar], s, (m, len) => { for (const d of [-9, 9]) hold(c, k.out, 'sawtooth', hz(m), t, S * len * .9, .075, d); hold(c, k.out, 'square', hz(m - 12), t, S * len * .9, .03); });
  } },
  arcade: { name: 'Retro arcade', bpm: 138, div: 4, tone: 6000, vol: .3, step(c, k, n, t, S) {
    const bar = Math.floor(n / 16) % 8, s = n % 16, root = CHIP.roots[bar], third = CHIP.minor[bar] ? 3 : 4;
    if (s % 2 === 0) hold(c, k.out, 'triangle', hz(root - (s % 4 ? 0 : 12)), t, S * 1.6, .42);
    hold(c, k.out, 'square', hz(root + 12 + [0, third, 7, 12][s % 4]), t, S * .8, .05);
    at(CHIP.tune[bar], s, (m, len) => hold(c, k.out, 'square', hz(m), t, S * len * .88, .15));
    if (s % 8 === 0) kick(c, k, t, .5); if (s % 8 === 4) hiss(c, k, t, .1, .22, 'highpass', 1800); else if (s % 2 === 0) hiss(c, k, t, .03, .09, 'highpass', 8000);
  } },
  bounce: { name: 'Memes', bpm: 132, div: 4, tone: 6000, vol: .3, step(c, k, n, t, S) {
    const bar = Math.floor(n / 16) % 8, s = n % 16, root = BOUNCE.roots[bar], third = BOUNCE.minor[bar] ? 3 : 4;
    at(BOUNCE.bass[bar], s, (m, len) => hold(c, k.out, 'triangle', hz(m), t, S * len * .8, .42));
    hold(c, k.out, 'square', hz(root + 12 + [0, third, 7, 12][s % 4]), t, S * .7, .03);
    at(BOUNCE.tune[bar], s, (m, len) => hold(c, k.out, 'square', hz(m), t, S * len * .88, .15));
    at(BOUNCE.drums[bar], s, m => m === 36 ? kick(c, k, t, .5) : snare(c, k, t, .28));
    if (s % 4 === 2) hiss(c, k, t, .03, .08, 'highpass', 8000);
  } },
};

// Rainwave (rainwave.cc), a listener-run radio for video game music. The browser plays Rainwave's own public stream.
// Claude pages may not play sound from other sites, so there it is left out.
const RAINWAVE = { stream: 'https://relay.rainwave.cc/', api: 'https://rainwave.cc/api4/', ...self.KUNKKU_RADIO };
const STATIONS = { game: ['Game music', 1], ocremix: ['OC ReMix', 2], covers: ['Covers', 3], chiptune: ['Chiptunes', 4], all: ['Everything', 5], chill: ['Chill', 6] };
if (!self.claude?.use) SONGS.radio = { name: 'Rainwave radio', stream: true };

/* ---------- cartoon voices ---------- */
// A buzzing voice through two mouth shapes. Each syllable: [start, length, pitch from, pitch to, vowel from, vowel to, loudness]
const VOWEL = { a: [800, 1250], o: [480, 850], u: [320, 750], e: [520, 1800], i: [300, 2200], m: [250, 420] };
const PITCH = [135, 235, 100, 265]; // one voice for each character
const VOICES = {
  hah: ['Hah!', [[0, .2, 1.25, .9, 'a', 'a', 1]]], hey: ['Hey!', [[0, .3, 1.1, 1.35, 'e', 'i', 1]]], hop: ['Hop!', [[0, .13, 1, 1.3, 'o', 'o', 1]]],
  haha: ['Ha ha ha!', [0, 1, 2, 3].map(i => [i * .15, .1, 1.4 - i * .1, 1.2 - i * .1, 'a', 'a', 1 - i * .12])], hehe: ['He he!', [[0, .1, 1.3, 1.2, 'e', 'e', .9], [.15, .12, 1.2, 1, 'e', 'e', .8]]],
  woohoo: ['Woo-hoo!', [[0, .22, 1, 1.5, 'u', 'u', .9], [.27, .4, 1.9, 1.5, 'u', 'u', 1]]], oho: ['Oho!', [[0, .13, 1, 1, 'o', 'o', .8], [.18, .3, 1.5, 1.1, 'o', 'o', 1]]],
  hmm: ['Hmm…', [[0, .5, .95, 1.1, 'm', 'm', 1.4]]], ooh: ['Ooh…', [[0, .55, 1.3, .8, 'o', 'u', .9]]], oioi: ['Oi oi…', [[0, .26, 1.15, .9, 'o', 'i', .9], [.34, .36, 1.05, .75, 'o', 'i', .9]]], argh: ['Argh!', [[0, .45, 1, .7, 'a', 'o', 1.1]]],
};
const MOODS = { play: ['hah', 'hey', 'hop', 'haha', 'hehe', 'oho'], big: ['woohoo', 'haha', 'hey', 'oho'], pass: ['hmm', 'ooh', 'oioi', 'argh'] };
function speak(c, out, sounds, base, t0) {
  for (const [at, len, p0, p1, v0, v1, loud] of sounds) {
    const t = t0 + at, o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(base * p0, t); o.frequency.exponentialRampToValueAtTime(base * p1, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + .02); g.gain.setValueAtTime(loud, t + len * .6); g.gain.linearRampToValueAtTime(0, t + len + .05); g.connect(out);
    [1, .6].forEach((v, i) => { const f = c.createBiquadFilter(), a = c.createGain(); f.type = 'bandpass'; f.Q.value = 5 + i * 3; f.frequency.setValueAtTime(VOWEL[v0][i], t); f.frequency.linearRampToValueAtTime(VOWEL[v1][i], t + len); a.gain.value = v; o.connect(f).connect(a).connect(g); });
    o.start(t); o.stop(t + len + .08);
  }
}

/* ---------- player ---------- */
function band(c, song, dest = c.destination) {
  const out = c.createGain(), soft = c.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = song.tone; out.gain.value = song.vol;
  out.connect(soft).connect(dest); return { out, noise: noiseOf(c), end: () => { out.gain.setTargetAtTime(0, c.currentTime, .04); setTimeout(() => soft.disconnect(), 300); } };
}
let radio = null, station = 'game', ctx, kit, timer, now = '', noise, master, level = 1, effects = 1, voices = 1, clips = [], clip = null;
const Music = globalThis.Music = {
  songs: SONGS, get playing() { return now; },
  unlock() { // call from a click: browsers keep sound off until then
    try { ctx ||= new (self.AudioContext || self.webkitAudioContext)(); } catch { return false; }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return true;
  },
  play(id) {
    if (now === id || !SONGS[id] || !this.unlock()) return;
    this.stop(); now = id;
    if (!master) { master = ctx.createGain(); master.gain.value = level; master.connect(ctx.destination); }
    const song = SONGS[id]; if (song.file) { this.loop(song); return; } if (song.stream) { this.tuneIn(); return; }
    const S = 60 / song.bpm / song.div, k = kit = band(ctx, song, master); let n = 0, next = ctx.currentTime + .12;
    const fill = () => { if (next < ctx.currentTime) next = ctx.currentTime + .05; while (next < ctx.currentTime + 1.3) { song.step(ctx, k, n++, next, S); next += S; } };
    fill(); timer = setInterval(fill, 200);
  },
  async own(file, name) { // put the player's own file on the list; throws if it is not music this browser can play
    this.unlock(); const song = { name, file, sound: await ctx.decodeAudioData(await file.arrayBuffer()) };
    if (now === 'own') this.stop(); SONGS.own = song;
  },
  remember(file, name) { SONGS.own = { name, file }; }, // one that was checked on an earlier visit
  forget() { if (now === 'own') this.stop(); delete SONGS.own; },
  stations: STATIONS, get station() { return station; }, onradio: null, // onradio(state): 'loading', 'playing' or 'error'
  setStation(id) { if (!STATIONS[id] || id === station) return; station = id; if (now === 'radio') { this.stop(); this.play('radio'); } },
  tuneIn(tries = 0) {
    const a = radio = new Audio(RAINWAVE.stream + station + '.mp3'), mine = () => radio === a; let again;
    a.volume = level;
    const failed = () => { if (!mine() || again) return; this.onradio?.('error'); if (tries < 5) again = setTimeout(() => { if (mine()) { kit.end(); this.tuneIn(tries + 1); } }, 5000); };
    a.addEventListener('playing', () => { if (mine()) { tries = 0; this.onradio?.('playing'); } });
    a.addEventListener('error', failed); a.addEventListener('ended', failed);
    kit = { end: () => { clearTimeout(again); radio = null; a.pause(); a.removeAttribute('src'); a.load(); } }; // drops the connection to Rainwave
    this.onradio?.('loading'); a.play().catch(e => { if (e.name !== 'AbortError') failed(); });
  },
  async radioSong() { // what is on right now, and for how many more seconds
    const j = await (await fetch(RAINWAVE.api + 'info?sid=' + STATIONS[station][1])).json(), c = j.sched_current, s = c.songs[0];
    return { title: String(s.title), from: String(s.albums?.[0]?.name ?? ''), by: (s.artists || []).map(a => a.name).join(', '), left: c.end - (j.api_info?.time ?? Date.now() / 1000) };
  },
  async loop(song) {
    try { song.sound ||= await ctx.decodeAudioData(await song.file.arrayBuffer()); } catch { if (now === 'own') now = ''; return; }
    if (now !== 'own' || SONGS.own !== song || kit) return; // they chose something else meanwhile
    if (!song.vol) { const d = song.sound.getChannelData(0); let sum = 0, n = 0; for (let i = 0; i < d.length; i += 50, n++) sum += d[i] ** 2; song.vol = Math.min(1, .06 / (Math.sqrt(sum / n) || 1)); } // about as loud as the other tunes
    const b = ctx.createBufferSource(), g = ctx.createGain(); b.buffer = song.sound; b.loop = true; g.gain.value = song.vol; b.connect(g).connect(master); b.start();
    kit = { end: () => { g.gain.setTargetAtTime(0, ctx.currentTime, .04); b.stop(ctx.currentTime + .3); } };
  },
  get volume() { return radio ? radio.volume : master ? master.gain.value : level; },
  setVolume(percent) { level = (percent / 100) ** 2; if (radio) radio.volume = level; if (master) { master.gain.cancelScheduledValues(0); master.gain.setTargetAtTime(level, ctx.currentTime, .03); } }, // squared, because that is how loudness is heard
  setEffects(percent) { effects = (percent / 100) ** 2; }, get effects() { return effects; },
  stop() { now = ''; clearInterval(timer); kit?.end(); kit = null; },
  hush(hidden) { if (ctx) (hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); },
  swish(count = 1, c = ctx, t0 = c?.currentTime) { // cards sliding across the table, one swish for each
    if (!c || (c === ctx && c.state !== 'running')) return;
    if (c === ctx) noise ||= noiseOf(c);
    if (!effects) return;
    const out = c.createGain(); out.gain.value = effects; out.connect(c.destination);
    for (let i = 0; i < Math.min(count, 4); i++) {
      const t = t0 + .01 + i * .075, b = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      b.buffer = c === ctx ? noise : noiseOf(c); f.type = 'bandpass'; f.Q.value = 1.1;
      f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(5200, t + .11); f.frequency.exponentialRampToValueAtTime(1500, t + .24);
      g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.55, t + .1); g.gain.exponentialRampToValueAtTime(.001, t + .25);
      b.connect(f).connect(g).connect(out); b.start(t, Math.random() * .6, .28);
      tone(c, out, 'sine', 170, t + .2, .06, .16, .003, 80); // it lands
    }
  },
  setVoices(percent) { voices = (percent / 100) ** 2; }, get voices() { return voices; },
  set clips(files) { clips = files.map(file => ({ file })); }, get clips() { return clips.length; }, // the player's own sound files
  voice(seat, mood, pan = 0) { // a random sound from one character; returns what they say
    if (!ctx || ctx.state !== 'running' || !voices) return '';
    const out = ctx.createGain(), side = ctx.createStereoPanner(); out.gain.value = voices; side.pan.value = pan; out.connect(side).connect(ctx.destination);
    if (clips.length) { this.clip(clips[Math.floor(Math.random() * clips.length)], out); return '♪'; }
    const [says, sounds] = VOICES[MOODS[mood][Math.floor(Math.random() * MOODS[mood].length)]];
    out.gain.value *= .55; speak(ctx, out, sounds, PITCH[seat] * (.94 + Math.random() * .12), ctx.currentTime + .02); return says;
  },
  async clip(it, out) {
    try { it.sound ||= await ctx.decodeAudioData(await it.file.arrayBuffer()); } catch { clips = clips.filter(x => x !== it); return; }
    try { clip?.stop(); } catch {}
    clip = ctx.createBufferSource(); clip.buffer = it.sound; clip.connect(out); out.gain.value *= .6; clip.start(0, 0, 5); // five seconds at most
  },
  said: Object.keys(VOICES),
  async render(id, seconds) { // for tests
    const c = new OfflineAudioContext(1, 44100 * seconds, 44100);
    if (id === 'swish') this.swish(2, c, 0);
    else if (VOICES[id]) speak(c, c.destination, VOICES[id][1], PITCH[0], 0);
    else { const song = SONGS[id], S = 60 / song.bpm / song.div, k = band(c, song); for (let i = 0; i * S < seconds; i++) song.step(c, k, i, i * S, S); }
    return c.startRendering();
  },
};
}
