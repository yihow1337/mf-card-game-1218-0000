// The table: the sinking observatory, the two sigil rows, the Prism Row between them, both
// duellists' panels, the draw and ash piles, the hands and the strike arrows that say where this
// turn's damage will land. It reads the rules state and the small `ui` object and draws; it never
// changes either.

import { SUITS } from './cards.js';
import { drawCardBack, drawCardFace, drawCardFlipping, suitGlyph } from './cardart.js';
import { alpha, font, FONTS, innerShade, mix, radial, roundRect, shape, strokedText, vGrad, withGlow, wrapText } from './draw.js';
import { CARD, LANE, LANE_STRIP_W, LANE_X0, LANES, PANELS, VIEW, centreOf, laneRect, laneSlot, prismRect } from './layout.js';
import { cheapestCost, costIn } from './rules.js';

/** The room: a cracked dome, a hanging lantern and the glow pooling on the table. */
export function drawBackground(ctx, t) {
  ctx.fillStyle = vGrad(ctx, 0, VIEW.h, '#150c26', '#07050d');
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = '#3a2a58';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const r = 300 + i * 150;
    ctx.beginPath();
    ctx.arc(VIEW.w / 2, VIEW.h + 240, r, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (1.08 + (0.84 * i) / 8);
    ctx.beginPath();
    ctx.moveTo(VIEW.w / 2 + Math.cos(a) * 300, VIEW.h + 240 + Math.sin(a) * 300);
    ctx.lineTo(VIEW.w / 2 + Math.cos(a) * 1200, VIEW.h + 240 + Math.sin(a) * 1200);
    ctx.stroke();
  }
  ctx.restore();

  // The lantern above the Prism Row, breathing.
  const pulse = 0.82 + Math.sin(t * 1.4) * 0.18;
  ctx.fillStyle = radial(ctx, VIEW.w / 2, 360, 560 * pulse, 'rgba(255,186,108,0.22)', 'rgba(255,186,108,0)');
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = radial(ctx, VIEW.w / 2, 760, 620, 'rgba(120,80,200,0.2)', 'rgba(120,80,200,0)');
  ctx.fillRect(0, 300, VIEW.w, VIEW.h - 300);

  // The felt the cards are dealt on.
  ctx.save();
  roundRect(ctx, LANE_X0 - 26, 112, LANE_STRIP_W + 52, 480, 22);
  ctx.fillStyle = 'rgba(28,18,46,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(126,96,180,0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  innerShade(ctx, LANE_X0 - 26, 112, LANE_STRIP_W + 52, 480, 0.4);
  ctx.restore();
}

/** A duellist's panel: who they are, their Light, their Lumen and what is left to draw. */
export function drawDuellistPanel(ctx, side, rect, opts = {}) {
  ctx.save();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fillStyle = 'rgba(20,12,34,0.88)';
  ctx.fill();
  ctx.strokeStyle = opts.active ? 'rgba(255,214,150,0.9)' : 'rgba(120,92,170,0.5)';
  ctx.lineWidth = opts.active ? 2.4 : 1.4;
  ctx.stroke();

  ctx.font = font(700, 17, FONTS.display);
  ctx.textBaseline = 'top';
  ctx.fillStyle = opts.active ? '#ffe3ae' : '#cdb8ef';
  ctx.fillText(side.name, rect.x + 14, rect.y + 10);

  ctx.font = font(600, 11.5, FONTS.ui);
  ctx.fillStyle = '#8f7ab8';
  ctx.textAlign = 'right';
  ctx.fillText(opts.subtitle ?? '', rect.x + rect.w - 14, rect.y + 12);
  ctx.textAlign = 'left';

  // Light bar
  const barY = rect.y + 34;
  const barW = rect.w - 28;
  roundRect(ctx, rect.x + 14, barY, barW, 20, 6);
  ctx.fillStyle = 'rgba(8,4,16,0.9)';
  ctx.fill();
  const frac = Math.max(0, side.light) / side.lightMax;
  if (frac > 0) {
    ctx.save();
    roundRect(ctx, rect.x + 14, barY, Math.max(8, barW * frac), 20, 6);
    ctx.clip();
    ctx.fillStyle = vGrad(ctx, barY, barY + 20, frac > 0.35 ? '#ffd38a' : '#ff8d6a', frac > 0.35 ? '#ff9b3d' : '#d8343c');
    ctx.fillRect(rect.x + 14, barY, barW, 20);
    ctx.restore();
  }
  roundRect(ctx, rect.x + 14, barY, barW, 20, 6);
  ctx.strokeStyle = 'rgba(255,220,170,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.font = font(800, 14, FONTS.ui);
  ctx.textBaseline = 'middle';
  strokedText(ctx, `LIGHT ${Math.max(0, side.light)} / ${side.lightMax}`, rect.x + 14 + barW / 2, barY + 11, { fill: '#2a1206', outline: 'rgba(255,240,215,0.75)', width: 3 });

  // Lumen pips
  const pipY = barY + 34;
  ctx.font = font(700, 11.5, FONTS.ui);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9ad8ff';
  ctx.fillText('LUMEN', rect.x + 14, pipY);
  for (let i = 0; i < Math.max(side.lumenMax, 1); i++) {
    const x = rect.x + 68 + i * 15;
    ctx.beginPath();
    ctx.arc(x, pipY, 5.4, 0, Math.PI * 2);
    ctx.fillStyle = i < side.lumen ? '#7fe8ff' : 'rgba(120,150,190,0.22)';
    if (i < side.lumen) {
      ctx.shadowColor = '#7fe8ff';
      ctx.shadowBlur = 10;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(160,220,255,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.font = font(600, 11.5, FONTS.ui);
  ctx.fillStyle = '#8f7ab8';
  ctx.textAlign = 'right';
  ctx.fillText(`${side.lumen}/${side.lumenMax}  ·  deck ${side.deck.length}  ·  ash ${side.ash.length}`, rect.x + rect.w - 14, pipY);
  ctx.textAlign = 'left';
  ctx.restore();
}

/** The Prism Row: which suit each lane favours now, and where that favour moves next round. */
export function drawPrismRow(ctx, state, ui, t) {
  for (let i = 0; i < LANES; i++) {
    const r = prismRect(i);
    const suitId = state.attune[i];
    const suit = SUITS[suitId];
    const nextSuit = SUITS[state.attune[(i + LANES - 1) % LANES]];
    const lit = ui.hoverLane === i || ui.targetLane === i;

    ctx.save();
    roundRect(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 10);
    ctx.fillStyle = alpha(suit.deep, 0.92);
    ctx.fill();
    ctx.strokeStyle = alpha(suit.edge, lit ? 1 : 0.6);
    ctx.lineWidth = lit ? 2.4 : 1.3;
    ctx.stroke();
    if (lit) {
      ctx.shadowColor = suit.hue;
      ctx.shadowBlur = 18;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    const cx = r.x + 28;
    const cy = r.y + r.h / 2;
    withGlow(ctx, alpha(suit.hue, 0.9), 12 + Math.sin(t * 2 + i) * 4, () => suitGlyph(ctx, suitId, cx, cy, 14, suit.hue));

    ctx.font = font(700, 13, FONTS.display);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = suit.bright;
    ctx.fillText(`${suit.name} lane`, cx + 22, cy - 9);
    ctx.font = font(600, 10.5, FONTS.ui);
    ctx.fillStyle = alpha(suit.bright, 0.62);
    ctx.fillText(`−1 · next ${nextSuit.name}`, cx + 22, cy + 9);

    ctx.font = font(800, 11, FONTS.ui);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.textAlign = 'right';
    ctx.fillText(`${i + 1}`, r.x + r.w - 12, r.y + 18);
    ctx.textAlign = 'left';
    ctx.restore();
  }
}

/** Empty lane outlines, lit where the selected card could legally land. */
export function drawLaneSlots(ctx, state, ui, t) {
  for (const sideKey of ['foe', 'you']) {
    for (let i = 0; i < LANES; i++) {
      if (state[sideKey].board[i]) continue;
      const slot = laneSlot(sideKey, i);
      const target = sideKey === 'you' && ui.legalLanes?.has(i);
      const hovered = target && ui.hoverLane === i;
      ctx.save();
      roundRect(ctx, slot.x + 4, slot.y + 4, slot.w - 8, slot.h - 8, 10);
      ctx.fillStyle = target ? 'rgba(255,208,140,0.09)' : 'rgba(10,6,20,0.35)';
      ctx.fill();
      ctx.setLineDash(target ? [] : [7, 7]);
      ctx.lineWidth = hovered ? 3 : target ? 2 : 1.2;
      ctx.strokeStyle = hovered ? '#ffe3ae' : target ? alpha(SUITS[state.attune[i]].edge, 0.85) : 'rgba(132,104,180,0.4)';
      if (target) {
        ctx.shadowColor = hovered ? '#ffd79b' : SUITS[state.attune[i]].hue;
        ctx.shadowBlur = hovered ? 26 : 12 + Math.sin(t * 3 + i) * 5;
      }
      ctx.stroke();
      ctx.restore();
    }
  }
}

/** An arrow from each of your ready sigils to what it will hit when the turn ends. */
export function drawStrikeArrows(ctx, state, t) {
  if (state.active !== 'you' || state.winner) return;
  for (let i = 0; i < LANES; i++) {
    const sigil = state.you.board[i];
    if (!sigil || sigil.kindled || sigil.struck || sigil.power <= 0) continue;
    const from = centreOf(laneRect('you', i));
    const blocked = state.foe.board[i];
    const to = blocked ? centreOf(laneRect('foe', i)) : { x: PANELS.foe.x + PANELS.foe.w / 2, y: PANELS.foe.y + PANELS.foe.h };
    ctx.save();
    ctx.globalAlpha = 0.5 + Math.sin(t * 3 + i) * 0.18;
    ctx.strokeStyle = blocked ? '#ff9f6a' : '#ffe08a';
    ctx.lineWidth = blocked ? 2.5 : 3.2;
    ctx.setLineDash([9, 7]);
    ctx.lineDashOffset = -t * 40;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y - CARD.h * 0.42);
    ctx.lineTo(to.x, to.y + (blocked ? CARD.h * 0.42 : 6));
    ctx.stroke();
    ctx.setLineDash([]);
    const head = blocked ? { x: to.x, y: to.y + CARD.h * 0.42 } : { x: to.x, y: to.y + 6 };
    ctx.fillStyle = blocked ? '#ff9f6a' : '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(head.x, head.y - 9);
    ctx.lineTo(head.x - 7, head.y + 4);
    ctx.lineTo(head.x + 7, head.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** The draw pile and the ash pile, with what is left in each. */
export function drawPiles(ctx, state) {
  const piles = [
    { rect: PANELS.deck, label: 'DRAW', count: state.you.deck.length, faceDown: true },
    { rect: PANELS.ash, label: 'ASH', count: state.you.ash.length, faceDown: false },
  ];
  for (const pile of piles) {
    const { rect } = pile;
    const stack = Math.min(4, Math.ceil(pile.count / 5));
    for (let i = stack; i >= 0; i--) {
      const r = { x: rect.x + i * 2, y: rect.y - i * 3, w: rect.w, h: rect.h - 26 };
      if (pile.faceDown) drawCardBack(ctx, r);
      else {
        ctx.save();
        roundRect(ctx, r.x, r.y, r.w, r.h, 10);
        ctx.fillStyle = i === 0 ? 'rgba(42,26,30,0.95)' : 'rgba(30,18,24,0.9)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(200,120,110,0.45)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        if (i === 0 && state.you.ash.length > 0) {
          const top = state.you.ash[state.you.ash.length - 1];
          withGlow(ctx, alpha(SUITS[top.suit].hue, 0.8), 10, () => suitGlyph(ctx, top.suit, r.x + r.w / 2, r.y + r.h / 2, 18, alpha(SUITS[top.suit].hue, 0.85)));
        }
        ctx.restore();
      }
    }
    ctx.save();
    ctx.font = font(700, 12, FONTS.ui);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b49ad8';
    ctx.fillText(`${pile.label} ${pile.count}`, rect.x + rect.w / 2, rect.y + rect.h - 6);
    ctx.restore();
  }
}

/** The end-turn button, which doubles as the turn indicator. */
export function drawEndTurnButton(ctx, state, ui) {
  const r = PANELS.endTurn;
  const yours = state.active === 'you' && !state.winner;
  const hot = yours && ui.hoverEnd;
  ctx.save();
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fillStyle = yours ? (hot ? 'rgba(255,196,110,0.92)' : 'rgba(58,34,20,0.92)') : 'rgba(24,16,38,0.8)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = yours ? '#ffce86' : 'rgba(120,92,170,0.4)';
  if (yours) {
    ctx.shadowColor = '#ffb45c';
    ctx.shadowBlur = hot ? 24 : 10;
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.font = font(800, 18, FONTS.ui);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = yours ? (hot ? '#2a1206' : '#ffd79b') : '#6f5c94';
  ctx.fillText(yours ? 'STRIKE & END TURN' : 'WARDEN IS THINKING', r.x + r.w / 2, r.y + r.h / 2 - 6);
  ctx.font = font(600, 10.5, FONTS.ui);
  ctx.fillStyle = yours ? (hot ? 'rgba(42,18,6,0.8)' : 'rgba(255,215,155,0.6)') : 'rgba(111,92,148,0.8)';
  ctx.fillText(yours ? 'press E or SPACE' : 'reading the lanes…', r.x + r.w / 2, r.y + r.h / 2 + 14);
  ctx.textAlign = 'left';
  ctx.restore();
}

/** Round, seed and the one-line read on the board. */
export function drawPhaseLine(ctx, state, prompt) {
  const r = PANELS.phase;
  ctx.save();
  ctx.font = font(700, 12.5, FONTS.ui);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c8b2ee';
  ctx.fillText(`ROUND ${state.round}  ·  seed ${state.seedText}`, r.x + r.w / 2, r.y + 14);
  ctx.font = font(600, 12, FONTS.ui);
  ctx.fillStyle = '#9b86c4';
  const lines = wrapText(ctx, prompt, r.w, 2);
  lines.forEach((line, i) => ctx.fillText(line, r.x + r.w / 2, r.y + 34 + i * 15));
  ctx.textAlign = 'left';
  ctx.restore();
}

/** The battle log, newest line brightest. */
export function drawLog(ctx, state) {
  const r = PANELS.log;
  ctx.save();
  roundRect(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fillStyle = 'rgba(16,10,28,0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,92,170,0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.font = font(700, 11, FONTS.ui);
  ctx.fillStyle = '#7f69a8';
  ctx.textBaseline = 'top';
  ctx.fillText('BATTLE LOG', r.x + 14, r.y + 9);
  ctx.font = font(500, 11.5, FONTS.ui);
  const recent = state.log.slice(-4);
  recent.forEach((line, i) => {
    ctx.fillStyle = `rgba(222,206,255,${0.35 + 0.65 * ((i + 1) / recent.length)})`;
    const wrapped = wrapText(ctx, line, r.w - 26, 1);
    ctx.fillText(wrapped[0] ?? '', r.x + 14, r.y + 28 + i * 20);
  });
  ctx.restore();
}

/** The Warden's hand, face down, fanned over the top of the table. */
export function drawFoeHand(ctx, state, t) {
  const cards = state.foe.hand;
  const r = PANELS.foeHand;
  const span = Math.min(58, (r.w - 56) / Math.max(1, cards.length));
  cards.forEach((card, i) => {
    const x = r.x + r.w / 2 - ((cards.length - 1) * span) / 2 + i * span - 26;
    const lean = (i - (cards.length - 1) / 2) * 0.05;
    ctx.save();
    ctx.translate(x + 26, r.y + 46 + Math.sin(t * 1.3 + i) * 1.5);
    ctx.rotate(lean);
    drawCardBack(ctx, { x: -26, y: -40, w: 52, h: 76 });
    ctx.restore();
  });
  ctx.save();
  ctx.font = font(700, 11, FONTS.ui);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8f7ab8';
  ctx.fillText(`WARDEN'S HAND · ${cards.length}`, r.x + r.w / 2, r.y + r.h - 2);
  ctx.textAlign = 'left';
  ctx.restore();
}

/** Both sigil rows, drawn at whatever position the motion layer has them at. */
export function drawSigils(ctx, state, ui) {
  for (const sideKey of ['foe', 'you']) {
    for (let i = 0; i < LANES; i++) {
      const sigil = state[sideKey].board[i];
      if (!sigil) continue;
      const base = laneRect(sideKey, i);
      const v = sigil.view;
      const rect = { x: v.x || base.x, y: (v.y || base.y) - (v.lift ?? 0), w: base.w, h: base.h };
      ctx.save();
      ctx.translate(rect.x + rect.w / 2 + (v.shake ? Math.sin(v.shake * 40) * v.shake : 0), rect.y + rect.h / 2 + (v.nudge ?? 0));
      ctx.rotate(v.rot ?? 0);
      ctx.scale(v.scale ?? 1, v.scale ?? 1);
      const at = { x: -rect.w / 2, y: -rect.h / 2, w: rect.w, h: rect.h };
      if (v.glow > 0) {
        ctx.save();
        ctx.shadowColor = SUITS[sigil.suit].hue;
        ctx.shadowBlur = 30 * v.glow;
        roundRect(ctx, at.x, at.y, at.w, at.h, 10);
        ctx.fillStyle = alpha(SUITS[sigil.suit].hue, 0.25 * v.glow);
        ctx.fill();
        ctx.restore();
      }
      const opts = {
        compact: true,
        kindled: sigil.kindled && sideKey === state.active,
        struck: sigil.struck,
        selected: ui.hoverSigil === sigil.uid,
        wardBase: sigil.wardMax - sigil.def.ward,
      };
      if ((v.flip ?? 1) < 1) drawCardFlipping(ctx, sigil, at, v.flip, opts);
      else drawCardFace(ctx, sigil, at, opts);
      ctx.restore();
    }
  }
}

/** Your hand, faces up, the selected card standing proud of the fan. */
export function drawHand(ctx, state, ui) {
  state.you.hand.forEach((card, i) => {
    const v = card.view;
    const w = ui.handW ?? 142;
    const h = ui.handH ?? 196;
    const affordable = cheapestCost(state, state.you, card) <= state.you.lumen && state.active === 'you' && !state.winner;
    const selected = ui.selectedIndex === i;
    const lane = ui.targetLane;
    const cost = lane != null && selected ? costIn(state, card, lane) : cheapestCost(state, state.you, card);
    ctx.save();
    ctx.translate(v.x + w / 2, v.y + h / 2);
    ctx.rotate(v.rot ?? 0);
    ctx.scale(v.scale ?? 1, v.scale ?? 1);
    const at = { x: -w / 2, y: -h / 2, w, h };
    if (selected) {
      ctx.save();
      ctx.shadowColor = '#ffd79b';
      ctx.shadowBlur = 34;
      roundRect(ctx, at.x, at.y, at.w, at.h, 12);
      ctx.fillStyle = 'rgba(255,215,155,0.2)';
      ctx.fill();
      ctx.restore();
    }
    if (!affordable) ctx.globalAlpha = 0.62;
    drawCardFace(ctx, card, at, {
      selected,
      cost,
      discounted: cost < card.def.cost,
    });
    if (!affordable) {
      roundRect(ctx, at.x, at.y, at.w, at.h, 12);
      ctx.fillStyle = 'rgba(10,6,20,0.42)';
      ctx.fill();
    }
    ctx.restore();
  });
}

/** Everything, in order, for one frame of the duel. */
export function drawTable(ctx, state, ui, t) {
  drawBackground(ctx, t);
  drawPrismRow(ctx, state, ui, t);
  drawLaneSlots(ctx, state, ui, t);
  drawStrikeArrows(ctx, state, t);
  drawSigils(ctx, state, ui);
  drawFoeHand(ctx, state, t);
  drawPiles(ctx, state);
  drawDuellistPanel(ctx, state.foe, PANELS.foe, { active: state.active === 'foe', subtitle: 'THE WARDEN' });
  drawDuellistPanel(ctx, state.you, PANELS.you, { active: state.active === 'you', subtitle: 'YOUR COURT' });
  drawLog(ctx, state);
  drawEndTurnButton(ctx, state, ui);
  drawPhaseLine(ctx, state, ui.prompt ?? '');
  drawHand(ctx, state, ui);
}
