// Every card is drawn, never loaded: this file paints the four suit frames, the suit glyphs, the
// twenty motifs in the art windows and the cost, power and ward a player reads at a glance. All of
// it is canvas paths, so the whole deck ships as a few kilobytes of code and stays crisp at any
// size. MOTIFS is the gallery: one small path drawing per sigil.

import { SUITS } from './cards.js';
import { alpha, font, FONTS, innerShade, mix, notchRect, radial, roundRect, shape, strokedText, vGrad, withGlow, wrapText } from './draw.js';

/** The suit glyph: a triangle, a droplet, a hexagon or a chevron, so colour is never the only cue. */
export function suitGlyph(ctx, suitId, cx, cy, r, fill) {
  const suit = SUITS[suitId];
  ctx.save();
  ctx.fillStyle = fill ?? suit.hue;
  ctx.beginPath();
  if (suit.glyph === 'triangle') {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.92, cy + r * 0.72);
    ctx.lineTo(cx - r * 0.92, cy + r * 0.72);
  } else if (suit.glyph === 'droplet') {
    ctx.moveTo(cx, cy - r);
    ctx.bezierCurveTo(cx + r * 1.05, cy - r * 0.1, cx + r * 0.82, cy + r, cx, cy + r);
    ctx.bezierCurveTo(cx - r * 0.82, cy + r, cx - r * 1.05, cy - r * 0.1, cx, cy - r);
  } else if (suit.glyph === 'hexagon') {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  } else {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy + r * 0.2);
    ctx.lineTo(cx + r * 0.45, cy + r * 0.2);
    ctx.lineTo(cx, cy - r * 0.35);
    ctx.lineTo(cx - r * 0.45, cy + r * 0.2);
    ctx.lineTo(cx - r, cy + r * 0.2);
    ctx.closePath();
    ctx.moveTo(cx, cy - r * 0.05);
    ctx.lineTo(cx + r, cy + r * 0.95);
    ctx.lineTo(cx + r * 0.45, cy + r * 0.95);
    ctx.lineTo(cx, cy + r * 0.4);
    ctx.lineTo(cx - r * 0.45, cy + r * 0.95);
    ctx.lineTo(cx - r, cy + r * 0.95);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The outline of a card: each suit carries its own silhouette. */
export function framePath(ctx, r, suitId) {
  const glyph = SUITS[suitId].glyph;
  if (glyph === 'triangle') notchRect(ctx, r.x, r.y, r.w, r.h, 16, [1, 1, 0, 0]);
  else if (glyph === 'chevron') notchRect(ctx, r.x, r.y, r.w, r.h, 14, [0, 1, 0, 1]);
  else if (glyph === 'hexagon') roundRect(ctx, r.x, r.y, r.w, r.h, 4);
  else roundRect(ctx, r.x, r.y, r.w, r.h, 16);
}

const box = (r, u0, v0, u1, v1) => ({ x: r.x + r.w * u0, y: r.y + r.h * v0, w: r.w * (u1 - u0), h: r.h * (v1 - v0) });

/** The twenty art motifs, each drawn inside a normalised window. */
const MOTIFS = {
  imp(ctx, b, s) {
    ctx.fillStyle = s.hue;
    shape(ctx, b, [[0.5, 0.05], [0.78, 0.45], [0.62, 0.42], [0.72, 0.9], [0.28, 0.9], [0.38, 0.42], [0.22, 0.45]]);
    ctx.fill();
    ctx.fillStyle = s.bright;
    shape(ctx, b, [[0.5, 0.26], [0.6, 0.5], [0.5, 0.74], [0.4, 0.5]]);
    ctx.fill();
  },
  torch(ctx, b, s) {
    ctx.strokeStyle = mix(s.hue, '#2a1608', 0.4);
    ctx.lineWidth = Math.max(3, b.w * 0.09);
    shape(ctx, b, [[0.5, 0.95], [0.5, 0.42]], false);
    ctx.stroke();
    ctx.fillStyle = s.hue;
    shape(ctx, b, [[0.5, 0.04], [0.74, 0.34], [0.62, 0.3], [0.5, 0.52], [0.38, 0.3], [0.26, 0.34]]);
    ctx.fill();
    ctx.fillStyle = s.bright;
    shape(ctx, b, [[0.5, 0.16], [0.6, 0.36], [0.5, 0.46], [0.4, 0.36]]);
    ctx.fill();
  },
  hound(ctx, b, s) {
    ctx.fillStyle = s.hue;
    shape(ctx, b, [[0.1, 0.72], [0.3, 0.4], [0.42, 0.46], [0.56, 0.2], [0.62, 0.46], [0.86, 0.36], [0.9, 0.72], [0.74, 0.92], [0.26, 0.92]]);
    ctx.fill();
    ctx.fillStyle = '#1b0a04';
    shape(ctx, b, [[0.34, 0.58], [0.44, 0.58], [0.4, 0.68]]);
    ctx.fill();
    shape(ctx, b, [[0.58, 0.58], [0.68, 0.58], [0.64, 0.68]]);
    ctx.fill();
  },
  forge(ctx, b, s) {
    ctx.fillStyle = mix(s.hue, '#1d0d04', 0.35);
    shape(ctx, b, [[0.14, 0.95], [0.14, 0.6], [0.86, 0.6], [0.86, 0.95]]);
    ctx.fill();
    ctx.fillStyle = s.bright;
    shape(ctx, b, [[0.3, 0.6], [0.5, 0.2], [0.7, 0.6]]);
    ctx.fill();
    ctx.fillStyle = s.hue;
    shape(ctx, b, [[0.38, 0.6], [0.5, 0.36], [0.62, 0.6]]);
    ctx.fill();
    ctx.fillStyle = mix(s.hue, '#fff', 0.5);
    shape(ctx, b, [[0.2, 0.52], [0.4, 0.44], [0.42, 0.52], [0.22, 0.6]]);
    ctx.fill();
  },
  colossus(ctx, b, s) {
    ctx.fillStyle = mix(s.hue, '#210b03', 0.3);
    shape(ctx, b, [[0.22, 0.95], [0.3, 0.3], [0.5, 0.08], [0.7, 0.3], [0.78, 0.95]]);
    ctx.fill();
    ctx.fillStyle = s.bright;
    shape(ctx, b, [[0.5, 0.3], [0.64, 0.54], [0.5, 0.78], [0.36, 0.54]]);
    ctx.fill();
    ctx.fillStyle = s.hue;
    shape(ctx, b, [[0.5, 0.42], [0.57, 0.54], [0.5, 0.66], [0.43, 0.54]]);
    ctx.fill();
  },
  wisp(ctx, b, s) {
    ctx.fillStyle = alpha(s.hue, 0.5);
    ctx.beginPath();
    ctx.ellipse(b.x + b.w * 0.5, b.y + b.h * 0.52, b.w * 0.3, b.h * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = s.bright;
    ctx.beginPath();
    ctx.ellipse(b.x + b.w * 0.5, b.y + b.h * 0.48, b.w * 0.12, b.h * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = alpha(s.bright, 0.8);
    ctx.lineWidth = 2;
    shape(ctx, b, [[0.2, 0.86], [0.42, 0.72], [0.58, 0.9], [0.8, 0.74]], false);
    ctx.stroke();
  },
  oracle(ctx, b, s) {
    ctx.strokeStyle = s.hue;
    ctx.lineWidth = Math.max(2.5, b.w * 0.06);
    ctx.beginPath();
    ctx.arc(b.x + b.w * 0.5, b.y + b.h * 0.44, Math.min(b.w, b.h) * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = alpha(s.bright, 0.55);
    ctx.fill();
    ctx.fillStyle = s.deep;
    shape(ctx, b, [[0.36, 0.88], [0.5, 0.56], [0.64, 0.88]]);
    ctx.fill();
    ctx.fillStyle = s.bright;
    shape(ctx, b, [[0.46, 0.3], [0.56, 0.42], [0.46, 0.54], [0.4, 0.42]]);
    ctx.fill();
  },
  serpent(ctx, b, s) {
    ctx.strokeStyle = s.hue;
    ctx.lineWidth = Math.max(4, b.w * 0.12);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x + b.w * 0.14, b.y + b.h * 0.88);
    ctx.bezierCurveTo(b.x + b.w * 0.9, b.y + b.h * 0.76, b.x + b.w * 0.1, b.y + b.h * 0.4, b.x + b.w * 0.78, b.y + b.h * 0.2);
    ctx.stroke();
    ctx.fillStyle = s.bright;
    ctx.beginPath();
    ctx.arc(b.x + b.w * 0.8, b.y + b.h * 0.18, b.w * 0.1, 0, Math.PI * 2);
    ctx.fill();
  },
  warden(ctx, b, s) {
    ctx.fillStyle = alpha(s.hue, 0.85);
    shape(ctx, b, [[0.5, 0.06], [0.84, 0.26], [0.84, 0.62], [0.5, 0.94], [0.16, 0.62], [0.16, 0.26]]);
    ctx.fill();
    ctx.fillStyle = s.bright;
    ctx.beginPath();
    ctx.arc(b.x + b.w * 0.5, b.y + b.h * 0.46, Math.min(b.w, b.h) * 0.2, Math.PI * 0.15, Math.PI * 1.85);
    ctx.fill();
    ctx.fillStyle = s.deep;
    ctx.beginPath();
    ctx.arc(b.x + b.w * 0.58, b.y + b.h * 0.42, Math.min(b.w, b.h) * 0.16, 0, Math.PI * 2);
    ctx.fill();
  },
  leviathan(ctx, b, s) {
    ctx.fillStyle = mix(s.hue, '#021c2c', 0.3);
    shape(ctx, b, [[0.05, 0.95], [0.2, 0.5], [0.46, 0.34], [0.72, 0.44], [0.9, 0.2], [0.95, 0.95]]);
    ctx.fill();
    ctx.fillStyle = s.bright;
    for (let i = 0; i < 4; i++) {
      shape(ctx, b, [[0.2 + i * 0.16, 0.52], [0.28 + i * 0.16, 0.3], [0.34 + i * 0.16, 0.52]]);
      ctx.fill();
    }
    ctx.fillStyle = '#021c2c';
    ctx.beginPath();
    ctx.arc(b.x + b.w * 0.22, b.y + b.h * 0.66, b.w * 0.05, 0, Math.PI * 2);
    ctx.fill();
  },
  sentry(ctx, b, s) {
    ctx.fillStyle = mix(s.hue, '#241903', 0.25);
    shape(ctx, b, [[0.24, 0.95], [0.24, 0.3], [0.5, 0.1], [0.76, 0.3], [0.76, 0.95]]);
    ctx.fill();
    ctx.fillStyle = alpha(s.bright, 0.75);
    shape(ctx, b, [[0.38, 0.9], [0.38, 0.38], [0.5, 0.28], [0.62, 0.38], [0.62, 0.9]]);
    ctx.fill();
  },
  mason(ctx, b, s) {
    ctx.fillStyle = mix(s.hue, '#2a1d04', 0.2);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        if ((row + col) % 2 === 1) continue;
        const u = 0.16 + col * 0.24;
        const v = 0.24 + row * 0.24;
        shape(ctx, b, [[u, v], [u + 0.2, v], [u + 0.2, v + 0.2], [u, v + 0.2]]);
        ctx.fill();
      }
    }
    ctx.strokeStyle = s.bright;
    ctx.lineWidth = 2;
    shape(ctx, b, [[0.16, 0.24], [0.84, 0.24], [0.84, 0.92], [0.16, 0.92]]);
    ctx.stroke();
  },
  wall(ctx, b, s) {
    ctx.fillStyle = mix(s.hue, '#241903', 0.3);
    shape(ctx, b, [[0.1, 0.95], [0.1, 0.24], [0.9, 0.24], [0.9, 0.95]]);
    ctx.fill();
    ctx.strokeStyle = alpha(s.bright, 0.7);
    ctx.lineWidth = 2;
    for (let i = 1; i < 3; i++) {
      shape(ctx, b, [[0.1, 0.24 + i * 0.24], [0.9, 0.24 + i * 0.24]], false);
      ctx.stroke();
    }
    shape(ctx, b, [[0.5, 0.24], [0.5, 0.48]], false);
    ctx.stroke();
    shape(ctx, b, [[0.3, 0.48], [0.3, 0.72]], false);
    ctx.stroke();
    shape(ctx, b, [[0.7, 0.72], [0.7, 0.95]], false);
    ctx.stroke();
  },
  monolith(ctx, b, s) {
    ctx.fillStyle = mix(s.hue, '#1d1402', 0.35);
    shape(ctx, b, [[0.32, 0.95], [0.26, 0.2], [0.5, 0.04], [0.74, 0.2], [0.68, 0.95]]);
    ctx.fill();
    ctx.fillStyle = s.bright;
    shape(ctx, b, [[0.44, 0.7], [0.5, 0.34], [0.56, 0.7], [0.5, 0.8]]);
    ctx.fill();
  },
  titan(ctx, b, s) {
    ctx.fillStyle = mix(s.hue, '#241903', 0.25);
    shape(ctx, b, [[0.14, 0.95], [0.2, 0.42], [0.36, 0.42], [0.36, 0.18], [0.64, 0.18], [0.64, 0.42], [0.8, 0.42], [0.86, 0.95]]);
    ctx.fill();
    ctx.fillStyle = s.bright;
    shape(ctx, b, [[0.42, 0.34], [0.5, 0.24], [0.58, 0.34], [0.5, 0.44]]);
    ctx.fill();
    ctx.fillStyle = alpha(s.bright, 0.6);
    shape(ctx, b, [[0.26, 0.56], [0.74, 0.56], [0.74, 0.66], [0.26, 0.66]]);
    ctx.fill();
  },
  scout(ctx, b, s) {
    ctx.strokeStyle = s.hue;
    ctx.lineWidth = Math.max(3, b.w * 0.08);
    ctx.lineCap = 'round';
    shape(ctx, b, [[0.2, 0.78], [0.5, 0.2], [0.8, 0.78]], false);
    ctx.stroke();
    ctx.fillStyle = s.bright;
    shape(ctx, b, [[0.5, 0.1], [0.62, 0.42], [0.5, 0.34], [0.38, 0.42]]);
    ctx.fill();
  },
  dancer(ctx, b, s) {
    ctx.strokeStyle = alpha(s.hue, 0.9);
    ctx.lineWidth = Math.max(3, b.w * 0.07);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(b.x + b.w * 0.5, b.y + b.h * 0.5, Math.min(b.w, b.h) * (0.16 + i * 0.13), Math.PI * (0.2 + i * 0.15), Math.PI * (1.5 + i * 0.1));
      ctx.stroke();
    }
    ctx.fillStyle = s.bright;
    ctx.beginPath();
    ctx.arc(b.x + b.w * 0.5, b.y + b.h * 0.5, b.w * 0.07, 0, Math.PI * 2);
    ctx.fill();
  },
  trickster(ctx, b, s) {
    ctx.fillStyle = alpha(s.hue, 0.85);
    shape(ctx, b, [[0.5, 0.08], [0.78, 0.46], [0.5, 0.56], [0.22, 0.46]]);
    ctx.fill();
    ctx.fillStyle = alpha(s.bright, 0.9);
    shape(ctx, b, [[0.5, 0.48], [0.7, 0.92], [0.5, 0.78], [0.3, 0.92]]);
    ctx.fill();
  },
  herald(ctx, b, s) {
    ctx.fillStyle = s.hue;
    shape(ctx, b, [[0.56, 0.06], [0.34, 0.5], [0.5, 0.5], [0.4, 0.94], [0.68, 0.44], [0.5, 0.44]]);
    ctx.fill();
    ctx.strokeStyle = alpha(s.bright, 0.8);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x + b.w * 0.5, b.y + b.h * 0.5, Math.min(b.w, b.h) * 0.44, 0, Math.PI * 2);
    ctx.stroke();
  },
  sovereign(ctx, b, s) {
    ctx.strokeStyle = alpha(s.hue, 0.9);
    ctx.lineWidth = Math.max(2.5, b.w * 0.06);
    ctx.beginPath();
    for (let i = 0; i <= 44; i++) {
      const t = i / 44;
      const a = t * Math.PI * 3.4;
      const rr = Math.min(b.w, b.h) * 0.46 * (1 - t * 0.78);
      const x = b.x + b.w * 0.5 + Math.cos(a) * rr;
      const y = b.y + b.h * 0.5 + Math.sin(a) * rr * 0.86;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = s.bright;
    shape(ctx, b, [[0.5, 0.3], [0.62, 0.5], [0.5, 0.7], [0.38, 0.5]]);
    ctx.fill();
  },
};

/** The art window of one card, motif plus its lit backdrop. */
export function drawMotif(ctx, def, rect) {
  const suit = SUITS[def.suit];
  const artBox = box(rect, 0.07, 0.085, 0.93, 0.495);
  ctx.save();
  roundRect(ctx, artBox.x, artBox.y, artBox.w, artBox.h, 6);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = vGrad(ctx, artBox.y, artBox.y + artBox.h, mix(suit.deep, '#000000', 0.25), mix(suit.deep, suit.hue, 0.28));
  ctx.fillRect(artBox.x, artBox.y, artBox.w, artBox.h);
  ctx.fillStyle = radial(ctx, artBox.x + artBox.w / 2, artBox.y + artBox.h * 0.8, artBox.w * 0.8, alpha(suit.hue, 0.4), alpha(suit.hue, 0));
  ctx.fillRect(artBox.x, artBox.y, artBox.w, artBox.h);
  const inner = { x: artBox.x + artBox.w * 0.08, y: artBox.y + artBox.h * 0.06, w: artBox.w * 0.84, h: artBox.h * 0.88 };
  withGlow(ctx, alpha(suit.hue, 0.8), 14, () => (MOTIFS[def.art] ?? MOTIFS.wisp)(ctx, inner, suit));
  ctx.restore();
  ctx.strokeStyle = alpha(suit.edge, 0.65);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/** The cost gem, top-left: the number a player checks first. */
function drawCost(ctx, cost, rect, suit, discounted) {
  const r = Math.min(rect.w, rect.h) * 0.125;
  const cx = rect.x + r + 5;
  const cy = rect.y + r + 5;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = discounted ? '#2f6f4a' : '#120a1e';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = discounted ? '#8ff0b4' : alpha(suit.edge, 0.9);
  ctx.stroke();
  ctx.font = font(800, r * 1.5, FONTS.ui);
  ctx.textBaseline = 'middle';
  strokedText(ctx, String(cost), cx, cy + 1, { fill: discounted ? '#d8ffe6' : '#ffeec9', width: 3 });
  ctx.restore();
}

/** Power (left) and Ward (right) along the card's foot, buffed values picked out in green. */
function drawStats(ctx, rect, power, ward, basePower, baseWard) {
  const size = Math.min(rect.w, rect.h) * 0.145;
  const y = rect.y + rect.h - size - 4;
  const left = { x: rect.x + 6, y, w: size * 1.65, h: size * 1.35 };
  const right = { x: rect.x + rect.w - size * 1.65 - 6, y, w: size * 1.65, h: size * 1.35 };

  ctx.save();
  ctx.fillStyle = 'rgba(12,6,20,0.88)';
  shape(ctx, left, [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]);
  ctx.fill();
  ctx.strokeStyle = power > basePower ? '#8ff0b4' : '#e8cf9a';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = 'rgba(12,6,20,0.88)';
  shape(ctx, right, [[0.5, 0], [1, 0.22], [1, 0.62], [0.5, 1], [0, 0.62], [0, 0.22]]);
  ctx.fill();
  ctx.strokeStyle = ward > baseWard ? '#8ff0b4' : '#9fd0ff';
  ctx.stroke();

  ctx.font = font(800, size * 1.05, FONTS.ui);
  ctx.textBaseline = 'middle';
  strokedText(ctx, String(power), left.x + left.w / 2, left.y + left.h / 2 + 1, { fill: power > basePower ? '#c9ffdc' : '#ffe6b4', width: 3 });
  strokedText(ctx, String(ward), right.x + right.w / 2, right.y + right.h / 2 + 1, { fill: ward > baseWard ? '#c9ffdc' : '#d6ecff', width: 3 });
  ctx.restore();
}

/**
 * One card face. `card` may be a hand card (def + base stats) or a sigil on the table (live power
 * and ward); `opts` carries the state the table wants shown: selection, attunement discount,
 * kindling, and whether the rules text has room.
 */
export function drawCardFace(ctx, card, rect, opts = {}) {
  const def = card.def ?? card;
  const suit = SUITS[def.suit];
  const power = card.power ?? def.power;
  const ward = card.ward ?? def.ward;
  const compact = opts.compact ?? rect.h < 185;

  ctx.save();
  framePath(ctx, rect, def.suit);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = vGrad(ctx, rect.y, rect.y + rect.h, mix('#1a1226', suit.hue, 0.16), mix('#0d0716', suit.deep, 0.5));
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  // A faint weave, so the stock reads as card and not as flat fill.
  ctx.globalAlpha = 0.07;
  ctx.strokeStyle = suit.bright;
  ctx.lineWidth = 1;
  for (let y = rect.y + 6; y < rect.y + rect.h; y += 7) {
    ctx.beginPath();
    ctx.moveTo(rect.x, y);
    ctx.lineTo(rect.x + rect.w, y - 10);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  framePath(ctx, rect, def.suit);
  ctx.lineWidth = 3;
  ctx.strokeStyle = opts.selected ? '#ffe9b0' : alpha(suit.edge, 0.85);
  ctx.stroke();
  framePath(ctx, { x: rect.x + 4, y: rect.y + 4, w: rect.w - 8, h: rect.h - 8 }, def.suit);
  ctx.lineWidth = 1;
  ctx.strokeStyle = alpha(suit.bright, 0.3);
  ctx.stroke();

  drawMotif(ctx, def, rect);

  // Name banner
  const nameY = rect.y + rect.h * 0.555;
  ctx.fillStyle = alpha(suit.deep, 0.85);
  roundRect(ctx, rect.x + 6, nameY - rect.h * 0.055, rect.w - 12, rect.h * 0.085, 4);
  ctx.fill();
  let nameSize = Math.max(10, rect.w * 0.098);
  ctx.font = font(700, nameSize, FONTS.display);
  while (ctx.measureText(def.name).width > rect.w - 20 && nameSize > 8) {
    nameSize -= 0.6;
    ctx.font = font(700, nameSize, FONTS.display);
  }
  ctx.textBaseline = 'middle';
  strokedText(ctx, def.name, rect.x + rect.w / 2, nameY - rect.h * 0.012, { fill: suit.bright, width: 3 });

  // Rules text
  const textTop = rect.y + rect.h * 0.625;
  const textSize = Math.max(8.5, rect.w * (compact ? 0.072 : 0.079));
  ctx.font = font(500, textSize, FONTS.ui);
  const lines = wrapText(ctx, def.text, rect.w - 18, compact ? 2 : 3);
  ctx.textBaseline = 'top';
  ctx.textAlign = 'center';
  ctx.fillStyle = alpha(suit.bright, 0.92);
  lines.forEach((line, i) => ctx.fillText(line, rect.x + rect.w / 2, textTop + i * (textSize + 2)));
  ctx.textAlign = 'left';

  drawCost(ctx, opts.cost ?? def.cost, rect, suit, opts.discounted);
  suitGlyph(ctx, def.suit, rect.x + rect.w - Math.min(rect.w, rect.h) * 0.13 - 5, rect.y + Math.min(rect.w, rect.h) * 0.13 + 5, Math.min(rect.w, rect.h) * 0.105, suit.hue);
  drawStats(ctx, rect, power, ward, def.power, def.ward + (opts.wardBase ?? 0));

  if (opts.kindled) {
    framePath(ctx, rect, def.suit);
    ctx.fillStyle = 'rgba(8,6,20,0.52)';
    ctx.fill();
    ctx.font = font(700, Math.max(9, rect.w * 0.085), FONTS.ui);
    strokedText(ctx, 'KINDLING', rect.x + rect.w / 2, rect.y + rect.h * 0.5, { fill: '#b9a7d8', width: 4 });
  }
  if (opts.struck) {
    framePath(ctx, rect, def.suit);
    ctx.fillStyle = 'rgba(8,6,20,0.26)';
    ctx.fill();
  }
  ctx.restore();
}

/** The back of a card: what an opponent's hand and both draw piles show. */
export function drawCardBack(ctx, rect, opts = {}) {
  ctx.save();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = vGrad(ctx, rect.y, rect.y + rect.h, '#2b1b46', '#140b26');
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  ctx.strokeStyle = 'rgba(255,196,120,0.4)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i <= 4; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, (Math.min(rect.w, rect.h) / 2) * (i / 4.4), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = radial(ctx, cx, cy, rect.w * 0.6, 'rgba(255,180,100,0.35)', 'rgba(255,180,100,0)');
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  withGlow(ctx, 'rgba(255,196,120,0.9)', 10, () => {
    ctx.fillStyle = '#ffc46b';
    const r = Math.min(rect.w, rect.h) * 0.19;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.5);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r * 1.5);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fill();
  });
  innerShade(ctx, rect.x, rect.y, rect.w, rect.h, 0.5);
  ctx.restore();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.lineWidth = 2;
  ctx.strokeStyle = opts.highlight ? '#ffd79b' : 'rgba(176,140,220,0.55)';
  ctx.stroke();
  ctx.restore();
}

/** A card mid-flip: the face when it has turned past halfway, the back before that. */
export function drawCardFlipping(ctx, card, rect, flip, opts = {}) {
  const k = Math.abs(Math.cos(flip * Math.PI));
  const w = Math.max(2, rect.w * k);
  const shrunk = { x: rect.x + (rect.w - w) / 2, y: rect.y, w, h: rect.h };
  if (flip < 0.5) drawCardBack(ctx, shrunk, opts);
  else drawCardFace(ctx, card, shrunk, opts);
}
