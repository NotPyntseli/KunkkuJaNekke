// The rules of Kunkku. No page code here, so it can be tested on its own.
// A card is a number 0-51: rank = 2..14 (ace is 14), suit = clubs, diamonds, hearts, spades.
'use strict';
{
const RULES = {
  minPlayers: 2,
  maxPlayers: 4,
  swap: 3,             // cards the Nekke and the Kunkku give each other before the next round
};
const TWO_OF_CLUBS = 0, ACE = 14;
const rank = c => Math.floor(c / 4) + 2;
const suit = c => c % 4;
const sorted = a => [...a].sort((x, y) => x - y);

function shuffled(rnd) {
  const d = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

// prev = {kunkku, nekke} as seat numbers, or null in the first round
function deal(n, prev, rnd = Math.random) {
  const d = shuffled(rnd), extra = [];
  // 3 players: 17 each, and the 52nd card goes to whoever starts the round
  while (d.length % n) extra.push(d.splice(d.findIndex(c => c !== TWO_OF_CLUBS), 1)[0]);
  const hands = Array.from({ length: n }, () => []), off = Math.floor(rnd() * n);
  d.forEach((c, i) => hands[(i + off) % n].push(c));
  let swap = null;
  if (prev) {
    const { kunkku, nekke } = prev;
    const up = sorted(hands[nekke]).slice(-RULES.swap), down = sorted(hands[kunkku]).slice(0, RULES.swap);
    hands[nekke] = hands[nekke].filter(c => !up.includes(c)).concat(down);
    hands[kunkku] = hands[kunkku].filter(c => !down.includes(c)).concat(up);
    swap = { kunkku, nekke, up, down };
  }
  const turn = hands.findIndex(x => x.includes(TWO_OF_CLUBS));
  hands[turn].push(...extra);
  const h = hands.map(sorted);
  return {
    hands: h, swap, turn,
    first: true,      // the opening turn, which must be twos
    stack: [],        // every play of the round, oldest first: the cards lying on the table
    pile: null,       // {cards, seat}: what has to be beaten
    old: null,        // the pile that was just cleared
    passes: 0,
    said: h.map(() => null), // what each seat did on this pile: 'pass' or [count, rank]
    finish: [],       // seats in the order they ran out
    over: false,
  };
}

// Why a play is not allowed, or '' if it is. Needs only what every player can see plus their own cards.
function problem(g, hand, cards) {
  if (!cards.length) return 'Pick cards to play.';
  if (new Set(cards).size !== cards.length || !cards.every(c => hand.includes(c))) return 'Those cards are not in your hand.';
  const r = rank(cards[0]);
  if (!cards.every(c => rank(c) === r)) return 'All cards in a turn must have the same number.';
  if (g.first) return cards.includes(TWO_OF_CLUBS) ? '' : 'The first turn must include the 2 of clubs.';
  if (!g.pile) return '';
  if (r <= rank(g.pile.cards[0])) return 'You need a higher card.';
  if (cards.length < g.pile.cards.length) return `You need at least ${g.pile.cards.length} cards of the same number.`;
  return '';
}

// the next seat that still has cards
const next = (g, s) => { const n = g.hands.length; for (let i = 1; i <= n; i++) if (g.hands[(s + i) % n].length) return (s + i) % n; return s; };
const leadAfter = (g, s) => g.hands[s].length ? s : next(g, s);

function clear(g) {
  g.old = g.pile; g.pile = null; g.passes = 0;
  g.turn = leadAfter(g, g.old.seat);
}

const others = g => g.hands.filter((h, i) => h.length && i !== g.pile.seat).length;

function play(g, seat, cards) {
  if (g.over || seat !== g.turn || problem(g, g.hands[seat], cards)) return false;
  if (!g.pile) g.said = g.said.map(() => null);
  g.hands[seat] = g.hands[seat].filter(c => !cards.includes(c));
  g.pile = { cards: sorted(cards), seat };
  (g.stack ||= []).push(g.pile.cards);
  g.said[seat] = [cards.length, rank(cards[0])];
  g.old = null; g.first = false; g.passes = 0;
  if (!g.hands[seat].length) g.finish.push(seat);
  const left = g.hands.map((h, i) => h.length ? i : -1).filter(i => i >= 0);
  if (left.length === 1) { g.finish.push(left[0]); g.over = true; g.turn = -1; }
  else if (rank(cards[0]) === ACE) clear(g);
  else g.turn = next(g, seat);
  return true;
}

function pass(g, seat) {
  if (g.over || seat !== g.turn || !g.pile) return false;
  g.said[seat] = 'pass'; g.passes++;
  if (g.passes >= others(g)) clear(g); else g.turn = next(g, seat);
  return true;
}

function groups(hand) {
  const m = new Map();
  for (const c of sorted(hand)) m.set(rank(c), [...(m.get(rank(c)) || []), c]);
  return [...m.values()];
}
const options = (g, hand) => groups(hand).filter(x => !problem(g, hand, x));

// Nothing in this seat's hand can be played. Against bots the turn then passes by itself; with friends only when short().
const stuck = (g, seat) => !g.over && !!g.pile && !options(g, g.hands[seat]).length;

// More cards were played than this seat has left, so it cannot answer. Everyone can see that from the card counts.
const short = (g, seat) => !g.over && !!g.pile && g.pile.cards.length > g.hands[seat].length;

// The bots: always the least valuable cards that work, and no more of them than needed.
// When they start a pile they put down everything they have of their lowest number. null = pass.
function computer(g, seat) {
  const low = options(g, g.hands[seat])[0];
  if (!low) return null;
  return g.pile && low.length < g.hands[seat].length ? low.slice(0, g.pile.cards.length) : low;
}

globalThis.Kunkku = { RULES, TWO_OF_CLUBS, ACE, rank, suit, sorted, deal, problem, play, pass, options, stuck, short, computer };
}
