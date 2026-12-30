require('../rules.js'); const K=Kunkku, A=require('assert');
const mk=(hands,o={})=>({hands,swap:null,turn:0,first:false,pile:null,old:null,passes:0,said:hands.map(()=>null),finish:[],over:false,...o});
const c=(r,s=0)=>(r-2)*4+s;
// deals
for(const n of[2,3,4]){const g=K.deal(n,null);A.equal(g.hands.flat().length,52);g.hands.forEach((h,i)=>A.equal(h.length,Math.floor(52/n)+(n===3&&i===g.turn?1:0)));A(g.hands[g.turn].includes(0));}
for(let i=0;i<300;i++){const g=K.deal(3,{kunkku:0,nekke:2});A.equal(g.hands[g.turn].length,18);A(g.hands[g.turn].includes(0));A.equal(new Set(g.hands.flat()).size,52)}
// opening: must include 2 clubs, may include all twos
let g=mk([[0,1,2,20],[c(3),c(9)]],{first:true});A(!K.play(g,0,[1]));A(!K.play(g,0,[0,20]));A(!K.pass(g,0));A(K.play(g,0,[0,1,2]));A.equal(g.turn,1);
// higher + at least as many
g=mk([[c(5),c(5,1),c(13)],[c(6),c(7),c(7,1),c(7,2),c(5,2),c(5,3)],[c(9),c(8),c(8,1)]]);
K.play(g,0,[c(5),c(5,1)]);A(!K.play(g,2,[c(8),c(8,1)]));A(!K.play(g,1,[c(6)]));A(!K.play(g,1,[c(5,2),c(5,3)]));A(K.play(g,1,[c(7),c(7,1),c(7,2)]));A(!K.play(g,2,[c(8),c(8,1)]));
// everyone passes -> last player leads
A(K.pass(g,2));A(K.pass(g,0));A.equal(g.turn,1);A.equal(g.pile,null);A(!K.pass(g,1));A(K.play(g,1,[c(5,2)]));
// a pass does not lock you out
g=mk([[c(3),c(9),c(10)],[c(4),c(8)],[c(5),c(12)]]);K.play(g,0,[c(3)]);K.pass(g,1);K.play(g,2,[c(5)]);K.pass(g,0);A.equal(g.turn,1);A(K.play(g,1,[c(8)]));
// ace keeps the turn; ace as last card gives lead to next
g=mk([[c(14),c(3)],[c(4),c(5)],[c(6),c(7)]]);K.play(g,0,[c(14)]);A.equal(g.turn,0);A.equal(g.pile,null);
g=mk([[c(14)],[c(4),c(5)],[c(6),c(7)]]);K.play(g,0,[c(14)]);A.equal(g.turn,1);A.deepEqual(g.finish,[0]);
// out on a non-ace: others may still beat, else next leads
g=mk([[c(9)],[c(4),c(5)],[c(6),c(7)]]);K.play(g,0,[c(9)]);K.pass(g,1);A(g.pile);K.pass(g,2);A.equal(g.turn,1);A(!g.pile);
// swap
g=K.deal(4,{kunkku:2,nekke:1});A.equal(g.swap.up.length,3);A(g.swap.up.every(x=>g.hands[2].includes(x)));A(g.swap.down.every(x=>g.hands[1].includes(x)));A(g.hands.every(h=>h.length===13));
A(Math.min(...g.swap.up)>=Math.max(...g.hands[1].filter(x=>!g.swap.down.includes(x))));A(Math.max(...g.swap.down)<=Math.min(...g.hands[2].filter(x=>!g.swap.up.includes(x))));
// bots: lowest that works, no more than needed; whole lowest set when starting
g=mk([[c(6)],[c(5),c(7),c(7,1),c(14)]],{turn:1,pile:{cards:[c(6)],seat:0}});A.deepEqual(K.computer(g,1),[c(7)]);
g=mk([[c(6)],[c(5),c(5,1),c(14)]],{turn:1});A.deepEqual(K.computer(g,1),[c(5),c(5,1)]);
g=mk([[c(6)],[c(5),c(6,1)]],{turn:1,pile:{cards:[c(9)],seat:0}});A(K.stuck(g,1));A.equal(K.computer(g,1),null);
// full games
let max=0;for(let i=0;i<6000;i++){const n=2+i%3;let prev=null;for(let r=0;r<2;r++){g=K.deal(n,prev);let t=0;while(!g.over){A(++t<2000);const s=g.turn;A(g.hands[s].length);const m=Math.random()<.2&&g.pile?null:K.computer(g,s);A(m?K.play(g,s,m):K.pass(g,s))}max=Math.max(max,t);A.equal(new Set(g.finish).size,n);A.equal(g.stack.flat().length+g.hands.flat().length,52);A.equal(g.hands[g.finish[n-1]].length>0,true);prev={kunkku:g.finish[0],nekke:g.finish[n-1]}}}
console.log('ok; longest game',max,'turns');
