'use strict';
// Online play for a copy of the game on any website, such as GitHub Pages.
// Browsers talk straight to each other (WebRTC). The free PeerJS service only introduces them: it never sees the game.
// The player who opens the table is the hub. This has the same calls as the live room of a Claude page, plus
// open (host a table), enter (join one) and close, so game.js can use either.
{
const PREFIX = 'kunkku-ja-nekke-', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MAX = 12;
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), n => LETTERS[n % LETTERS.length]).join('');
const isCode = s => new RegExp(`^[${LETTERS}]{6}$`).test(s);
let library;
const load = () => library ||= new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'peerjs.min.js'; s.onload = ok; s.onerror = () => { library = null; no(); }; document.head.append(s);
});

function room() {
  // only the host is told this. It proves that a player who comes back is the same one
  let secret; try { secret = sessionStorage.getItem('kunkku-secret'); } catch {}
  if (!secret) { secret = newCode() + newCode() + newCode(); try { sessionStorage.setItem('kunkku-secret', secret); } catch {} }
  let me = {}, peer = null, run = 0, hosting = false, code = '', again = 0, told = false;
  const links = new Map(), listeners = [];
  const list = () => [{ peer: 'me', by: null, sameTab: true, presence: me }, ...[...links.values()].filter(l => l.presence).map(l => ({ peer: l.id, by: l.by, sameTab: false, presence: l.presence }))];
  const tell = () => { if (told) return; told = true; queueMicrotask(() => { told = false; listeners.forEach(f => f({ peers: list() })); }); };
  const send = c => { if (c.open) try { c.send({ p: me, ...(!hosting && { s: secret }) }); } catch { /* the link is closing */ } };
  const status = s => { if (R.status !== s) { R.status = s; tell(); } };

  function drop(c) { if (links.delete(c)) { tell(); if (!hosting) retry(run, 1000); } try { c.close(); } catch {} }
  function wire(c, id) {
    if (links.size >= MAX) { c.close(); return; }
    links.set(c, { id, by: null, presence: null, last: Date.now() });
    c.on('open', () => { status('ready'); send(c); });
    c.on('data', d => {
      const l = links.get(c); if (!l) return; l.last = Date.now();
      if (!d || typeof d !== 'object' || !d.p || typeof d.p !== 'object' || Array.isArray(d.p)) return;
      l.presence = d.p; l.by = hosting ? String(d.s || '').slice(0, 40) || id : 'host'; tell();
    });
    c.on('close', () => drop(c)); c.on('error', () => drop(c));
  }
  function stop() { run++; clearTimeout(again); const old = peer; peer = null; links.clear(); if (old) setTimeout(() => old.destroy(), 400); } // the pause lets a last message out
  function retry(r, ms) { if (r !== run) return; clearTimeout(again); again = setTimeout(() => { if (r === run) start(); }, ms); }
  async function start() {
    stop(); const r = run; status('linking');
    try { await load(); } catch { status('down'); retry(r, 4000); return; }
    if (r !== run) return;
    const p = peer = hosting ? new Peer(PREFIX + code, self.KUNKKU_PEER) : new Peer(self.KUNKKU_PEER);
    const live = () => r === run && peer === p;
    p.on('open', () => {
      if (!live()) return;
      if (hosting) { status('ready'); return; }
      const c = p.connect(PREFIX + code, { serialization: 'json', reliable: true }); wire(c, 'host');
      setTimeout(() => { if (live() && !c.open) { links.delete(c); retry(r, 0); } }, 12000);
    });
    p.on('connection', c => { if (live() && hosting) wire(c, c.connectionId); else c.close(); });
    p.on('disconnected', () => { if (live()) setTimeout(() => { if (live() && !p.destroyed && p.disconnected) p.reconnect(); }, 2500); }); // open games go on without the service
    p.on('error', e => {
      if (!live()) return;
      if (e.type === 'peer-unavailable') { status('missing'); links.clear(); retry(r, 2500); }
      else if (e.type === 'unavailable-id') retry(r, 2000); // our own code from before a reload is still being freed
      else if (![...links.keys()].some(c => c.open)) { status('down'); retry(r, 4000); }
      else if (p.destroyed) retry(r, 4000);
    });
  }
  setInterval(() => { for (const [c, l] of links) { if (c.open && Date.now() - l.last > 25000) drop(c); else send(c); } }, 5000);
  addEventListener('pagehide', () => peer?.destroy());
  addEventListener('pageshow', e => { if (e.persisted && code) start(); });

  const R = {
    direct: true, wait: 25000, status: 'idle', // idle, linking, ready, missing (no such table) or down (service not reachable)
    async presence(patch) { me = { ...me, ...patch }; for (const k in me) if (me[k] === null) delete me[k]; for (const c of links.keys()) send(c); tell(); },
    onPeers(f) { listeners.push(f); tell(); },
    open(id) { if (hosting && code === id && peer) return; hosting = true; code = id; start(); },
    enter(id) { hosting = false; code = id; start(); },
    close() { code = ''; stop(); status('idle'); },
  };
  return R;
}
globalThis.Direct = { room, newCode, isCode };
}
