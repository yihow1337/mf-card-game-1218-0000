// The rules of LUMENFALL. One state object holds the whole duel; every function here moves it on,
// reporting what happened through the `fx` sink the table layer supplies (fx.hit, fx.play, fx.death
// and friends). Nothing in this file draws, measures or listens for input, so the same rules run a
// screenshot scenario, a keyboard duel and the Hollow Warden's search.
//
//   Light 24 each. Lumen grows by 1 a round, to 10. Four lanes, one sigil apiece.
//   Each lane carries an attunement: a sigil of that suit costs 1 less there and fires its Attuned
//   hook. The whole Prism Row shifts one lane along at the start of every round, so the lane that
//   suits a card this round will not next round.
//   A sigil set beside a friendly sigil of its own suit fires its Resonance hook.
//   Sigils strike at the end of their owner's turn: into the facing sigil, trading damage, or into
//   the enemy's Light where the lane stands open.

import { SUIT_ORDER } from './cards.js';
import { drawCard, makeSide, takeFromHand } from './deck.js';
import { neighbours, resonates, runHook } from './abilities.js';
import { makeRng, seedPhrase } from './rng.js';

export const LANES = 4;
export const LIGHT_MAX = 24;
export const LUMEN_CAP = 10;

const other = (key) => (key === 'you' ? 'foe' : 'you');

/** A fresh duel. The same seed always deals the same cards and the same Prism Row. */
export function newGame(seedText) {
  const rng = makeRng(seedText);
  const state = {
    seedText: String(seedText),
    rng,
    round: 1,
    active: 'you',
    phase: 'play',
    winner: null,
    log: [],
    you: makeSide('you', 'You', rng, 4),
    foe: makeSide('foe', 'Hollow Warden', rng, 5),
    attune: rng.shuffle(SUIT_ORDER.slice()),
    stats: {
      you: { set: 0, damage: 0, strikes: 0, resonance: 0, attuned: 0, best: 0 },
      foe: { set: 0, damage: 0, strikes: 0, resonance: 0, attuned: 0, best: 0 },
    },
  };
  state.you.lumenMax = 1;
  state.you.lumen = 1;
  state.foe.lumenMax = 0;
  state.foe.lumen = 0;
  pushLog(state, `The observatory tilts. ${state.you.name} hold the first light.`);
  return state;
}

/** A readable seed, when the duellist asks for a new one. */
export function freshSeed() {
  return seedPhrase(makeRng(Date.now() ^ Math.floor(Math.random() * 1e9)));
}

export const sideOf = (state, key) => state[key];
export const foeOf = (state, key) => state[other(key)];

/** The battle log, newest last, trimmed to what the table has room for. */
export function pushLog(state, line) {
  if (!line) return;
  state.log.push(line);
  if (state.log.length > 40) state.log.shift();
}

/** What a card costs in a given lane: its own cost, less 1 where the lane shares its suit. */
export function costIn(state, card, lane) {
  const base = card.def ? card.def.cost : card.cost;
  if (lane == null) return base;
  return state.attune[lane] === (card.def ? card.def.suit : card.suit) ? Math.max(0, base - 1) : base;
}

/** The cheapest this card could be set for right now, over the lanes still open to its owner. */
export function cheapestCost(state, side, card) {
  let best = Infinity;
  for (let lane = 0; lane < LANES; lane++) {
    if (side.board[lane]) continue;
    best = Math.min(best, costIn(state, card, lane));
  }
  return best === Infinity ? costIn(state, card, null) : best;
}

/** Whether a hand card can be set into a lane, and the reason when it cannot. */
export function legalPlay(state, sideKey, card, lane) {
  const side = state[sideKey];
  if (state.winner) return { ok: false, why: 'The duel is over.' };
  if (state.active !== sideKey) return { ok: false, why: 'Not your turn.' };
  if (state.phase !== 'play') return { ok: false, why: 'Sigils are striking.' };
  if (lane == null || lane < 0 || lane >= LANES) return { ok: false, why: 'Choose a lane.' };
  if (side.board[lane]) return { ok: false, why: 'That lane is already held.' };
  const cost = costIn(state, card, lane);
  if (cost > side.lumen) return { ok: false, why: `Needs ${cost} Lumen.` };
  return { ok: true, cost };
}

/** Every legal (card, lane) pair for a side — the Warden's search space and the keyboard's hints. */
export function legalPlays(state, sideKey) {
  const side = state[sideKey];
  const out = [];
  for (const card of side.hand) {
    for (let lane = 0; lane < LANES; lane++) {
      const check = legalPlay(state, sideKey, card, lane);
      if (check.ok) out.push({ card, lane, cost: check.cost });
    }
  }
  return out;
}

/** A hand card becomes a sigil on the table. */
function makeSigil(card, sideKey, lane, round) {
  const keys = new Set(card.def.keys);
  return {
    uid: card.uid,
    def: card.def,
    suit: card.suit,
    side: sideKey,
    lane,
    power: card.def.power,
    ward: card.def.ward,
    wardMax: card.def.ward,
    keys,
    kindled: !keys.has('swift'),
    struck: false,
    bornRound: round,
    view: { ...card.view, lift: 0, glow: 0, flip: 0, scale: 1, shake: 0, nudge: 0 },
  };
}

/**
 * Sets a card from `sideKey`'s hand into a lane: pays the Lumen, places the sigil, wires the Stone
 * Anchor aura, then fires Set, Attuned and Resonance in that order. Returns the new sigil.
 */
export function playCard(state, sideKey, uid, lane, fx = {}) {
  const side = state[sideKey];
  const card = side.hand.find((c) => c.uid === uid);
  if (!card) return null;
  const check = legalPlay(state, sideKey, card, lane);
  if (!check.ok) return null;

  takeFromHand(side, uid);
  side.lumen -= check.cost;
  const sigil = makeSigil(card, sideKey, lane, state.round);
  side.board[lane] = sigil;
  state.stats[sideKey].set += 1;
  applyAnchorAura(side, lane);
  fx.play?.(sigil, lane, check.cost);
  pushLog(state, `${side.name} set ${sigil.def.name} in lane ${lane + 1} for ${check.cost}.`);

  const ctx = context(state, sideKey, sigil, lane, fx);
  for (const line of runHook(ctx, sigil.def.play)) pushLog(state, line);
  if (state.attune[lane] === sigil.suit && sigil.def.attune.length > 0) {
    state.stats[sideKey].attuned += 1;
    fx.attune?.(sigil, lane);
    pushLog(state, `Attuned to the ${sigil.suit} lane!`);
    for (const line of runHook(ctx, sigil.def.attune)) pushLog(state, line);
  } else if (state.attune[lane] === sigil.suit) {
    state.stats[sideKey].attuned += 1;
    fx.attune?.(sigil, lane);
  }
  if (sigil.def.resonance.length > 0 && resonates(side.board, lane, sigil.suit)) {
    state.stats[sideKey].resonance += 1;
    fx.resonance?.(sigil, lane);
    pushLog(state, `Resonance rings through lane ${lane + 1}!`);
    for (const line of runHook(ctx, sigil.def.resonance)) pushLog(state, line);
  }
  settleBoard(state, fx);
  return sigil;
}

/** Anchors brace the lanes beside them, and a sigil set beside one is braced as it lands. */
function applyAnchorAura(side, lane) {
  const sigil = side.board[lane];
  if (!sigil) return;
  if (sigil.keys.has('anchor')) {
    for (const i of neighbours(lane, LANES)) {
      const ally = side.board[i];
      if (!ally) continue;
      ally.ward += 1;
      ally.wardMax += 1;
    }
  }
  for (const i of neighbours(lane, LANES)) {
    if (side.board[i]?.keys.has('anchor')) {
      sigil.ward += 1;
      sigil.wardMax += 1;
      break;
    }
  }
}

/** The context every hook is run against. */
function context(state, sideKey, sigil, lane, fx) {
  return {
    state,
    side: state[sideKey],
    foe: state[other(sideKey)],
    sigil,
    lane,
    fx,
    helpers: {
      damageSigil: (ownerSide, atLane, amount, source) => damageSigil(state, ownerSide, atLane, amount, source, fx),
      damageLight: (targetSide, amount, source) => damageLight(state, targetSide, amount, source, fx),
      strikeOne: (strikerSide, atLane, echo) => strikeOne(state, strikerSide.key, atLane, fx, echo),
    },
  };
}

/** Damage to a sigil, after Bulwark. Death is settled by settleBoard once the exchange is done. */
export function damageSigil(state, ownerSide, lane, amount, source, fx = {}) {
  const sigil = ownerSide.board[lane];
  if (!sigil || amount <= 0) return 0;
  const dealt = Math.max(0, sigil.keys.has('bulwark') ? amount - 1 : amount);
  sigil.ward -= dealt;
  if (source && state.stats[source.side]) {
    state.stats[source.side].damage += dealt;
    state.stats[source.side].best = Math.max(state.stats[source.side].best, dealt);
  }
  fx.hit?.(sigil, dealt, source);
  return dealt;
}

/** Damage to a duellist's Light: the only way the duel is won. */
export function damageLight(state, targetSide, amount, source, fx = {}) {
  if (amount <= 0) return 0;
  targetSide.light -= amount;
  if (source && state.stats[source.side]) {
    state.stats[source.side].damage += amount;
    state.stats[source.side].best = Math.max(state.stats[source.side].best, amount);
  }
  fx.light?.(targetSide, amount, source);
  checkWinner(state, fx);
  return amount;
}

/** Clears the slain from the lanes, firing Ignite as they go. */
export function settleBoard(state, fx = {}) {
  for (const key of ['you', 'foe']) {
    const side = state[key];
    for (let lane = 0; lane < LANES; lane++) {
      const sigil = side.board[lane];
      if (!sigil || sigil.ward > 0) continue;
      side.board[lane] = null;
      side.ash.push({ uid: sigil.uid, def: sigil.def, suit: sigil.suit, cost: sigil.def.cost, power: sigil.def.power, ward: sigil.def.ward, view: { ...sigil.view } });
      fx.death?.(sigil, lane);
      pushLog(state, `${sigil.def.name} falls from lane ${lane + 1}.`);
      if (sigil.keys.has('ignite')) {
        const enemy = state[other(key)];
        if (enemy.board[lane]) {
          damageSigil(state, enemy, lane, 2, sigil, fx);
          pushLog(state, `${sigil.def.name} ignites for 2 as it goes out.`);
        } else {
          damageLight(state, enemy, 2, sigil, fx);
          pushLog(state, `${sigil.def.name} ignites across the open lane for 2.`);
        }
      }
    }
  }
  checkWinner(state, fx);
}

/** One sigil's strike: into the facing sigil, trading damage, or into open Light. */
export function strikeOne(state, sideKey, lane, fx = {}, echo = false) {
  const side = state[sideKey];
  const enemy = state[other(sideKey)];
  const attacker = side.board[lane];
  if (!attacker || attacker.ward <= 0) return;
  if (!echo && (attacker.kindled || attacker.struck)) return;
  const defender = enemy.board[lane];
  attacker.struck = true;
  state.stats[sideKey].strikes += 1;
  fx.strike?.(attacker, lane, defender, echo);

  if (!defender) {
    if (attacker.power > 0) damageLight(state, enemy, attacker.power, attacker, fx);
    return;
  }
  const wardBefore = defender.ward;
  damageSigil(state, enemy, lane, attacker.power, attacker, fx);
  if (defender.power > 0) damageSigil(state, side, lane, defender.power, defender, fx);
  if (attacker.keys.has('pierce') && defender.ward <= 0) {
    const spill = attacker.power - Math.max(0, wardBefore);
    if (spill > 0) {
      damageLight(state, enemy, spill, attacker, fx);
      pushLog(state, `${attacker.def.name} pierces for ${spill}.`);
    }
  }
  settleBoard(state, fx);
}

/** Every sigil of a side strikes, lane by lane, left to right. */
export function strikeAll(state, sideKey, fx = {}) {
  for (let lane = 0; lane < LANES; lane++) {
    if (state.winner) return;
    strikeOne(state, sideKey, lane, fx);
  }
  settleBoard(state, fx);
}

/** Opens a side's turn: the Prism Row shifts on a new round, then Lumen, waking and a draw. */
export function beginTurn(state, sideKey, fx = {}) {
  if (state.winner) return;
  state.active = sideKey;
  state.phase = 'play';
  if (sideKey === 'you' && state.round > 1) {
    state.attune.unshift(state.attune.pop());
    fx.prism?.(state.attune);
    pushLog(state, `The Prism Row shifts: lane 1 turns ${state.attune[0]}.`);
  }
  const side = state[sideKey];
  side.lumenMax = Math.min(LUMEN_CAP, side.lumenMax + 1);
  side.lumen = side.lumenMax;
  for (const sigil of side.board) {
    if (!sigil) continue;
    sigil.kindled = false;
    sigil.struck = false;
  }
  drawCard(side, fx);
  fx.turn?.(sideKey, state.round);
  checkWinner(state, fx);
}

/** Closes a side's turn: its sigils strike, then the other side opens. */
export function endTurn(state, sideKey, fx = {}) {
  if (state.winner || state.active !== sideKey) return;
  state.phase = 'strike';
  strikeAll(state, sideKey, fx);
  if (state.winner) return;
  state.phase = 'play';
  if (sideKey === 'foe') state.round += 1;
  beginTurn(state, other(sideKey), fx);
}

/** Settles the duel the moment a Light runs out. */
export function checkWinner(state, fx = {}) {
  if (state.winner) return state.winner;
  const youOut = state.you.light <= 0;
  const foeOut = state.foe.light <= 0;
  if (!youOut && !foeOut) return null;
  if (youOut && foeOut) state.winner = state.you.light >= state.foe.light ? 'you' : 'foe';
  else state.winner = youOut ? 'foe' : 'you';
  state.phase = 'over';
  pushLog(state, state.winner === 'you' ? 'The Warden gutters out. The observatory holds.' : 'Your lantern gutters out.');
  fx.win?.(state.winner);
  return state.winner;
}

/** A one-line read on the board, shown under the lanes as the turn prompt. */
export function boardTension(state) {
  const yours = state.you.board.filter(Boolean).reduce((n, s) => n + s.power, 0);
  const theirs = state.foe.board.filter(Boolean).reduce((n, s) => n + s.power, 0);
  const open = state.foe.board.reduce((n, s, i) => n + (!s && state.you.board[i] ? state.you.board[i].power : 0), 0);
  if (open >= state.foe.light) return 'Lethal is on the table — end the turn.';
  if (open > 0) return `${open} damage runs through open lanes.`;
  if (theirs > yours) return 'The Warden holds the stronger row.';
  return 'The lanes are yours to shape.';
}
