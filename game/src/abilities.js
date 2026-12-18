// The hook interpreter. Every scripted line a sigil can have — Scorch, Volley, Wash, Shove, Mend,
// Resonance draws, extra strikes — is one entry in EFFECTS, run against a context the rules layer
// hands in. Nothing here knows how the table is drawn; it only moves cards, Light and Lumen, and
// returns the sentence the battle log shows.

import { drawCard, returnToHand } from './deck.js';

/** The lane indexes next to `lane` on the same side of the table. */
export function neighbours(lane, lanes = 4) {
  const out = [];
  if (lane - 1 >= 0) out.push(lane - 1);
  if (lane + 1 < lanes) out.push(lane + 1);
  return out;
}

/**
 * True when a friendly sigil of the same suit stands in a neighbouring lane: the condition that
 * fires a card's Resonance hook.
 */
export function resonates(board, lane, suit) {
  return neighbours(lane).some((i) => board[i] && board[i].suit === suit && i !== lane);
}

const EFFECTS = {
  /** Burn the facing sigil, or the enemy's Light where that lane stands open. */
  scorch(ctx, step) {
    const facing = ctx.foe.board[ctx.lane];
    if (facing) {
      ctx.helpers.damageSigil(ctx.foe, ctx.lane, step.n, ctx.sigil);
      return `${ctx.sigil.def.name} scorches ${facing.def.name} for ${step.n}.`;
    }
    ctx.helpers.damageLight(ctx.foe, step.n, ctx.sigil);
    return `${ctx.sigil.def.name} scorches ${ctx.foe.name} for ${step.n}.`;
  },

  /** Burn every enemy sigil at once: the big Ember and Gale swings. */
  volley(ctx, step) {
    let hit = 0;
    for (let i = 0; i < ctx.foe.board.length; i++) {
      if (!ctx.foe.board[i]) continue;
      ctx.helpers.damageSigil(ctx.foe, i, step.n, ctx.sigil);
      hit++;
    }
    return hit === 0
      ? `${ctx.sigil.def.name} finds nothing to burn.`
      : `${ctx.sigil.def.name} burns ${hit} sigil${hit === 1 ? '' : 's'} for ${step.n}.`;
  },

  /** Draw from the duellist's own deck. */
  draw(ctx, step) {
    for (let i = 0; i < step.n; i++) drawCard(ctx.side, ctx.fx);
    return `${ctx.side.name} draws ${step.n}.`;
  },

  /** Restore Light, never past the duellist's maximum. */
  mend(ctx, step) {
    const before = ctx.side.light;
    ctx.side.light = Math.min(ctx.side.lightMax, ctx.side.light + step.n);
    const gained = ctx.side.light - before;
    ctx.fx?.mend?.(ctx.side, gained);
    return `${ctx.side.name} mends ${gained} Light.`;
  },

  /** Thicken this sigil's own Ward. */
  ward(ctx, step) {
    ctx.sigil.ward += step.n;
    ctx.sigil.wardMax += step.n;
    ctx.fx?.buff?.(ctx.sigil, `+${step.n} Ward`);
    return `${ctx.sigil.def.name} hardens by ${step.n}.`;
  },

  /** Sharpen this sigil's own Power. */
  empower(ctx, step) {
    ctx.sigil.power += step.n;
    ctx.fx?.buff?.(ctx.sigil, `+${step.n} Power`);
    return `${ctx.sigil.def.name} flares to ${ctx.sigil.power} Power.`;
  },

  /** Sharpen every friendly sigil of one suit — the Emberforge Smith's chorus. */
  empowerSuit(ctx, step) {
    let n = 0;
    for (const sigil of ctx.side.board) {
      if (!sigil || sigil.suit !== step.suit) continue;
      sigil.power += step.n;
      ctx.fx?.buff?.(sigil, `+${step.n}`);
      n++;
    }
    return `${n} ${step.suit} sigil${n === 1 ? '' : 's'} gain +${step.n} Power.`;
  },

  /** Thicken the Ward of the sigils standing beside this one. */
  blessWard(ctx, step) {
    let n = 0;
    for (const i of neighbours(ctx.lane)) {
      const ally = ctx.side.board[i];
      if (!ally) continue;
      ally.ward += step.n;
      ally.wardMax += step.n;
      ctx.fx?.buff?.(ally, `+${step.n} Ward`);
      n++;
    }
    return n === 0 ? `${ctx.sigil.def.name} stands alone.` : `${n} ally keeps +${step.n} Ward.`;
  },

  /** Wash the facing sigil back to its owner's hand, if it is light enough to lift. */
  drift(ctx, step) {
    const facing = ctx.foe.board[ctx.lane];
    if (!facing) return `${ctx.sigil.def.name} washes an empty lane.`;
    if (facing.def.cost > step.max) return `${facing.def.name} is too heavy to wash away.`;
    ctx.foe.board[ctx.lane] = null;
    ctx.fx?.drift?.(facing, ctx.foe, ctx.lane);
    returnToHand(ctx.foe, { uid: facing.uid, def: facing.def, suit: facing.suit, cost: facing.def.cost, power: facing.def.power, ward: facing.def.ward, view: { ...facing.view, lift: 0, glow: 0 } });
    return `${facing.def.name} is washed back to hand.`;
  },

  /** Shove the facing sigil sideways into an open lane; an Anchor or a full board takes a burn. */
  gust(ctx, step) {
    const facing = ctx.foe.board[ctx.lane];
    if (!facing) return `${ctx.sigil.def.name} rattles an empty lane.`;
    if (!facing.keys.has('anchor')) {
      for (const i of neighbours(ctx.lane)) {
        if (ctx.foe.board[i]) continue;
        ctx.foe.board[i] = facing;
        ctx.foe.board[ctx.lane] = null;
        facing.lane = i;
        ctx.fx?.shove?.(facing, i);
        return `${facing.def.name} is shoved into lane ${i + 1}.`;
      }
    }
    ctx.helpers.damageSigil(ctx.foe, ctx.lane, step.n, ctx.sigil);
    return `${facing.def.name} holds, and takes ${step.n}.`;
  },

  /** A gust of Lumen: more to spend this turn alone. */
  lumen(ctx, step) {
    ctx.side.lumen += step.n;
    ctx.fx?.lumen?.(ctx.side, step.n);
    return `${ctx.side.name} gains ${step.n} Lumen.`;
  },

  /** Strike this instant, out of turn order. */
  echoStrike(ctx) {
    ctx.helpers.strikeOne(ctx.side, ctx.lane, true);
    return `${ctx.sigil.def.name} strikes on the echo.`;
  },
};

/**
 * Runs one hook's steps in order and returns the log lines they produced. `ctx` carries the state,
 * both sides, the sigil and its lane, the presentation sink `fx` and the rules helpers.
 */
export function runHook(ctx, steps) {
  const lines = [];
  for (const step of steps ?? []) {
    const effect = EFFECTS[step.k];
    if (!effect) continue;
    if (ctx.sigil && ctx.sigil.ward <= 0 && step.k !== 'scorch') continue;
    lines.push(effect(ctx, step));
  }
  return lines;
}

/** The keyword lines of a card, for the inspector panel. */
export function keywordLines(def, keywords) {
  return def.keys.map((k) => keywords[k]).filter(Boolean);
}
