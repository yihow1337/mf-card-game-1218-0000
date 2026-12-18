// Screenshot scenarios. Opening the game with "?shot=table" (and an optional "&seed=") puts the
// table into one named position so the same picture can be taken again at any time. Nothing here
// invents a board: each scenario plays a real duel through the real rules, with the Warden's own
// scorer driving both sides, and stops where the picture wants it. The duel record on the win and
// loss screens is therefore a record of a duel that was really played.

import { chooseBestPlay } from './ai.js';
import { endTurn, newGame, playCard, pushLog } from './rules.js';
import { makeRng } from './rng.js';

const SHOTS = new Set(['title', 'table', 'combo', 'win', 'loss']);

/** Read the scenario out of the page's query string, if there is one. */
export function shotFromQuery(search) {
  const params = new URLSearchParams(search ?? '');
  const name = params.get('shot');
  if (!name || !SHOTS.has(name)) return null;
  return { name, seed: params.get('seed') ?? 'ashfall-307' };
}

/** One side plays out its whole turn, then strikes and passes. */
function playTurn(state, sideKey, rng, hold = 0) {
  let guard = 0;
  while (guard++ < 10) {
    const play = chooseBestPlay(state, rng, sideKey);
    if (!play || play.score < hold) break;
    playCard(state, sideKey, play.card.uid, play.lane, {});
  }
  endTurn(state, sideKey, {});
}

/**
 * Play a duel from a seed until `stop` says so, or until it is decided. `hold` makes a side keep
 * the cards it has no strong use for, which is both better play and a fuller hand to photograph.
 */
function playDuel(seedText, stop, hold = 0) {
  const state = newGame(seedText);
  const rng = makeRng(`${seedText}-director`);
  let guard = 0;
  while (!state.winner && guard++ < 60) {
    if (stop && stop(state)) break;
    playTurn(state, state.active, rng, state.active === 'you' ? hold : 0);
  }
  return state;
}

/** How well a position would photograph: full rows, cards in hand, Light spent on both sides. */
function photogenic(state) {
  const held = (side) => side.board.filter(Boolean).length;
  const mine = held(state.you);
  const theirs = held(state.foe);
  let score = Math.min(mine, 3) * 3 + Math.min(theirs, 3) * 3;
  score += Math.min(state.you.hand.length, 6) * 1.6;
  score += state.you.light < state.you.lightMax ? 2 : 0;
  score += state.foe.light < state.foe.lightMax ? 2 : 0;
  if (state.you.light < 6 || state.foe.light < 6) score -= 4;
  if (mine === 0 || theirs === 0) score -= 12;
  return score;
}

/** Search seeds for the best-looking position a stop condition can reach. */
function searchPosition(prefix, round, extra) {
  let best = null;
  for (let i = 0; i < 48; i++) {
    const seed = `${prefix}-${i}`;
    const state = playDuel(
      seed,
      (s) => s.active === 'you' && s.round >= round && s.you.board.filter(Boolean).length >= 2 && s.foe.board.filter(Boolean).length >= 2,
      1.3,
    );
    if (state.winner || state.active !== 'you' || state.round < round) continue;
    const score = photogenic(state) + (extra ? extra(state) : 0);
    if (!best || score > best.score) best = { state, score };
  }
  return best?.state ?? playDuel(`${prefix}-0`, (s) => s.round >= round, 1.3);
}

/** Search seeds until a duel ends the way the picture needs it to, and ends well fought. */
function duelEndingIn(winner) {
  let best = null;
  for (let i = 0; i < 90; i++) {
    const state = playDuel(`emberglass-${i}`, null, 1.1);
    if (state.winner !== winner) continue;
    const stats = state.stats[winner];
    const score = stats.resonance * 3 + stats.attuned * 2 + Math.min(state.round, 10) + stats.set;
    if (!best || score > best.score) best = { state, score };
    if (best.score > 26) break;
  }
  return best?.state ?? playDuel('emberglass-0', null, 1.1);
}

/** The most interesting legal play in hand: one that both attunes its lane and rings a Resonance. */
function showcasePlay(state) {
  let best = null;
  for (const card of state.you.hand) {
    for (let lane = 0; lane < 4; lane++) {
      if (state.you.board[lane]) continue;
      if (card.def.cost - (state.attune[lane] === card.suit ? 1 : 0) > state.you.lumen) continue;
      const attuned = state.attune[lane] === card.suit;
      const rings = [lane - 1, lane + 1].some((i) => state.you.board[i] && state.you.board[i].suit === card.suit);
      const score = (attuned ? 2 : 0) + (rings && card.def.resonance.length > 0 ? 3 : 0) + card.def.cost * 0.1;
      if (!best || score > best.score) best = { card, lane, score };
    }
  }
  return best;
}

/**
 * Build the position a named screenshot wants. Returns the state to show, the scene to show it in,
 * any UI state the picture needs, and an optional `live` beat to run with the real effects so the
 * picture catches the game in motion.
 */
export function applyShot(state, name, fx) {
  if (name === 'title') return { state, scene: 'title' };

  if (name === 'table') {
    const built = searchPosition('tidespire', 4);
    pushLog(built, 'Your turn. Read the lanes, then set a sigil.');
    return { state: built, scene: 'duel', ui: { selectedIndex: -1, targetLane: null } };
  }

  if (name === 'combo') {
    const built = searchPosition('runebloom', 5, (state) => (showcasePlay(state)?.score ?? 0) * 2.5);
    const show = showcasePlay(built);
    const ui = { selectedIndex: -1, targetLane: null };
    const live = (liveFx) => {
      if (show) playCard(built, 'you', show.card.uid, show.lane, liveFx);
      const next = showcasePlay(built);
      if (next) {
        ui.selectedIndex = built.you.hand.indexOf(next.card);
        ui.targetLane = next.lane;
      }
    };
    return { state: built, scene: 'duel', ui, live };
  }

  const decided = duelEndingIn(name === 'win' ? 'you' : 'foe');
  return { state: decided, scene: 'over', ui: { selectedIndex: -1, targetLane: null } };
}
