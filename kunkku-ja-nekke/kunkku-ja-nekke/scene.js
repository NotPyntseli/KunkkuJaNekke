'use strict';
// The animated city behind the menu: a king, his citizens and the Nekke as a court jester with a wobbling pile of cards.
{
const rows = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; // same city every time
function houses(base, min, max, w, fill, lit) {
  let out = '', x = -20;
  while (x < 1220) {
    const b = w * (.7 + rnd() * .7), h = min + rnd() * (max - min), top = base - h, k = Math.floor(rnd() * 4);
    const roof = [`<path d="M${x - 5} ${top}l${b / 2 + 5}-${b * .5} ${b / 2 + 5} ${b * .5}z"/>`, `<path d="M${x + b * .3} ${top}v-26h${b * .4}v26z"/>`, `<path d="M${x} ${top}q${b / 2}-${b * .7} ${b} 0z"/><path d="M${x + b / 2 - 1.5} ${top - b * .35 - 22}h3v24h-3z"/>`, ''][k];
    let win = '';
    for (let y = top + 16; y < base - 24; y += 30) for (let wx = x + 11; wx < x + b - 16; wx += 24) if (rnd() < lit) win += `<rect x="${wx.toFixed(0)}" y="${y.toFixed(0)}" width="10" height="15" rx="2"${rnd() < .22 ? ` class="tw" style="animation-delay:-${(rnd() * 7).toFixed(1)}s"` : ''}/>`;
    out += `<g fill="${fill}"><path d="M${x} ${top}h${b}V${base}h-${b}z"/>${roof}</g><g fill="#ffcf6b">${win}</g>`;
    x += b + 1;
  }
  return out;
}
const flag = (x, y, c) => `<path d="M${x} ${y}v-46" stroke="#3a0918" stroke-width="4"/><path class="flag" d="M${x} ${y - 46}q14-8 26 0t26 0v22q-14 8-26 0t-26 0z" fill="${c}"/>`;
const castle = `<g fill="#8d2a50"><path d="M560 560V330h34v-26h22v26h28v-26h22v26h28v-26h22v26h34v230z"/><path d="M536 560V270h64v290zM710 560V270h64v290z"/></g><path d="M528 272l40-74 40 74zM702 272l40-74 40 74z" fill="#c4456a"/><path d="M628 560v-70q27-46 54 0v70z" fill="#4d0c21"/><g fill="#ffcf6b"><path d="M560 330q8-16 16 0v24h-16zM734 330q8-16 16 0v24h-16z"/><path class="tw" d="M620 400q8-16 16 0v24h-16zM672 400q8-16 16 0v24h-16z"/></g>${flag(568, 200, '#ffcf33')}${flag(742, 200, '#ffcf33')}`;

const face = (mouth, brow = '') => `<path d="M-7 15h14v14h-14z" fill="#dd9d76"/><ellipse rx="20" ry="21" fill="#f7c7a3"/><path d="M0-21a20 21 0 0 0 0 42q-13-6-12-21t12-21z" fill="#0001"/><g class="ey"><circle cx="-7" r="2.500" fill="#2b1020"/><circle cx="8" r="2.500" fill="#2b1020"/></g>${brow}<path d="${mouth}" stroke="#8a2a33" stroke-width="2.200" fill="none" stroke-linecap="round"/>`;
const SMILE = 'M-8 9q8 8 16 0';
const HATS = {
  cap: '<path d="M-21-11q1-16 21-16t21 16q-21-7-42 0z" fill="#3c6e91"/><path d="M0-16q16 0 27 7-13 1-27-3z" fill="#28506d"/>',
  scarf: '<path d="M-22 4q-4-30 22-30t22 30q-4-20-22-20t-22 20z" fill="#e85d8f"/>',
  straw: '<ellipse cy="-13" rx="32" ry="6" fill="#e0b04a"/><path d="M-17-14q2-18 17-18t17 18z" fill="#f0c766"/>',
  hair: '<path d="M-20-8q0-19 20-19t20 19q-8-9-20-9t-20 9z" fill="#5a2f17"/>',
};
// a citizen, feet at 0,0, about 150 tall
const citizen = (coat, hat, legs = '#2b1020', arm = '') => `<g class="leg a"><path d="M-14-40h12V0h-16z" fill="${legs}"/></g><g class="leg b"><path d="M2-40h12L18 0H2z" fill="${legs}"/></g><path d="M-24-34q-4-62 24-62t24 62z" fill="${coat}"/><path d="M-24-34q-4-62 24-62-14 20-12 62z" fill="#0002"/>${arm || `<path d="M-19-82q-12 18-9 38M19-82q12 18 9 38" stroke="${coat}" stroke-width="10" stroke-linecap="round" fill="none"/>`}<g transform="translate(0-114)"><g class="nod">${face(SMILE)}${HATS[hat]}</g></g>`;
const cheer = coat => `<g class="wave"><path d="M18-80q22-14 24-46" stroke="${coat}" stroke-width="10" stroke-linecap="round" fill="none"/><circle cx="42" cy="-130" r="7" fill="#f7c7a3"/></g><path d="M-19-82q-12 18-9 38" stroke="${coat}" stroke-width="10" stroke-linecap="round" fill="none"/>`;
const at = (x, y, s, g, cls = '', d = 0) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="${cls}" style="animation-delay:-${d}s">${g}</g></g>`;

const king = `<path class="cape" d="M-30-150Q-84-70-92-2H70Q74-80 30-150z" fill="#cf1436"/><path d="M-94-10h166v12H-94z" fill="#fff"/><g fill="#2b1020">${rows(7, i => `<circle cx="${-82 + i * 24}" cy="-4" r="2.600"/>`)}</g>
<path d="M-22-46h18V0h-24zM4-46h18L28 0H4z" fill="#3b2a6b"/><path d="M-34-40q-6-112 34-112t34 112z" fill="#5a3fa0"/><path d="M-34-40q-6-112 34-112-20 40-18 112z" fill="#0002"/><path d="M-36-72h72v12h-72z" fill="#ffcf33"/><path d="M-26-148q26 26 52 0l5 14q-31 28-62 0z" fill="#fff"/>
<path d="M-28-134q-30 26-24 62" stroke="#5a3fa0" stroke-width="16" stroke-linecap="round" fill="none"/><path d="M-52-150V-4" stroke="#ffcf33" stroke-width="6" stroke-linecap="round"/><circle cx="-52" cy="-156" r="10" fill="#ffcf33"/><circle cx="-52" cy="-156" r="4" fill="#cf1436"/><circle cx="-52" cy="-72" r="9" fill="#f7c7a3"/>
<g class="wave slow"><path d="M28-134q34 2 42-42" stroke="#5a3fa0" stroke-width="16" stroke-linecap="round" fill="none"/><circle cx="71" cy="-184" r="10" fill="#f7c7a3"/></g>
<g transform="translate(0-178) scale(1.35)"><g class="nod">${face(SMILE)}<path d="M-20 0q0 32 20 36 20-4 20-36-4 9-11 8-9-4-18 0-7 1-11-8z" fill="#f3ece2"/><path d="${'M-5 12q5 4 10 0'}" stroke="#a33" stroke-width="2" fill="none"/><path d="M-20-10V-32l11 10 9-13 9 13 11-10v22q-20-6-40 0z" fill="#ffcf33" stroke="#b97a00" stroke-width="1.500"/><circle cy="-18" r="3" fill="#cf1436"/></g></g>`;
const mini = (i, s, red) => `<g class="pile" style="animation-delay:-${(i * .13).toFixed(2)}s"><g transform="translate(${[0, 5, -4, 3, -6, 4, -2][i]} ${-i * 13}) rotate(${[2, -4, 5, -3, 4, -6, 3][i]})"><rect x="-30" y="-12" width="60" height="12" rx="3" fill="#fffdf7" stroke="#2b102066"/><text x="-22" y="-2.500" font-size="10" font-weight="800" fill="${red ? '#cf1436' : '#2b1020'}">${s}\uFE0E</text></g>`;
const jester = `<path d="M-14-40h12V-2h-14z" fill="#2f9bd0"/><path d="M2-40h12l2 38H2z" fill="#ffcf33"/><path d="M-20 0q-10-14-22-8 4 12 22 10zM18 0q10-14 22-8-4 12-22 10z" fill="#7a3fa0"/><path d="M-24-34q-4-62 24-62v62z" fill="#ffcf33"/><path d="M24-34q4-62-24-62v62z" fill="#2f9bd0"/><path d="M-22-92l8 14 7-12 7 14 7-14 7 12 8-14z" fill="#fff"/>
<g transform="translate(0-114)"><g class="nod">${face('M-7 12q7-5 14 0', '<path d="M-12-7l7-3M13-7l-7-3" stroke="#7a4a30" stroke-width="2" stroke-linecap="round"/>')}<path d="M-21-7Q-46-30-40 6q10-14 19-13zM21-7Q46-30 40 6 30-8 21-7z" fill="#7a3fa0"/><path d="M-21-7q2-22 21-22t21 22q-21-8-42 0z" fill="#e85d8f"/><circle cx="-40" cy="8" r="4.500" fill="#ffcf33"/><circle cx="40" cy="8" r="4.500" fill="#ffcf33"/></g></g>
<path d="M-20-82q-30-20-24-62" stroke="#ffcf33" stroke-width="10" stroke-linecap="round" fill="none"/><path d="M20-82q30-20 24-62" stroke="#2f9bd0" stroke-width="10" stroke-linecap="round" fill="none"/><path d="M-50-150h100v6h-100z" fill="#c9cdd6"/><circle cx="-43" cy="-146" r="7" fill="#f7c7a3"/><circle cx="43" cy="-146" r="7" fill="#f7c7a3"/>
<g transform="translate(0-150)">${rows(7, i => mini(i, '♥♣♦♠♥♠♦'[i], i % 2 === 0))}${'</g>'.repeat(7)}</g>`;
const cloud = (x, y, s, d) => `<g class="cloud" style="animation-duration:${d}s;animation-delay:-${(d * x / 1200).toFixed(0)}s"><path transform="translate(0 ${y}) scale(${s})" d="M0 0q-4-20 18-20 8-22 32-16 20-14 34 6 24-4 26 16 14 2 12 14z" fill="#ffd9b0" opacity=".55"/></g>`;

document.getElementById('scene').innerHTML = `<svg viewBox="0 0 1200 760" preserveAspectRatio="xMinYMax slice">
<defs><linearGradient id="sky" x2="0" y2="1"><stop offset="0" stop-color="#7b1836"/><stop offset=".45" stop-color="#d4486a"/><stop offset=".8" stop-color="#f7ae6c"/></linearGradient></defs>
<path d="M0 0h1200v760H0z" fill="url(#sky)"/><circle cx="330" cy="330" r="92" fill="#ffdf8f"/>
${cloud(120, 130, 1.3, 95)}${cloud(620, 210, .9, 130)}${cloud(980, 80, 1.1, 110)}
${houses(580, 90, 230, 66, '#b9476a', .25)}${castle}${houses(600, 60, 170, 84, '#7b1f45', .5)}
<path d="M0 596h1200v164H0z" fill="#5a1230"/><path d="M0 596h1200v10H0z" fill="#9c3a58"/><path d="M0 660h1200v100H0z" fill="#3a0918"/><g fill="#ffffff14">${rows(16, i => `<path d="M${i * 80 - 10} 706h44v7h-44z"/>`)}</g>
<g class="stroll">${at(0, 640, .55, citizen('#2f9bd0', 'cap'), 'step')}${at(70, 644, .52, citizen('#8b5fd6', 'scarf'), 'step', .3)}</g><g class="stroll back">${at(0, 646, .58, citizen('#f08a24', 'straw'), 'step', .2)}</g>
${at(430, 716, .98, citizen('#f08a24', 'straw', '#2b1020', cheer('#f08a24')), 'hop', .2)}${at(500, 734, 1.02, citizen('#2f9bd0', 'hair', '#2b1020', cheer('#2f9bd0')), 'hop', .7)}
${at(300, 730, 1.22, king)}${at(118, 734, 1.12, jester, 'totter')}
</svg>`;
}
