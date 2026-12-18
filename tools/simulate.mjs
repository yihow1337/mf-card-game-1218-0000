// A development harness, not part of the game: it imports the rules, the Warden's scorer and the
// screenshot scenarios straight out of game/src/ and plays duels in Node, which is how the balance
// and the scenarios were checked without a browser.
//
//   node tools/simulate.mjs [duels]

import { chooseBestPlay } from '../game/src/ai.js';
import { endTurn, newGame, playCard } from '../game/src/rules.js';
import { makeRng } from '../game/src/rng.js';
import { applyShot } from '../game/src/shots.js';

const duels = Number(process.argv[2] ?? 200);

function playTurn(state, sideKey, rng) {
  let guard = 0;
  while (guard++ < 10) {
    const play = chooseBestPlay(state, rng, sideKey);
    if (!play) break;
    playCard(state, sideKey, play.card.uid, play.lane, {});
  }
  endTurn(state, sideKey, {});
}

let youWins = 0;
let rounds = 0;
let longest = 0;
let fades = 0;
const suitPlays = new Map();

for (let i = 0; i < duels; i++) {
  const state = newGame(`bench-${i}`);
  const rng = makeRng(`bench-${i}-director`);
  let guard = 0;
  while (!state.winner && guard++ < 80) playTurn(state, state.active, rng);
  if (state.winner === 'you') youWins++;
  rounds += state.round;
  longest = Math.max(longest, state.round);
  if (state.you.fade > 0 || state.foe.fade > 0) fades++;
  for (const card of [...state.you.ash, ...state.foe.ash]) {
    suitPlays.set(card.suit, (suitPlays.get(card.suit) ?? 0) + 1);
  }
}

console.log(`duels            ${duels}`);
console.log(`first-player win ${((youWins / duels) * 100).toFixed(1)}%`);
console.log(`mean rounds      ${(rounds / duels).toFixed(1)} (longest ${longest})`);
console.log(`duels reaching Fade ${fades}`);
console.log('ash by suit     ', [...suitPlays].sort().map(([k, v]) => `${k} ${v}`).join('  '));

for (const name of ['title', 'table', 'combo', 'win', 'loss']) {
  const base = newGame('ashfall-307');
  const out = applyShot(base, name);
  const s = out.state;
  const held = (side) => side.board.filter(Boolean).length;
  console.log(
    `shot ${name.padEnd(6)} scene=${out.scene} round=${s.round} active=${s.active} ` +
    `light ${s.you.light}/${s.foe.light} board ${held(s.you)}v${held(s.foe)} hand ${s.you.hand.length} winner=${s.winner ?? '—'}`,
  );
}
