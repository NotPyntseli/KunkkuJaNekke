// Table, lobby and connection for Kunkku. The rules are in rules.js.
// One player's page (the host) runs the game. Every page publishes a small "presence" object:
//   everyone: {name, cid, key, want: table id, move: {t, seq, cards | pass}}
//   the host also: {host: public key, table: {what everyone may see, plus each hand encrypted for its owner}}
'use strict';
{
const K = Kunkku, $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join('');
const clean = s => String(s ?? '').replace(/[\p{C}]/gu, '').trim().slice(0, 14);
const store = (kind, key, val) => { try { const s = self[kind]; if (val === undefined) return JSON.parse(s.getItem(key)); if (val === null) s.removeItem(key); else s.setItem(key, JSON.stringify(val)); } catch { return null; } };
const TAB = 'kunkku-tab', SAVE = { solo: 'kunkku-solo', online: 'kunkku-table' };

const tab = store('sessionStorage', TAB) || { cid: rid(), want: null, host: false, mode: 'online' };
// tab.mode: 'online' (friends join your table) or 'solo' (only bots, nothing is sent anywhere)
if (!SAVE[tab.mode]) tab.mode = 'online';
const saveTab = () => store('sessionStorage', TAB, tab);
saveTab();
let room = null, peers = [], G = null, view = null, picked = [], note = '', bots = 3, timer = 0, sentSeq = -1;
const modeOf = t => t.solo ? 'solo' : 'online';
// G (host only): {id, solo, phase: 'wait'|'play'|'over', seq, round, seats: [{id, by, name, key, bot, auto, online, role, wins}], g, prev}
// view: what this player's screen shows, on the host and on everyone else's page alike

/* ---------- hidden hands ---------- */
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const EC = { name: 'ECDH', namedCurve: 'P-256' };
let pair, myKey = null; const shared = new Map();
const keysReady = (async () => { pair = await crypto.subtle.generateKey(EC, false, ['deriveKey']); myKey = b64(await crypto.subtle.exportKey('raw', pair.publicKey)); })().catch(() => {});
function secret(pub) {
  if (!shared.has(pub)) shared.set(pub, (async () => crypto.subtle.deriveKey({ name: 'ECDH', public: await crypto.subtle.importKey('raw', un64(pub), EC, false, []) }, pair.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']))());
  return shared.get(pub);
}
async function lock(pub, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return b64(iv) + '.' + b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await secret(pub), new TextEncoder().encode(JSON.stringify(data))));
}
async function unlock(pub, text) {
  const [iv, d] = String(text).split('.');
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(iv) }, await secret(pub), un64(d))));
}

/* ---------- host ---------- */
const openTable = () => ({ id: room?.direct && tab.mode === 'online' ? Direct.newCode() : rid(), solo: tab.mode !== 'online', phase: 'wait', seq: 0, round: 0, prev: null, g: null, seats: [{ id: tab.cid, by: null, name: myName(), online: true, wins: 0 }] });
const BOTS = ['Aino', 'Veikko', 'Tauno', 'Helmi'];
function addBot() { if (G.seats.length < K.RULES.maxPlayers) G.seats.push({ id: rid(), bot: true, online: true, wins: 0, name: BOTS.find(n => !G.seats.some(s => s.name === n)) }); }
function startRound() {
  if (G.seats.length < K.RULES.minPlayers) return;
  G.g = K.deal(G.seats.length, G.prev); G.phase = 'play'; G.round++; changed();
}
function act(seat, cards) {
  if (G?.phase !== 'play' || !(cards ? K.play(G.g, seat, cards) : K.pass(G.g, seat))) return false;
  if (G.g.over) {
    const f = G.g.finish; G.phase = 'over';
    G.prev = { kunkku: f[0], nekke: f.at(-1) };
    G.seats.forEach((s, i) => s.role = i === f[0] ? 'Kunkku' : i === f.at(-1) ? 'Nekke' : 'Kansalainen');
    G.seats[f[0]].wins++;
  }
  changed(); return true;
}
function changed() {
  G.seq++; hostUpdate();
}
function hostUpdate() {
  store('localStorage', SAVE[modeOf(G)], { at: Date.now(), G });
  const table = shown();
  setView({ ...table, me: 0, hand: G.g?.hands[0] || [], swap: mySwap(0) });
  publish(table);
  clearTimeout(timer);
  const s = G.g?.turn, seat = G.phase === 'play' && G.seats[s];
  if (seat && (G.solo ? K.stuck : K.short)(G.g, s)) { const seq = G.seq; timer = setTimeout(() => { if (G?.seq === seq) act(s, null); }, 1100); }
  else if (seat && (seat.bot || seat.auto)) { const seq = G.seq; timer = setTimeout(() => { if (G?.seq === seq) act(s, K.computer(G.g, s)); }, G.g.first && G.g.swap && !calm.matches ? 1300 + SWAPTIME : 1300); }
}
function shown() {
  const g = G.g;
  return {
    id: G.id, phase: G.phase, seq: G.seq, round: G.round,
    seats: G.seats.map((s, i) => ({ id: s.id, name: s.name, bot: !!s.bot, auto: !!s.auto, online: !!s.online, role: s.role || '', wins: s.wins, n: g?.hands[i]?.length ?? 0 })),
    ...(g && { turn: g.turn, first: g.first, pile: g.pile, old: g.old, said: g.said, stack: g.stack || [], finish: g.finish }),
  };
}
function mySwap(i) {
  const w = G.g?.swap; if (!w || (i !== w.kunkku && i !== w.nekke)) return null;
  const top = i === w.kunkku;
  return { got: top ? w.up : w.down, gave: top ? w.down : w.up, who: G.seats[top ? w.nekke : w.kunkku]?.name };
}
let lastSig = '', job = 0;
async function publish(table) {
  if (!room || G.solo) return;
  const mine = ++job, plain = G.seats.map((s, i) => !i || s.bot || !s.key ? null : [s.key, { hand: G.g?.hands[i] || [], swap: mySwap(i) }]);
  const sig = JSON.stringify([table, plain]);
  if (sig === lastSig) return;
  await keysReady;
  const hands = await Promise.all(plain.map(p => p && lock(...p).catch(() => null)));
  if (mine !== job || !G) return;
  lastSig = sig;
  room.presence({ host: myKey, want: null, move: null, table: { ...table, hands } }).catch(() => { lastSig = ''; });
}
// Match the people who are here with the seats, seat newcomers and take their moves.
function hostSync() {
  if (G.solo) return;
  const before = JSON.stringify(G.seats), wants = p => p.presence.want === G.id, others = peers.filter(p => !p.sameTab);
  for (const s of [...G.seats.slice(1)]) {
    if (s.bot) continue;
    const p = others.find(p => p.presence.cid === s.id && p.by === s.by) ||
      (s.by && others.find(p => p.by === s.by && wants(p) && !G.seats.some(x => x.id === p.presence.cid)));
    if (p && wants(p)) {
      Object.assign(s, { id: String(p.presence.cid), online: true, auto: false, key: p.presence.key || null, name: clean(p.presence.name) || s.name });
      const m = p.presence.move;
      if (m && m.t === G.id && m.seq === G.seq && G.g?.turn === G.seats.indexOf(s) && act(G.seats.indexOf(s), Array.isArray(m.cards) ? m.cards : null)) return hostSync();
    } else if (p && p.presence.cid) { // still here but left the table
      if (G.phase === 'wait') G.seats.splice(G.seats.indexOf(s), 1);
      else Object.assign(s, { online: false, auto: true });
    } else s.online = false;
  }
  G.kicked = (G.kicked || []).filter(id => others.some(p => p.presence.cid === id && wants(p)));
  if (G.phase === 'wait') for (const p of others)
    if (wants(p) && !G.kicked.includes(p.presence.cid) && p.presence.cid && G.seats.length < K.RULES.maxPlayers && !G.seats.some(s => s.id === p.presence.cid))
      G.seats.push({ id: String(p.presence.cid), by: p.by, name: clean(p.presence.name) || 'Player', key: p.presence.key || null, online: true, wins: 0 });
  if (JSON.stringify(G.seats) !== before) hostUpdate();
}

/* ---------- guest ---------- */
// What other pages send is only data: rebuild it into the shape we expect.
const num = v => Number.isInteger(v) ? v : 0, cards = a => Array.isArray(a) ? a.filter(c => Number.isInteger(c) && c >= 0 && c < 52) : [];
const heap = p => p && cards(p.cards).length ? { cards: cards(p.cards), seat: num(p.seat) } : null;
function readTable(t) {
  if (!t || typeof t !== 'object' || !Array.isArray(t.seats) || !t.seats.length) return null;
  const seats = t.seats.slice(0, 4).map(s => ({ id: String(s?.id), name: clean(s?.name) || 'Player', bot: !!s?.bot, auto: !!s?.auto, online: !!s?.online, role: ['Kunkku', 'Nekke', 'Kansalainen'].includes(s?.role) ? s.role : '', wins: num(s?.wins), n: num(s?.n) }));
  const ok = i => Number.isInteger(i) && i >= 0 && i < seats.length;
  const pile = heap(t.pile), old = heap(t.old);
  return {
    id: String(t.id), phase: ['wait', 'play', 'over'].includes(t.phase) ? t.phase : 'wait', seq: num(t.seq), round: num(t.round), seats,
    turn: ok(t.turn) ? t.turn : -1, first: !!t.first, pile: pile && ok(pile.seat) ? pile : null, old: old && ok(old.seat) ? old : null,
    said: seats.map((_, i) => { const x = t.said?.[i]; return x === 'pass' ? x : Array.isArray(x) ? [num(x[0]), num(x[1])] : null; }),
    stack: (Array.isArray(t.stack) ? t.stack : []).slice(-52).map(cards).filter(a => a.length),
    finish: (Array.isArray(t.finish) ? t.finish : []).filter(ok), hands: Array.isArray(t.hands) ? t.hands : [],
  };
}
const hosts = () => peers.filter(p => !p.sameTab && p.presence.table).map(p => ({ p, t: readTable(p.presence.table) })).filter(x => x.t);
let gJob = 0, hostBy, wantedAt = 0;
async function guestSync() {
  const h = hosts().find(x => x.t.id === tab.want && (hostBy === undefined || x.p.by === hostBy)), mine = ++gJob;
  if (!h) { if (view && !view.lost) setView({ ...view, lost: true }); return; }
  const me = h.t.seats.findIndex(s => s.id === tab.cid);
  if (me < 0) {
    if (view && !view.lost && h.t.phase === 'wait') { leave('The host took you off the table.'); return; }
    if (!view && Date.now() - wantedAt > 6000 + (room.wait || 0)) leave('That table is full or already playing.');
    return;
  }
  hostBy = h.p.by;
  let own = { hand: [] };
  if (h.t.phase !== 'wait') {
    await keysReady;
    try { own = await unlock(h.p.presence.host, h.t.hands[me]); } catch { return; } // the host will send it again with our current key
    if (mine !== gJob || tab.want !== h.t.id) return;
  }
  const w = own.swap;
  setView({ ...h.t, me, hand: cards(own.hand), swap: w ? { got: cards(w.got), gave: cards(w.gave), who: clean(w.who) } : null });
}
async function join(id) {
  hostBy = undefined; view = null; wantedAt = Date.now(); note = 'Joining…'; tab.want = id; tab.host = false; saveTab();
  await keysReady;
  room.enter?.(id);
  room.presence({ name: myName(), cid: tab.cid, key: myKey, want: id, move: null }).catch(() => {});
  setTimeout(() => { if (tab.want === id && !view) { wantedAt = 0; guestSync(); if (!view && !hosts().some(x => x.t.id === id)) leave(room.direct ? 'Couldn’t reach that game. Check the code, and that your friend still has the game open.' : 'That table is closed.'); } }, room.wait || 6500);
  guestSync(); render();
}

/* ---------- both ---------- */
function move(list) {
  if (!view || view.turn !== view.me || sentSeq === view.seq) return;
  if (G) {
    const first = view.first, size = view.hand.length; // act() draws the next view and clears what was picked
    if (act(0, list) && list) Progress.played(list, first, size);
    return;
  }
  if (list) Progress.played(list, view.first, view.hand.length);
  sentSeq = view.seq;
  room?.presence({ move: { t: view.id, seq: view.seq, ...(list ? { cards: list } : { pass: true }) } }).catch(() => { sentSeq = -1; render(); });
  render();
}
function setView(v) {
  if (v.seq !== view?.seq || v.id !== view?.id) picked = [];
  view = v; Progress.watch(v, G ? modeOf(G) : 'online'); render();
}
function leave(why = '') {
  if (G && !G.solo && room) room.presence({ table: null }).catch(() => {});
  clearTimeout(timer); job++; gJob++; G = null; view = null; hostBy = undefined; note = why; lastSig = ''; picked = [];
  tab.want = null; tab.host = false; tab.auto = false; saveTab(); clearTimeout(autoTimer); autoAt = '';
  room?.presence({ want: null, move: null }).catch(() => {});
  room?.close?.();
  render();
}
function hostWith(t) { G = t; tab.host = true; tab.want = null; saveTab(); note = ''; G.seats[0].id = tab.cid; G.seats[0].online = true; if (!G.solo) room?.open?.(G.id); if (room) hostSync(); hostUpdate(); }
const saved = () => { const s = store('localStorage', SAVE[tab.mode]); return s?.G?.seats && Date.now() - s.at < 864e5 && s.G.phase !== 'wait' ? s.G : null; };
const myName = () => clean($('name').value) || (tab.mode !== 'online' ? 'You' : 'Player');

/* ---------- drawing ---------- */
const SUIT = ['♣', '♦', '♥', '♠'], SUITN = ['clubs', 'diamonds', 'hearts', 'spades'], RN = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }, LONG = { 11: 'jack', 12: 'queen', 13: 'king', 14: 'ace' };
const rn = r => RN[r] || r, many = r => r === 6 ? 'sixes' : (LONG[r] || r) + 's';
const label = c => `${LONG[K.rank(c)] || K.rank(c)} of ${SUITN[K.suit(c)]}`;
const isRed = c => K.suit(c) === 1 || K.suit(c) === 2;
function inside(c) {
  const r = K.rank(c), s = SUIT[K.suit(c)] + '\uFE0E', f = RN[r];
  return `<i>${rn(r)}<s>${s}</s></i>` + (f && f !== 'A' ? `<svg viewBox="0 0 100 70"><use href="#${f}"/></svg><svg viewBox="0 0 100 70"><use href="#${f}"/></svg>` : `<u>${s}</u>`);
}
const card = c => `<div class="card${isRed(c) ? ' red' : ''}" role="img" aria-label="${label(c)}">${inside(c)}</div>`;
// Four different characters, one for each seat. behind = hair behind the head, top = hair without a hat, face = glasses, beard and so on
const COAT = ['#2f9bd0', '#f08a24', '#8b5fd6', '#e85d8f'];
const LOOKS = [
  { top: '<path d="M29 33q-3-24 21-24 25 0 21 24-3-9-8-12-10 4-26 1-5 3-8 11z" fill="#5a2f17"/><path d="M44 10q3-7 12-6-4 2-4 6z" fill="#5a2f17"/>', behind: '<path d="M29 30h42v9H29z" fill="#5a2f17"/>', face: '' },
  { top: '<path d="M28 38q-3-29 22-29t22 29q-3-14-12-18-14 9-27 5-4 5-5 13z" fill="#e0b04a"/>', behind: '<path d="M27 32q-6 30 0 38h13V30zM73 32q6 30 0 38H60V30z" fill="#c9962f"/>', face: '<g fill="#fff5" stroke="#2b1020" stroke-width="1.800"><circle cx="42.500" cy="38" r="6.500"/><circle cx="58" cy="38" r="6.500"/><path d="M49 37h2.500" fill="none"/></g>' },
  { top: '<g fill="#2b1a1a"><circle cx="32" cy="25" r="7"/><circle cx="39" cy="17" r="8"/><circle cx="50" cy="14" r="8"/><circle cx="61" cy="17" r="8"/><circle cx="68" cy="25" r="7"/></g>', behind: '<g fill="#2b1a1a"><circle cx="29" cy="33" r="6"/><circle cx="71" cy="33" r="6"/></g>', face: '<path d="M30 40q0 21 20 22 20-1 20-22-3 7-9 6-11-4-22 0-6 1-9-6z" fill="#2b1a1a"/>' },
  { top: '<path d="M29 34q-2-25 21-25t21 25q-6-13-21-13t-21 13z" fill="#b5481d"/><circle cx="50" cy="6" r="8" fill="#b5481d"/>', behind: '<path d="M29 30h42v10H29z" fill="#8f3512"/>', face: '<g fill="#c9764a"><circle cx="38" cy="44" r="1"/><circle cx="35" cy="42" r="1"/><circle cx="41" cy="42.500" r="1"/><circle cx="62" cy="44" r="1"/><circle cx="65" cy="42" r="1"/><circle cx="59" cy="42.500" r="1"/></g><circle cx="29.500" cy="47" r="2.200" fill="#ffcf33"/><circle cx="70.500" cy="47" r="2.200" fill="#ffcf33"/>' },
];
const ROBE = '<path d="M14 100q0-36 36-36t36 36z" fill="#b3122f"/><path d="M14 100q0-36 36-36-16 10-18 36z" fill="#0003"/><path d="M28 72q22-16 44 0l3 9q-25 13-50 0z" fill="#fff"/><g fill="#2b1020"><circle cx="34" cy="77" r="1.600"/><circle cx="42" cy="81" r="1.600"/><circle cx="58" cy="81" r="1.600"/><circle cx="66" cy="77" r="1.600"/></g>';
const SCEPTRE = '<path d="M86 98L80 60" stroke="#ffcf33" stroke-width="4" stroke-linecap="round"/><circle cx="79" cy="55" r="6.500" fill="#ffcf33" stroke="#b97a00"/><circle cx="79" cy="55" r="2.600" fill="#2f9bd0"/><circle cx="84" cy="86" r="6" fill="#f7c7a3"/><g fill="#fff6c8"><path class="shine" d="M20 12l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path class="shine" style="animation-delay:-1.1s" d="M85 24l1.500 4.500L91 30l-4.500 1.500L85 36l-1.500-4.500L79 30l4.500-1.500z"/></g>';
const CLOUD = '<g class="cloudlet"><g class="rain" stroke="#8fc6ea" stroke-width="2" stroke-linecap="round"><path d="M33 8v5"/><path d="M45 9v5" style="animation-delay:-.3s"/><path d="M57 8v5" style="animation-delay:-.55s"/><path d="M68 9v5" style="animation-delay:-.15s"/></g><path d="M28 6q-7-1-6-7 1-6 8-6 3-8 13-7 7-6 14 1 10-2 12 6 8 1 7 8-1 5-7 5z" fill="#77808f"/><path d="M28 6q-7-1-6-7 12 4 54 1-1 6-7 6z" fill="#5b6473"/></g>';
const link = (x, y, a) => `<ellipse cx="${x}" cy="${y}" rx="6.500" ry="4.200" transform="rotate(${a} ${x} ${y})"/>`;
function chain(x1, y1, x2, y2) { // heavy links from one point to another
  const n = Math.round(Math.hypot(x2 - x1, y2 - y1) / 8), a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
  const l = Array.from({ length: n + 1 }, (_, i) => link((x1 + (x2 - x1) * i / n).toFixed(1), (y1 + (y2 - y1) * i / n).toFixed(1), (a + (i % 2 ? 12 : -12)).toFixed(0))).join('');
  return `<g fill="none"><g stroke="#30333b" stroke-width="5">${l}</g><g stroke="#a9afba" stroke-width="2.600">${l}</g></g>`;
}
// The Nekke is a cartoon jailbird: striped suit and cap, dragging a far too heavy ball and chain. Same for every player.
const BALL = `<g class="chains">${chain(24, 80, 40, 93)}${chain(40, 93, 60, 90)}<circle cx="76" cy="83" r="17" fill="#3b3f49" stroke="#23252c" stroke-width="2"/><path d="M65 78q4-8 12-8" stroke="#8b919d" stroke-width="3" fill="none" stroke-linecap="round"/><text x="76" y="90" text-anchor="middle" font-size="9" font-weight="800" fill="#fff" font-family="Figtree,sans-serif">100 kg</text></g>`;
const SUITPATH = 'M14 100q0-36 36-36t36 36z';
const STRIPES = `<path d="${SUITPATH}" fill="#f4f1ea"/><path d="M29 70h42l5 5H24zM19 82h62l2 6H17zM15 94h70l1 6H14z" fill="#33363f"/>`;
function avatar(i, role) {
  const hat = { Kunkku: '<path d="M30 27V8l11 9 9-12 9 12 11-9v19q-20-6-40 0z" fill="#ffcf33" stroke="#b97a00" stroke-width="1.500"/><circle cx="50" cy="19" r="3" fill="#cf1436"/>',
    Nekke: '<path d="M30 28V15q20-7 40 0v13q-20-6-40 0z" fill="#f4f1ea"/><path d="M36 13.300l6-1.200v13l-6 1zM47 11.600h6v12.700h-6zM58 12.100l6 1.200v12.800l-6-1z" fill="#33363f"/>',
    Kansalainen: '<path d="M29 27q1-16 21-16t21 16q-21-7-42 0z" fill="#3c6e91"/><path d="M50 22q16 0 27 7-13 1-27-3z" fill="#28506d"/>' }[role] || LOOKS[i].top;
  const sad = role === 'Nekke', king = role === 'Kunkku', c = COAT[i], look = LOOKS[i];
  const cards = sad ? '' : `<g class="fan"><g stroke="#2b102055"><rect x="37" y="72" width="16" height="23" rx="2" fill="#fffdf7" transform="rotate(-18 45 95)"/><rect x="42" y="70" width="16" height="23" rx="2" fill="#fffdf7"/><rect x="47" y="72" width="16" height="23" rx="2" fill="#fffdf7" transform="rotate(18 55 95)"/></g><circle cx="38" cy="92" r="6" fill="#f7c7a3"/><circle cx="62" cy="92" r="6" fill="#f7c7a3"/></g>`;
  return `<svg class="av d${i} ${role}" viewBox="0 0 100 100" aria-hidden="true"><g class="bd">${sad ? STRIPES : king ? ROBE : `<path d="${SUITPATH}" fill="${c}"/>`}<path d="M14 100q0-36 36-36-16 10-18 36z" fill="#0003"/></g><g class="hd">${look.behind}<path d="M43 54h14v12q-7 6-14 0z" fill="#dd9d76"/><ellipse cx="50" cy="38" rx="20" ry="21" fill="#f7c7a3"/><path d="M50 17a20 21 0 0 0 0 42q-13-6-12-21t12-21z" fill="#0001"/><g class="ey"><circle cx="43" cy="38" r="2.500" fill="#2b1020"/><circle cx="58" cy="38" r="2.500" fill="#2b1020"/></g>${sad ? '<path d="M39 32l7-2M62 32l-7-2" stroke="#7a4a30" stroke-width="2" stroke-linecap="round"/>' : ''}${look.face}<path d="${sad ? 'M43 52q7-6 14 0' : 'M42 47q8 8 16 0'}" stroke="#8a2a33" stroke-width="2.200" fill="none" stroke-linecap="round"/><g class="hat">${hat}</g></g>${sad ? BALL + CLOUD : cards}${king ? SCEPTRE : ''}</svg>`;
}
// where the other players sit, seen from you, clockwise from your left
const PLACES = { 2: ['top'], 3: ['tl', 'tr'], 4: ['left', 'top', 'right'] }, FROM = { me: [0, 150], top: [0, -130], left: [-190, 0], right: [190, 0], tl: [-170, -120], tr: [170, -120] };
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const SWAPTIME = 2600;
// Before a round the Nekke's 3 cards fly to the Kunkku, then 3 fly back. Only those two see the faces:
// nobody else's page is even told which cards they were, so it draws backs.
let swapped = '';
function showSwap(here) {
  const v = view, up = v.seats.findIndex(s => s.role === 'Kunkku'), down = v.seats.findIndex(s => s.role === 'Nekke');
  if (swapped === here) return;
  $('swap').replaceChildren();
  if (v.phase !== 'play' || !v.first || up < 0 || down < 0) return;
  swapped = here; if (calm.matches) return;
  const box = $('board').getBoundingClientRect(), at = i => { const b = $('a' + i).getBoundingClientRect(); return [b.left + b.width / 2 - box.left, b.top + b.height / 2 - box.top]; };
  const w = v.swap, faces = to => !w ? [] : to === v.me ? w.got : w.gave;
  [[down, up, 200], [up, down, 1350]].forEach(([from, to, wait]) => {
    const [ax, ay] = at(from), [bx, by] = at(to), far = Math.hypot(bx - ax, by - ay) || 1, nx = (ay - by) / far, ny = (bx - ax) / far;
    for (let j = 0; j < K.RULES.swap; j++) {
      const e = document.createElement('div'), c = faces(to)[j], off = (j - 1) * 34;
      e.innerHTML = c === undefined ? '<div class="card back"></div>' : card(c);
      // halfway they fan out next to each other, so the two who swap can read them
      const mx = (ax + bx) * .3 + box.width * .2 + nx * off, my = (ay + by) * .3 + box.height * .2 + ny * off, pos = (x, y, r, z) => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r}deg) scale(${z})`;
      $('swap').append(e);
      e.animate([{ transform: pos(ax, ay, -30, .4), opacity: 0 }, { opacity: 1, offset: .12 }, { transform: pos(mx, my, (j - 1) * 8, 1), opacity: 1, offset: .4 }, { transform: pos(mx, my, (j - 1) * 8, 1), opacity: 1, offset: .68 }, { opacity: 1, offset: .9 }, { transform: pos(bx, by, 25, .4), opacity: 0 }], { duration: 1150, delay: wait + j * 60, easing: 'ease-in-out', fill: 'both' }).onfinish = () => e.remove();
    }
    setTimeout(() => { if (swapped === here && view && swishOn()) Music.swish(K.RULES.swap); }, wait);
  });
}
let lastSaid = [];
// now and then a character says something when they play or pass
let quietUntil = 0;
function chatter(i, said) {
  if (Date.now() < quietUntil || Math.random() > .45) return;
  const a = $('a' + i).getBoundingClientRect(), box = $('board').getBoundingClientRect(), x = a.left + a.width / 2 - box.left;
  const says = Music.voice(i, said === 'pass' ? 'pass' : said[1] >= 13 || said[0] > 2 ? 'big' : 'play', Math.max(-.7, Math.min(.7, (x / box.width - .5) * 1.6))); if (!says) return;
  quietUntil = Date.now() + 1800;
  const e = document.createElement('div'); e.className = 'bub'; e.textContent = says; e.setAttribute('aria-hidden', 'true');
  $('board').append(e); e.style.left = Math.max(e.offsetWidth / 2 + 4, Math.min(box.width - e.offsetWidth / 2 - 4, x)) + 'px'; e.style.top = Math.max(4, a.top - box.top - 8) + 'px';
  e.animate([{ opacity: 0, scale: .6 }, { opacity: 1, scale: 1, offset: .12 }, { opacity: 1, offset: .8 }, { opacity: 0 }], 1500).onfinish = () => e.remove();
}
function react(i, said) { // a hop when someone plays, a shake of the head when they pass
  const k = JSON.stringify(said); if (lastSaid[i] === k) return; lastSaid[i] = k;
  if (!said) return;
  chatter(i, said);
  if (calm.matches) return;
  $('a' + i).animate(said === 'pass' ? [0, -7, 7, -5, 5, 0].map(x => ({ transform: `translateX(${x}px)` })) : [0, -20, 0, -7, 0].map(y => ({ transform: `translateY(${y}px)` })), { duration: 600, easing: 'ease-out' });
}
const put = (id, html) => { const e = $(id); if (e._h !== html) { const f = e.contains(document.activeElement) && document.activeElement.id; e.innerHTML = e._h = html; if (f) $(f)?.focus(); } };

function render() {
  const page = !view ? 'home' : view.phase === 'wait' ? 'wait' : 'game';
  for (const p of ['home', 'wait', 'game']) $(p).hidden = p !== page;
  ({ home, wait, game })[page]();
}
function home() {
  const solo = tab.mode !== 'online';
  $('online').hidden = solo; $('solo').hidden = !solo;
  $('modeOnline').setAttribute('aria-pressed', !solo); $('modeSolo').setAttribute('aria-pressed', tab.mode === 'solo');
  $('resume').hidden = !saved();
  if (solo) return;
  $('open').disabled = !room || !!tab.want;
  const list = room && !room.direct ? hosts() : [];
  $('codeForm').hidden = !room?.direct; $('joinCode').disabled = !!tab.want;
  if (room?.direct) { $('net').textContent = tab.want && room.status === 'down' ? 'Can’t reach the service that connects players. Trying again…' : note; put('tables', ''); return; }
  $('net').textContent = note || (room === null ? 'Connecting…' : room === false ? 'Can’t connect. Playing online needs you to be signed in to Claude and invited to this page.' : list.length ? 'Open tables' : 'No open tables yet. Open one, or wait here for a friend to do it.');
  put('tables', list.map(({ t }, i) => {
    const can = (t.phase === 'wait' && t.seats.length < K.RULES.maxPlayers) || t.seats.some(s => !s.bot && !s.online);
    return `<div class="table"><div><b>${esc(t.seats[0].name)}’s table</b><span>${t.seats.length} of ${K.RULES.maxPlayers} seats, ${t.phase === 'wait' ? 'waiting to start' : 'playing'}</span></div><button id="join${i}" data-join="${esc(t.id)}" ${can && !tab.want ? '' : 'disabled'}>Join</button></div>`;
  }).join(''));
}
function wait() {
  const v = view, host = !!G;
  $('waitTitle').textContent = host ? 'Your table' : `${v.seats[0].name}’s table`;
  put('seats', Array.from({ length: K.RULES.maxPlayers }, (_, i) => {
    const s = v.seats[i];
    if (!s) return `<div class="seat empty">Free seat${host ? '<button id="bot' + i + '" data-do="bot">Add bot</button>' : ''}</div>`;
    return `<div class="seat">${avatar(i, s.role)}<b>${esc(s.name)}${i === v.me ? ' (you)' : ''}</b>${s.bot ? '<span>Bot</span>' : s.online ? '' : '<span>Disconnected</span>'}${host && i ? `<button id="kick${i}" data-kick="${i}">Remove</button>` : ''}</div>`;
  }).join(''));
  $('invite').hidden = !host;
  if (host && room?.direct) put('invite', room.status !== 'ready' ? `<p>${room.status === 'down' ? 'Can’t reach the service that connects players. Trying again…' : 'Getting your table online…'}</p>`
    : `<p>Send this link to your friends, or tell them the code. Keep this page open while you play.</p><big id="tableCode">${esc(G.id)}</big><label for="link">Link to your table</label><div class="pair"><input id="link" readonly value="${esc(location.href.split('#')[0] + '#' + G.id)}"><button id="copy">Copy</button></div>`);
  put('waitButtons', host ? `<button id="start" class="main" data-do="start" ${v.seats.length < 2 ? 'disabled' : ''}>Deal the cards</button><button id="close" data-do="leave">Close table</button>`
    : `<p>${v.lost ? 'Lost contact with the host. Waiting for them to come back.' : `Waiting for ${esc(v.seats[0].name)} to deal.`}</p><button id="out" data-do="leave">Leave</button>`);
}
const name = i => i === view.me ? 'You' : view.seats[i].name;
const place = i => { const k = view.finish.indexOf(i); return k < 0 ? '' : k === 0 ? 'Out first' : 'Out of cards'; };
function status() {
  const v = view;
  if (v.lost) return `Lost contact with ${v.seats[0].name}, who runs this table. Waiting for them to come back.`;
  if (v.turn < 0) return '';
  const mine = v.turn === v.me, s = v.seats[v.turn];
  if (!s.online && !s.auto && !s.bot) return `${s.name} is disconnected. The game waits for them.`;
  let a = '';
  if (v.old) a = K.rank(v.old.cards[0]) === K.ACE ? `${name(v.old.seat)} played ${v.old.cards.length > 1 ? 'aces' : 'an ace'}. ` : `Nobody beat ${v.old.seat === v.me ? 'your' : v.seats[v.old.seat].name + '’s'} ${v.old.cards.length > 1 ? many(K.rank(v.old.cards[0])) : rn(K.rank(v.old.cards[0]))}. `;
  if (v.first) return mine ? 'You have the 2 of clubs, so you start.' : `${s.name} has the 2 of clubs and starts.`;
  if (!mine) return a + (v.pile ? `${s.name}’s turn.` : `${s.name} starts again.`);
  return a + (v.pile ? 'Your turn.' : 'You start again with any cards.');
}
let lastPile = [];
function game() {
  const v = view, mine = v.phase === 'play' && v.turn === v.me && !v.lost, sent = sentSeq === v.seq && !G;
  $('round').textContent = `Round ${v.round}`;
  const n = v.seats.length, spot = i => i === v.me ? 'me' : PLACES[n]?.[(i - v.me + n) % n - 1] || 'top';
  for (let i = 0; i < K.RULES.maxPlayers; i++) {
    const s = v.seats[i]; $('p' + i).hidden = !s; if (!s) continue;
    const said = v.said[i], act = said === 'pass' ? 'Passed' : said ? `Played ${said[0]} × ${rn(said[1])}` : '';
    $('p' + i).className = `who ${spot(i)}${v.turn === i ? ' turn' : ''}`;
    put('a' + i, avatar(i, s.role));
    put('l' + i, `<b>${esc(s.name)}</b><span>${s.n ? `${s.n} card${s.n > 1 ? 's' : ''}` : place(i)}</span><span class="say">${!s.online && !s.bot ? (s.auto ? 'Bot plays' : 'Disconnected') : act || '&nbsp;'}</span>${G && !s.online && !s.bot && !s.auto ? `<button id="auto${i}" data-auto="${i}">Let a bot play</button>` : ''}`);
    react(i, said);
  }
  $('chip').toggleAttribute('hidden', v.turn < 0); $('chip').setAttribute('class', v.turn < 0 ? '' : spot(v.turn));
  // cards already on the table lie where they fell; the newest play comes in on top
  const p = v.pile || v.old, stack = v.stack || [], spread = (c, a) => ((c * a + 17) % 41) / 20 - 1;
  put('pile', stack.length ? stack.slice(-14).map((set, i, all) => set.map((c, j) => {
    const newest = i === all.length - 1, top = newest && v.pile;
    const [x, y, r] = top ? [(j - (set.length - 1) / 2) * .46, 0, spread(c, 23) * 5 + (j - (set.length - 1) / 2) * 5] : [spread(c, 13) * .78 + (j - (set.length - 1) / 2) * .22, spread(c, 29) * .42, spread(c, 7) * 48];
    return `<div class="lay${top ? '' : ' past'}${newest ? ' fresh' : ''}" style="--x:${x.toFixed(2)};--y:${y.toFixed(2)};--r:${r.toFixed(0)}deg">${card(c)}</div>`;
  }).join('')).join('') : '<div class="none"></div>');
  const here = v.id + ':' + v.round;
  if (lastPile[0] !== here) lastPile = [here, stack.length];
  else if (stack.length > lastPile[1]) {
    lastPile[1] = stack.length; const [dx, dy] = FROM[p ? spot(p.seat) : 'top'], e = $('pile');
    e.style.setProperty('--dx', dx + 'px'); e.style.setProperty('--dy', dy + 'px'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop');
    if (swishOn()) Music.swish(stack.at(-1).length);
  } else $('pile').classList.remove('pop');
  $('status').textContent = status();
  $('mine').classList.toggle('turn', mine);

  const g = { first: v.first, pile: v.pile };
  const opts = mine ? K.options(g, v.hand).flat() : v.hand, bad = picked.length ? K.problem(g, v.hand, picked) : '', nothing = mine && !!v.pile && !opts.length, few = nothing && v.pile.cards.length > v.hand.length, stuck = G?.solo ? nothing : few; // stuck = passes by itself
  autoplay(mine && !stuck && !sent);
  put('act', v.phase === 'play' ? `<button id="autoplay" data-do="autoplay" aria-pressed="${!!tab.auto}">Autoplay</button><button id="pass" data-do="pass" ${mine && v.pile && !stuck && !sent ? '' : 'disabled'}>Pass</button><button id="play" class="main" data-do="play" ${mine && picked.length && !bad && !sent ? '' : 'disabled'}>Play${picked.length ? ' ' + picked.length : ''}</button>` : '');
  const w = v.swap, list = a => a.map(c => rn(K.rank(c)) + SUIT[K.suit(c)] + '\uFE0E').join(' ');
  const king = v.seats.find(s => s.role === 'Kunkku'), last = v.seats.find(s => s.role === 'Nekke');
  $('hint').textContent = bad || (tab.auto && v.hand.length && !v.first ? 'Autoplay is on: the bot makes your moves. Press Autoplay to take over.' : '') || (!w && v.first && king && last ? `${last.name} and ${king.name} swapped ${K.RULES.swap} cards.` : w && v.first ? `You gave ${w.who} ${list(w.gave)} and got ${list(w.got)}.` : few ? `You have fewer than ${v.pile.cards.length} cards, so you pass automatically.` : stuck ? 'Nothing in your hand beats this, so you pass automatically.' : nothing && !sent ? 'Nothing in your hand beats this. Press Pass.' : mine && v.pile ? `Beat ${v.pile.cards.length} × ${rn(K.rank(v.pile.cards[0]))}: a higher number, at least ${v.pile.cards.length} card${v.pile.cards.length > 1 ? 's' : ''}.` : '');
  put('hand', v.hand.map((c, i) => `<button id="c${c}" data-c="${c}" aria-label="${label(c)}" aria-pressed="${picked.includes(c)}" class="card${isRed(c) ? ' red' : ''}${picked.includes(c) ? ' on' : ''}${opts.includes(c) ? '' : ' dim'}${i && K.rank(c) !== K.rank(v.hand[i - 1]) ? ' gap' : ''}${w && v.first && w.got.includes(c) ? ' new' : ''}">${inside(c)}</button>`).join(''));

  showSwap(here); // last, when everyone is in their final place
  const over = v.phase === 'over'; $('end').hidden = !over;
  if (over) {
    const f = v.finish, title = f[0] === v.me ? 'You are Kunkku!' : f.at(-1) === v.me ? 'You are Nekke' : `${v.seats[f[0]]?.name} is Kunkku`;
    put('end', `<h2>${esc(title)}</h2><div class="podium">${f.map(i => { const s = v.seats[i]; return `<div class="seat">${avatar(i, s.role)}<b>${esc(s.name)}</b><span>${s.role}</span><span>${s.wins} win${s.wins === 1 ? '' : 's'}</span></div>`; }).join('')}</div>` +
      (v.lost ? '<p>Lost contact with the host. Waiting for them to come back.</p>' : G ? `<div class="row"><button id="again" class="main" data-do="start">Next round</button>${G.solo ? '' : '<button id="change" data-do="change">Change players</button>'}<button id="quit" data-do="leave">Leave</button></div>`
        : `<p>Waiting for ${esc(v.seats[0].name)} to deal the next round.</p><button id="quit" data-do="leave">Leave</button>`));
  }
}

// Autoplay: this page makes its own player's moves the way the bots do, until it is switched off.
let autoAt = '', autoTimer = 0;
function autoplay(can) {
  const v = view, at = tab.auto && can ? v.id + ':' + v.seq : '';
  if (at === autoAt) return;
  autoAt = at; clearTimeout(autoTimer);
  if (at) autoTimer = setTimeout(() => {
    if (!view || !tab.auto || view.id + ':' + view.seq !== at) return;
    autoAt = ''; move(K.computer({ first: view.first, pile: view.pile, hands: { [view.me]: view.hand } }, view.me));
  }, v.first && v.seats.some(s => s.role === 'Nekke') && !calm.matches ? 1300 + SWAPTIME : 1300);
}

/* ---------- input ---------- */
function pick(c) {
  const v = view, r = K.rank(c);
  if (picked.includes(c)) picked = picked.filter(x => x !== c);
  else if (picked.length && K.rank(picked[0]) === r) picked = [...picked, c];
  else { // a new number: take as many as are needed, so one tap is usually enough
    const same = v.hand.filter(x => K.rank(x) === r && x !== c), need = v.pile ? v.pile.cards.length : 1;
    picked = [c, ...same.slice(0, Math.max(0, need - 1))];
    if (v.first && r === 2 && v.hand.includes(K.TWO_OF_CLUBS) && !picked.includes(K.TWO_OF_CLUBS)) picked.push(K.TWO_OF_CLUBS);
  }
  render();
}
const tune = () => { const t = store('localStorage', 'kunkku-music'); return t === false ? 'off' : Music.songs[t] ? t : t === 'off' ? t : 'elevator'; };
const swishOn = () => store('localStorage', 'kunkku-swish') !== false;
// the two volume sliders, each with a mute button: [slider, where it is remembered, what it changes, is it muted, mute it or not]
const musicMuted = () => store('localStorage', 'kunkku-mute') === true;
const SLIDERS = [['volume', 'kunkku-volume', v => Music.setVolume(v), musicMuted, m => store('localStorage', 'kunkku-mute', m)],
  ['effects', 'kunkku-effects', v => Music.setEffects(v), () => !swishOn(), m => store('localStorage', 'kunkku-swish', !m)],
  ['voices', 'kunkku-voices', v => Music.setVoices(v), () => store('localStorage', 'kunkku-voices-off') === true, m => store('localStorage', 'kunkku-voices-off', m)]];
function volumes() {
  for (const [id, key, apply, muted] of SLIDERS) {
    const was = store('localStorage', key), v = Number.isFinite(was) ? Math.min(100, Math.max(0, was)) : 100;
    apply(muted() ? 0 : v); $(id).value = v; $(id + 'Now').textContent = muted() ? 'Muted' : v + '%';
  }
  $('muteMusic').setAttribute('aria-pressed', musicMuted()); $('swish').setAttribute('aria-pressed', !swishOn()); $('muteVoices').setAttribute('aria-pressed', SLIDERS[2][3]());
}
for (const [id, key, , , mute] of SLIDERS) $(id).addEventListener('input', e => { store('localStorage', key, +e.target.value); mute(false); volumes(); }); // moving a slider also unmutes
volumes();
$('voices').addEventListener('change', () => { if (Music.unlock()) Music.voice(0, 'play'); });
$('effects').addEventListener('change', () => { if (swishOn() && Music.unlock()) Music.swish(1); }); // hear the new level
function soundButtons() {
  for (const b of document.querySelectorAll('[data-sound]')) b.setAttribute('aria-pressed', tune() !== 'off');
  put('tunes', [...Object.entries(Music.songs).map(([id, s]) => [id, s.name]), ['off', 'No music']].map(([id, name]) => `<button id="tune-${id}" data-tune="${id}" aria-pressed="${tune() === id}">${esc(name)}</button>`).join(''));
  $('radio').hidden = tune() !== 'radio'; $('noRadio').hidden = !!Music.songs.radio;
  $('ownPick').textContent = Music.songs.own ? 'Change your own music' : 'Add your own music'; $('ownDrop').hidden = !Music.songs.own;
}
// the player's own character sounds, kept in this browser like their music
const clipNote = (extra = '') => { const n = Music.clips; $('clipNote').textContent = extra + (n ? `The characters use your ${n} sound${n > 1 ? 's' : ''}. Only you hear them.` : 'Pick one or more short sound files. The characters then use them at random. Only you hear them, and they stay in this browser.'); $('clipPick').textContent = n ? 'Change your character sounds' : 'Add your own character sounds'; $('clipDrop').hidden = !n; };
clipNote();
$('clipFiles').addEventListener('change', async e => {
  const all = [...e.target.files], ok = all.filter(f => f.size < 3e6 && (/^audio\//.test(f.type) || /\.(mp3|wav|ogg|m4a|flac)$/i.test(f.name))).slice(0, 60); e.target.value = ''; if (!all.length) return;
  if (!ok.length) { clipNote('Those files can’t be used. Pick sound files under 3 MB, and unpack a zip first. '); return; }
  Music.clips = ok; clipNote(ok.length < all.length ? `${all.length - ok.length} skipped. ` : '');
  try { await ownBox('readwrite', s => s.put(ok, 'clips')); } catch { clipNote('This browser won’t remember them for next time. '); }
});

// Rainwave radio: the station list and the name of the song that is on
$('station').innerHTML = Object.entries(Music.stations).map(([id, [name]]) => `<option value="${id}">${name}</option>`).join('');
Music.setStation(store('localStorage', 'kunkku-station')); $('station').value = Music.station;
$('station').addEventListener('change', e => { store('localStorage', 'kunkku-station', e.target.value); Music.setStation(e.target.value); });
let airTimer = 0, airJob = 0;
Music.onradio = async state => {
  clearTimeout(airTimer); const mine = ++airJob;
  $('onAir').textContent = state === 'loading' ? 'Connecting to Rainwave…' : state === 'error' ? 'Can’t reach Rainwave right now. Pick another tune, or wait while it tries again.' : 'Playing';
  if (state !== 'playing') return;
  let left = 60;
  try { const s = await Music.radioSong(); left = s.left; if (mine === airJob) $('onAir').textContent = `Now playing: ${s.title}${s.from ? ` (${s.from})` : ''}${s.by ? `, by ${s.by}` : ''}`; } catch {} // the music plays on without its name
  if (mine === airJob) airTimer = setTimeout(() => { if (Music.playing === 'radio') Music.onradio('playing'); }, Math.min(600, Math.max(20, left + 4 || 60)) * 1000);
};
// the player's own music file, kept in this browser (IndexedDB) and nowhere else
const ownBox = (mode, act) => new Promise((ok, no) => {
  const open = indexedDB.open('kunkku', 1); open.onupgradeneeded = () => open.result.createObjectStore('own'); open.onerror = () => no(open.error);
  open.onsuccess = () => { const db = open.result, tx = db.transaction('own', mode), q = act(tx.objectStore('own')); tx.oncomplete = () => { ok(q.result); db.close(); }; tx.onerror = tx.onabort = () => { no(tx.error); db.close(); }; };
});
const ownNote = $('ownNote').textContent;
$('ownFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (f.size > 25e6) { $('ownNote').textContent = 'That file is too big. The limit is 25 MB.'; return; }
  const name = f.name.replace(/\.\w+$/, '').slice(0, 40) || 'My music'; $('ownNote').textContent = 'Opening the file…';
  try { await Music.own(f, name); } catch { $('ownNote').textContent = "This browser can't play that file. Try an MP3."; return; }
  store('localStorage', 'kunkku-music', 'own'); soundButtons(); Music.play('own'); $('ownNote').textContent = ownNote;
  try { await ownBox('readwrite', s => s.put({ file: f, name }, 'song')); } catch { $('ownNote').textContent = "It's playing, but this browser won't remember it for next time."; }
});
(async () => { try { const c = await ownBox('readonly', s => s.get('clips')); if (c?.length && !Music.clips) { Music.clips = c; clipNote(); } } catch {} })();
(async () => { try { const o = await ownBox('readonly', s => s.get('song')); if (o && !Music.songs.own) { Music.remember(o.file, o.name); soundButtons(); if (Music.playing && tune() === 'own') Music.play('own'); } } catch {} })();
document.addEventListener('visibilitychange', () => Music.hush(document.hidden));
const DO = {
  bot() { addBot(); changed(); }, start: startRound, leave: () => leave(),
  change() { G.phase = 'wait'; G.prev = null; G.g = null; G.seats = G.seats.filter((s, i) => !i || s.bot || s.online); G.seats.forEach(s => { s.role = ''; s.auto = false; }); changed(); },
  autoplay() { tab.auto = !tab.auto; saveTab(); picked = []; render(); },
  pass: () => move(null), play: () => move([...picked]),
};
let sure = 0;
// joining a friend's table always asks for a name first (filled in with the last one used)
let afterName = null;
function askName(button, then) {
  afterName = then; $('askGo').textContent = button; $('askName').value = clean($('name').value);
  if (!$('ask').open) $('ask').showModal();
  $('askName').focus(); $('askName').select();
}
$('askForm').addEventListener('submit', e => {
  const n = clean($('askName').value), then = afterName;
  if (!n) { e.preventDefault(); $('askName').value = ''; $('askName').reportValidity(); return; }
  setName(n); $('name').value = n; afterName = null; then?.();
});
const askJoin = id => askName('Join the table', () => {
  if (room) join(id); else if (room === null) { tab.want = id; tab.host = false; saveTab(); note = 'Joining…'; render(); } // connect() goes on from here
});
function joinCode() {
  const c = $('code').value.trim().toUpperCase();
  if (Direct.isCode(c)) askJoin(c); else { note = 'A code has 6 letters or numbers.'; render(); }
}
$('codeForm').addEventListener('submit', e => e.preventDefault());
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const d = b.dataset;
  Music.unlock(); // sound may only begin after a click
  if ('sound' in d) { soundButtons(); $('sound').showModal(); }
  if (d.tune) { store('localStorage', 'kunkku-music', d.tune); soundButtons(); }
  if (b.id === 'ownPick') $('ownFile').click();
  if (b.id === 'ownDrop') { Music.forget(); soundButtons(); $('ownNote').textContent = ownNote; ownBox('readwrite', s => s.delete('song')).catch(() => {}); }
  if (b.id === 'muteMusic') { store('localStorage', 'kunkku-mute', !musicMuted()); volumes(); }
  if (b.id === 'muteVoices') { SLIDERS[2][4](!SLIDERS[2][3]()); volumes(); }
  if (b.id === 'clipPick') $('clipFiles').click();
  if (b.id === 'clipDrop') { Music.clips = []; clipNote(); ownBox('readwrite', s => s.delete('clips')).catch(() => {}); }
  if (b.id === 'swish') { store('localStorage', 'kunkku-swish', !swishOn()); volumes(); if (swishOn()) Music.swish(2); }
  if (tune() === 'off') Music.stop(); else Music.play(tune());
  if (d.c) pick(+d.c);
  else if (d.do) DO[d.do]();
  else if (d.join) askJoin(d.join);
  else if (b.id === 'askNo') $('ask').close();
  else if (d.kick) { G.kicked = [...(G.kicked || []), G.seats[d.kick].id]; G.seats.splice(+d.kick, 1); changed(); }
  else if (d.auto) { G.seats[d.auto].auto = true; changed(); }
  else if (d.mode) { tab.mode = d.mode; saveTab(); if (tab.want) leave(); else render(); }
  else if (d.bots) { bots = +d.bots; document.querySelectorAll('[data-bots]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
  else if ('rules' in d) $('rules').showModal();
  else if (b.id === 'copy') { const said = t => { b.textContent = t; setTimeout(() => { b.textContent = 'Copy'; }, 2000); }; $('link').select(); (navigator.clipboard?.writeText($('link').value) ?? Promise.reject()).then(() => said('Copied'), () => said('Press Ctrl+C')); }
  else if (b.id === 'joinCode') joinCode();
  else if (b.id === 'open') { if (clean($('name').value)) hostWith(openTable()); else askName('Open the table', () => hostWith(openTable())); }
  else if (b.id === 'deal') { const t = openTable(); G = t; for (let i = 0; i < bots; i++) addBot(); hostWith(t); startRound(); }
  else if (b.id === 'resume') hostWith(saved());
  else if (b.id === 'leave') { if (Date.now() - sure < 3000) { b.textContent = 'Leave'; sure = 0; leave(); } else { sure = Date.now(); b.textContent = 'Sure?'; setTimeout(() => b.textContent = 'Leave', 3000); } }
});
soundButtons();
$('name').value = clean(tab.name ?? store('localStorage', 'kunkku-name') ?? '');
function setName(n) { tab.name = n; saveTab(); store('localStorage', 'kunkku-name', n); }
$('name').addEventListener('input', () => setName(clean($('name').value)));

/* ---------- start ---------- */
render();
const back = tab.host && saved0();
function saved0() { const s = store('localStorage', SAVE[tab.mode]); return s?.G?.seats?.[0]?.id === tab.cid ? s.G : null; }
async function connect() {
  let r = null;
  if (!self.claude?.use) r = Direct.room(); // not on a Claude page: connect the browsers directly
  else try { r = await self.claude.use('room'); } catch {}
  if (!r) { room = false; render(); return; }
  await keysReady;
  let started = false;
  const lost = () => { room = false; peers = []; if (view && !G) view = { ...view, lost: true }; render(); };
  r.onPeers(({ peers: list }) => {
    peers = list;
    if (!started) return;
    if (G) hostSync(); else if (tab.want) guestSync();
    if (!view || r.direct) render();
  }, lost);
  await r.presence({ name: myName(), cid: tab.cid, key: myKey }).catch(() => {});
  room = r; started = true;
  if (G) { if (!G.solo) room.open?.(G.id); hostSync(); hostUpdate(); } else if (tab.want) join(tab.want); else render();
}
const invited = () => { const c = location.hash.slice(1).toUpperCase(); if (!self.claude?.use && Direct.isCode(c) && !view && !tab.want) { $('code').value = c; tab.mode = 'online'; note = 'You are invited to a table. Press Join to sit down.'; render(); askJoin(c); } };
if (back) hostWith(back); else invited();
addEventListener('hashchange', invited);
connect();
}
