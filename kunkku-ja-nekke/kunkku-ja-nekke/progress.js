'use strict';
// Achievements, and the counts behind them.
{
const $ = id => document.getElementById(id);
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
// id, name, what to do and, for those counted over many rounds, when it is done
const AWARDS = [
  ['round1', 'First hand', 'Finish a round', s => s.rounds >= 1], ['round10', 'Regular', 'Finish 10 rounds', s => s.rounds >= 10], ['round50', 'Part of the furniture', 'Finish 50 rounds', s => s.rounds >= 50],
  ['win1', 'Long live the Kunkku', 'Win a round', s => s.wins >= 1], ['win5', 'Royal habit', 'Win 5 rounds', s => s.wins >= 5], ['win25', 'Dynasty', 'Win 25 rounds', s => s.wins >= 25],
  ['streak3', 'Three crowns', 'Win 3 rounds in a row', s => s.best >= 3], ['nekke', 'It happens', 'Be the Nekke', s => s.nekke >= 1],
  ['rise', 'Rags to riches', 'Win the round after being the Nekke'], ['full', 'Full table', 'Win against 3 opponents'],
  ['triple', 'Three of a kind', 'Play 3 cards in one turn'], ['four', 'Whole family', 'Play 4 cards in one turn'], ['aces', 'Double ace', 'Play 2 or more aces in one turn'],
  ['aceout', 'Ace up the sleeve', 'Go out with an ace'], ['twos', 'Two by two', 'Start a round with 3 or more twos'], ['nopass', 'Never back down', 'Win without passing'],
  ['crush', 'No mercy', 'Win while the Nekke still has 8 or more cards'], ['online', 'Good company', 'Finish a round with friends'],
];

/* ---------- saved progress ---------- */
const KEY = 'kunkku-progress', num = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
function tidy(o) { // saved data is only data: keep what makes sense
  o = o && typeof o === 'object' ? o : {};
  const st = o.stats || {}, stats = {}; for (const k of ['rounds', 'wins', 'nekke', 'streak', 'best']) stats[k] = num(st[k]);
  stats.lastRole = String(st.lastRole || '');
  const list = (a, max) => (Array.isArray(a) ? a : []).filter(x => typeof x === 'string').slice(-max);
  return { rev: num(o.rev), stats, done: list(o.done, 60).filter(id => AWARDS.some(a => a[0] === id)), seen: list(o.seen, 12), passed: String(o.passed || '') };
}
const local = v => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
let P = tidy(local()), doc = null, dirty = false, busy = false;
function change(f) { // every change goes through here
  const l = tidy(local()); if (l.rev > P.rev) P = l; // another tab may have played on
  f(P); P.rev++; local(P); dirty = true; upload(); show();
}
async function upload() {
  if (!doc || busy || !dirty) return;
  busy = true; dirty = false;
  try { await doc.set(JSON.parse(JSON.stringify(P))); } catch (e) { if (e?.code === 'unavailable') { dirty = true; setTimeout(upload, 5000 + Math.random() * 3000); } else doc = null; }
  busy = false; if (dirty && doc) setTimeout(upload, 800);
}
async function connect() { // keep a private copy with the account, so progress follows the player to other devices
  try {
    const [db, user] = await Promise.all([self.claude?.use('db'), self.claude?.use('user')]), id = await user?.id();
    if (!db || !id) return;
    const d = db.doc(`data/users/${id}/progress`), snap = await d.get();
    const there = snap.exists ? tidy(snap.data()) : null;
    doc = d;
    if (there && there.rev > P.rev) { P = there; local(P); show(); } else if (P.rev > (there?.rev || 0)) { dirty = true; upload(); }
  } catch { /* the copy in this browser still works */ }
}

/* ---------- earning ---------- */
function toast(head, text) {
  const t = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
  b.textContent = head; s.textContent = text; t.append(b, s); const box = $('toasts'); box.append(t); while (box.children.length > 2) box.firstChild.remove();
  try { box.hidePopover(); box.showPopover(); } catch { /* older browser: shown in the page */ } // back on top of any open dialog
  setTimeout(() => { t.remove(); if (!box.children.length) try { box.hidePopover(); } catch {} }, 3500);
}
function award(p, id) {
  const a = AWARDS.find(a => a[0] === id); if (p.done.includes(id)) return;
  p.done.push(id); toast(`Achievement: ${a[1]}`, `${a[2]}.`);
}
const totals = p => AWARDS.forEach(a => a[3]?.(p.stats) && award(p, a[0]));
// Called with every new view of a game in any mode.
function watch(v, mode) {
  if (v.lost || v.phase === 'wait') return;
  const key = v.id + ':' + v.round;
  if (v.phase === 'play') {
    if (v.said?.[v.me] === 'pass' && P.passed !== key) change(p => { p.passed = key; });
    return;
  }
  if (P.seen.includes(key)) return;
  const role = v.seats[v.me].role, win = role === 'Kunkku', nekke = v.seats[v.finish.at(-1)];
  change(p => {
    if (p.seen.includes(key)) return;
    p.seen = [...p.seen, key].slice(-12);
    const s = p.stats;
    s.rounds++;
    if (win) { s.wins++; s.streak++; s.best = Math.max(s.best, s.streak); } else s.streak = 0;
    if (role === 'Nekke') s.nekke++;
    if (win) {
      if (s.lastRole === 'Nekke') award(p, 'rise');
      if (v.seats.length === 4) award(p, 'full');
      if (p.passed !== key) award(p, 'nopass');
      if (nekke && nekke.n >= 8) award(p, 'crush');
    }
    if (mode === 'online' && v.seats.filter(x => !x.bot).length > 1) award(p, 'online');
    s.lastRole = role; totals(p);
  });
}
// Called when the player's own cards are accepted.
function played(cards, first, handSize) {
  const r = Kunkku.rank(cards[0]), n = cards.length, won = [];
  if (n >= 3) won.push('triple'); if (n === 4) won.push('four');
  if (r === Kunkku.ACE && n >= 2) won.push('aces'); if (r === Kunkku.ACE && n === handSize) won.push('aceout');
  if (first && n >= 3) won.push('twos');
  if (won.some(id => !P.done.includes(id))) change(p => won.forEach(id => award(p, id)));
}
const put = (el, html) => { if (el._h !== html) el.innerHTML = el._h = html; };
function show() {
  for (const e of document.querySelectorAll('[data-done]')) e.textContent = `${P.done.length}/${AWARDS.length}`;
  if ($('awards').open) put($('awardList'), AWARDS.map(([id, name, text]) => { const d = P.done.includes(id); return `<li class="${d ? 'done' : ''}"><span class="medal">${icon(d ? '<path d="M5 12l5 5 9-10"/>' : '<path d="M7 4h10v5a5 5 0 0 1-10 0zM12 14v5M8 20h8M7 6H4c0 3 1 4 3 4M17 6h3c0 3-1 4-3 4"/>')}</span><div><b>${name}</b><span>${text}</span></div>${d ? '<em>Done</em>' : ''}</li>`; }).join(''));
}
document.addEventListener('click', e => { if (e.target.closest('[data-open]')) { $('awards').showModal(); show(); } });

globalThis.Progress = { watch, played, state: () => P };
show(); connect();
}
