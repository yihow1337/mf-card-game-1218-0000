// The Hollow Warden. It scores every legal (sigil, lane) pair it can afford and takes the best one,
// then scores again with what Lumen is left, so its turn reads as a sequence of understandable
// decisions rather than a shuffle. Every term below is something a player can see on the table —
// the trade in the lane, the lane's attunement, a Resonance, lethal on your Light — which is what
// makes the Warden readable, and so counterable.

import { SUITS } from './cards.js';
import { resonates } from './abilities.js';
import { LANES, costIn, legalPlays } from './rules.js';

/** What the sigil already facing this lane would do to a newcomer, and the newcomer to it. */
function tradeScore(card, lane, me, them) {
  const def = card.def;
  const facing = them.board[lane];
  const mine = me.board;
  let score = 0;
  if (!facing) {
    // An open lane is damage straight to Light, but only once the sigil wakes.
    score += def.power * (def.keys.includes('swift') ? 1.5 : 1.0);
    if (def.power >= them.light) score += 60;
  } else {
    const theirs = facing;
    const myHit = def.keys.includes('swift') ? def.power : def.power;
    const kills = myHit - (theirs.keys.has('bulwark') ? 1 : 0) >= theirs.ward;
    const dies = theirs.power - (def.keys.includes('bulwark') ? 1 : 0) >= def.ward;
    if (kills) score += 3 + theirs.def.cost * 1.4;
    if (dies) score -= 1.5 + def.cost * 1.1;
    if (!dies && !kills) score += 0.8;
    // A fat blocker in front of a big threat is worth a lot of Light.
    score += Math.min(theirs.power, def.ward) * 0.55;
  }
  // Crowding the same lane as an ally is worth nothing; spreading pressure is.
  score += mine.filter(Boolean).length < 2 ? 0.6 : 0;
  return score;
}

/** The worth of a card's scripted lines, judged against the board it would land on. */
function hookScore(card, lane, state, me, them) {
  const def = card.def;
  const facing = them.board[lane];
  const enemies = them.board.filter(Boolean);
  let score = 0;
  const value = (steps, weight) => {
    for (const step of steps) {
      if (step.k === 'scorch') {
        if (facing) score += weight * (step.n >= facing.ward ? step.n + 2.5 : step.n * 1.2);
        else score += weight * step.n * 1.3;
      } else if (step.k === 'volley') score += weight * step.n * (1.1 * enemies.length + (enemies.some((e) => e.ward <= step.n) ? 2 : 0));
      else if (step.k === 'draw') score += weight * 1.8 * step.n;
      else if (step.k === 'mend') score += weight * step.n * (me.light < 10 ? 1.4 : 0.5);
      else if (step.k === 'ward') score += weight * step.n * 0.7;
      else if (step.k === 'empower' || step.k === 'empowerSuit') score += weight * step.n * 0.9;
      else if (step.k === 'blessWard') score += weight * 0.8;
      else if (step.k === 'drift') score += facing && facing.def.cost <= step.max ? weight * (2 + facing.def.cost * 1.5) : 0;
      else if (step.k === 'gust') score += facing ? weight * 1.4 : 0;
      else if (step.k === 'lumen') score += weight * 1.3;
      else if (step.k === 'echoStrike') score += weight * (facing ? def.power * 0.7 : def.power * 1.2);
    }
  };
  value(def.play, 1);
  if (state.attune[lane] === def.suit) {
    score += 1.6;
    value(def.attune, 1);
  }
  if (resonates(me.board, lane, def.suit)) value(def.resonance, 1.1);
  if (def.keys.includes('bulwark')) score += 1.1;
  if (def.keys.includes('anchor')) score += 0.9;
  if (def.keys.includes('pierce')) score += 0.7;
  if (def.keys.includes('ignite')) score += 0.6;
  return score;
}

/** The whole worth of one play, for whichever side is weighing it. */
export function scorePlay(state, play, rng, sideKey = 'foe') {
  const me = state[sideKey];
  const them = state[sideKey === 'foe' ? 'you' : 'foe'];
  const { card, lane } = play;
  const cost = costIn(state, card, lane);
  const pressed = me.light <= 9;
  let score = tradeScore(card, lane, me, them) + hookScore(card, lane, state, me, them);
  score += (card.def.power + card.def.ward) * 0.32;
  score -= cost * 0.85;
  if (cost < card.def.cost) score += 1.4;
  if (pressed) score += (card.def.ward + (card.def.keys.includes('bulwark') ? 2 : 0)) * 0.5;
  score += rng.float() * 0.7;
  return score;
}

/**
 * The best play a side can afford now, or null when nothing is worth the Lumen. The Warden calls
 * this on its turn; the screenshot scenarios call it for both sides to play a duel out.
 */
export function chooseBestPlay(state, rng, sideKey = 'foe') {
  const plays = legalPlays(state, sideKey);
  if (plays.length === 0) return null;
  let best = null;
  for (const play of plays) {
    const score = scorePlay(state, play, rng, sideKey);
    if (!best || score > best.score) best = { ...play, score };
  }
  if (!best || best.score < 0.4) return null;
  return best;
}

/** One line of what the Warden is thinking, for the battle log. */
export function wardenThought(state, play) {
  const suit = SUITS[play.card.def.suit].name;
  if (state.you.board[play.lane]) return `The Warden answers lane ${play.lane + 1}.`;
  if (state.attune[play.lane] === play.card.def.suit) return `The Warden leans into the ${suit} lane.`;
  if (resonates(state.foe.board, play.lane, play.card.def.suit)) return `The Warden hums a ${suit} chord.`;
  const open = state.foe.board.reduce((n, s, i) => n + (!state.you.board[i] && s ? s.power : 0), 0);
  if (open >= state.you.light) return 'The Warden reaches for your Light.';
  return `The Warden sets a sigil in lane ${play.lane + 1}.`;
}

/** How long the Warden lingers over a choice, so its turn has a readable rhythm. */
export function thinkingTime(state, index) {
  const crowd = state.foe.board.filter(Boolean).length;
  return 0.42 + index * 0.05 + crowd * 0.04;
}

export { LANES };
