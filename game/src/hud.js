// Everything drawn over or instead of the table: the title screen, the rules scroll, the card
// inspector, the turn banner and the win and loss screens with their final tallies.

import { CARDS, KEYWORDS, SUITS, SUIT_ORDER } from './cards.js';
import { drawCardFace, suitGlyph } from './cardart.js';
import { alpha, font, FONTS, mix, radial, roundRect, strokedText, vGrad, withGlow, wrapText } from './draw.js';
import { VIEW } from './layout.js';

/** A soft dark wash over the table, so overlay text always reads. */
function veil(ctx, strength = 0.78) {
  ctx.fillStyle = `rgba(6,4,12,${strength})`;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = radial(ctx, VIEW.w / 2, VIEW.h * 0.4, 760, 'rgba(255,182,104,0.12)', 'rgba(255,182,104,0)');
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

/** A button, the one shape every overlay uses. */
export function drawButton(ctx, rect, label, hint, opts = {}) {
  ctx.save();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fillStyle = opts.hot ? 'rgba(255,196,110,0.92)' : 'rgba(34,20,52,0.92)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = opts.hot ? '#ffe3ae' : 'rgba(198,158,255,0.6)';
  ctx.shadowColor = opts.hot ? '#ffb45c' : 'transparent';
  ctx.shadowBlur = opts.hot ? 22 : 0;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font(800, 19, FONTS.ui);
  ctx.fillStyle = opts.hot ? '#2a1206' : '#ffd79b';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (hint ? 7 : 0));
  if (hint) {
    ctx.font = font(600, 11, FONTS.ui);
    ctx.fillStyle = opts.hot ? 'rgba(42,18,6,0.78)' : 'rgba(200,178,238,0.7)';
    ctx.fillText(hint, rect.x + rect.w / 2, rect.y + rect.h / 2 + 13);
  }
  ctx.textAlign = 'left';
  ctx.restore();
}

export const TITLE_BUTTONS = {
  start: { x: VIEW.w / 2 - 230, y: 566, w: 214, h: 58 },
  rules: { x: VIEW.w / 2 + 16, y: 566, w: 214, h: 58 },
};

/** The title screen: the observatory, the four suits and the way in. */
export function drawTitleScreen(ctx, t, ui) {
  ctx.fillStyle = vGrad(ctx, 0, VIEW.h, '#1b1030', '#06040c');
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // The broken dome behind the title.
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = '#4a3570';
  ctx.lineWidth = 2;
  for (let i = 0; i < 10; i++) {
    ctx.beginPath();
    ctx.arc(VIEW.w / 2, 940, 260 + i * 120, Math.PI * 1.04, Math.PI * 1.96);
    ctx.stroke();
  }
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * (1.04 + (0.92 * i) / 12);
    ctx.beginPath();
    ctx.moveTo(VIEW.w / 2 + Math.cos(a) * 260, 940 + Math.sin(a) * 260);
    ctx.lineTo(VIEW.w / 2 + Math.cos(a) * 1500, 940 + Math.sin(a) * 1500);
    ctx.stroke();
  }
  ctx.restore();

  const pulse = 0.85 + Math.sin(t * 1.1) * 0.15;
  ctx.fillStyle = radial(ctx, VIEW.w / 2, 250, 620 * pulse, 'rgba(255,184,104,0.3)', 'rgba(255,184,104,0)');
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // The hanging lantern.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,200,140,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(VIEW.w / 2, 0);
  ctx.lineTo(VIEW.w / 2, 132);
  ctx.stroke();
  withGlow(ctx, 'rgba(255,188,108,0.95)', 50 + Math.sin(t * 2) * 14, () => {
    ctx.fillStyle = '#ffc46b';
    ctx.beginPath();
    ctx.moveTo(VIEW.w / 2, 132);
    ctx.lineTo(VIEW.w / 2 + 30, 176);
    ctx.lineTo(VIEW.w / 2, 232);
    ctx.lineTo(VIEW.w / 2 - 30, 176);
    ctx.closePath();
    ctx.fill();
  });
  ctx.restore();

  // Three cards fanned under the title, as a showcase of the art.
  const showcase = ['magmaheart', 'leviathan', 'stonewake'].map((id) => CARDS.find((c) => c.id === id));
  showcase.forEach((def, i) => {
    const angle = (i - 1) * 0.17;
    const float = Math.sin(t * 1.3 + i * 1.7) * 7;
    ctx.save();
    ctx.translate(VIEW.w / 2 + (i - 1) * 215, 420 + Math.abs(i - 1) * 18 + float);
    ctx.rotate(angle);
    drawCardFace(ctx, def, { x: -78, y: -108, w: 156, h: 216 }, {});
    ctx.restore();
  });

  // Title
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font(800, 92, FONTS.display);
  ctx.letterSpacing = '14px';
  withGlow(ctx, 'rgba(255,186,104,0.9)', 44, () => {
    strokedText(ctx, 'LUMENFALL', VIEW.w / 2, 168, { fill: '#ffe2ad', outline: 'rgba(40,16,4,0.9)', width: 8 });
  });
  ctx.letterSpacing = '0px';
  ctx.font = font(600, 19, FONTS.display);
  ctx.fillStyle = '#c9aef0';
  ctx.fillText('A duel of sigils in the sinking observatory', VIEW.w / 2, 232);

  // The four suits, named and shaped.
  SUIT_ORDER.forEach((id, i) => {
    const suit = SUITS[id];
    const x = VIEW.w / 2 - 300 + i * 200;
    withGlow(ctx, alpha(suit.hue, 0.9), 16, () => suitGlyph(ctx, id, x, 286, 15, suit.hue));
    ctx.font = font(700, 14, FONTS.ui);
    ctx.fillStyle = suit.bright;
    ctx.fillText(suit.name, x + 46, 281);
    ctx.font = font(500, 10.5, FONTS.ui);
    ctx.fillStyle = alpha(suit.bright, 0.6);
    ctx.fillText(suit.motto, x + 46, 297);
  });
  ctx.restore();

  drawButton(ctx, TITLE_BUTTONS.start, 'ENTER THE DUEL', 'ENTER or click', { hot: ui.hoverButton === 'start' });
  drawButton(ctx, TITLE_BUTTONS.rules, 'HOW TO PLAY', 'R', { hot: ui.hoverButton === 'rules' });

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = font(600, 12.5, FONTS.ui);
  ctx.fillStyle = '#8a74b4';
  ctx.fillText(`Seed ${ui.seedText}  ·  mouse or keyboard  ·  1-8 pick a sigil  ·  A/D choose a lane  ·  M mutes`, VIEW.w / 2, 672);
  ctx.font = font(500, 11.5, FONTS.ui);
  ctx.fillStyle = '#6b5a8c';
  ctx.fillText('Original game, art and sound — no assets but code. Built for make.fun.', VIEW.w / 2, 700);
  ctx.textAlign = 'left';
  ctx.restore();
}

const RULES_LINES = [
  ['h', 'The duel'],
  ['p', 'You and the Hollow Warden each hold 24 Light. Drop the Warden to zero and the observatory is yours.'],
  ['p', 'Lumen is your energy: 1 on the first round, one more each round, up to 10, and it refills every turn.'],
  ['h', 'Setting sigils'],
  ['p', 'Click a sigil in your hand (or press 1-8), then click an open lane (or A/D then ENTER) to set it. A sigil holds that lane until it falls.'],
  ['p', 'A sigil is Kindling the turn it lands — it cannot strike until your next turn, unless it has Swift.'],
  ['h', 'The Prism Row'],
  ['p', 'Each lane favours one suit. A sigil of that suit costs 1 less there and fires its Attuned line. The whole row shifts one lane along every round, so plan a turn ahead.'],
  ['h', 'Resonance'],
  ['p', 'Set a sigil beside a friendly sigil of the same suit and its Resonance line fires: extra Power, a card, a Lumen, or an immediate strike.'],
  ['h', 'Striking'],
  ['p', 'When you end your turn, every ready sigil strikes its own lane. Against a facing sigil both trade damage; against an open lane the damage hits Light.'],
  ['h', 'Keywords'],
  ...Object.values(KEYWORDS).map((line) => ['k', line]),
  ['h', 'Controls'],
  ['p', 'Mouse: hover to read, click to pick, click a lane to set, click STRIKE & END TURN to finish.'],
  ['p', 'Keyboard: 1-8 pick · A/D or ←/→ choose lane · ENTER set · E or SPACE end turn · X cancel · R rules · M mute · N new duel.'],
];

/** The rules scroll, laid out over the table. */
export function drawRules(ctx, ui) {
  veil(ctx, 0.9);
  ctx.save();
  roundRect(ctx, 150, 36, VIEW.w - 300, VIEW.h - 112, 16);
  ctx.fillStyle = 'rgba(18,11,32,0.96)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(198,158,255,0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.textBaseline = 'top';
  ctx.font = font(800, 30, FONTS.display);
  ctx.fillStyle = '#ffe2ad';
  ctx.fillText('How LUMENFALL is played', 188, 62);

  let y = 112;
  for (const [kind, text] of RULES_LINES) {
    if (kind === 'h') {
      y += 8;
      ctx.font = font(800, 15, FONTS.ui);
      ctx.fillStyle = '#ffbe74';
      ctx.fillText(text.toUpperCase(), 188, y);
      y += 22;
    } else {
      ctx.font = font(kind === 'k' ? 600 : 500, 13.5, FONTS.ui);
      ctx.fillStyle = kind === 'k' ? '#c7e8ff' : '#ddd0f6';
      for (const line of wrapText(ctx, text, VIEW.w - 400, 3)) {
        ctx.fillText(line, kind === 'k' ? 204 : 188, y);
        y += 19;
      }
    }
  }
  ctx.restore();
  drawButton(ctx, { x: VIEW.w / 2 - 110, y: VIEW.h - 68, w: 220, h: 46 }, 'BACK', 'R or ESC', { hot: ui.hoverButton === 'close' });
}

/** The inspector: the card under the pointer, blown up with its keywords spelled out. */
export function drawInspector(ctx, card, rect) {
  if (!card) return;
  const def = card.def ?? card;
  ctx.save();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fillStyle = 'rgba(16,10,28,0.9)';
  ctx.fill();
  ctx.strokeStyle = alpha(SUITS[def.suit].edge, 0.6);
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const cardRect = { x: rect.x + 10, y: rect.y + 10, w: 104, h: 142 };
  drawCardFace(ctx, card, cardRect, { compact: true });

  const tx = cardRect.x + cardRect.w + 12;
  ctx.textBaseline = 'top';
  ctx.font = font(700, 13.5, FONTS.display);
  ctx.fillStyle = SUITS[def.suit].bright;
  let y = rect.y + 12;
  for (const line of wrapText(ctx, def.name, rect.w - cardRect.w - 32, 2)) {
    ctx.fillText(line, tx, y);
    y += 16;
  }
  ctx.font = font(600, 11, FONTS.ui);
  ctx.fillStyle = alpha(SUITS[def.suit].hue, 0.9);
  ctx.fillText(`${SUITS[def.suit].name} · cost ${def.cost} · ${def.power}/${def.ward}`, tx, y + 2);
  y += 22;
  ctx.font = font(500, 11, FONTS.ui);
  ctx.fillStyle = '#cfc0ee';
  for (const line of wrapText(ctx, def.text, rect.w - cardRect.w - 32, 4)) {
    ctx.fillText(line, tx, y);
    y += 15;
  }
  for (const key of def.keys) {
    ctx.fillStyle = '#9ed8ff';
    for (const line of wrapText(ctx, KEYWORDS[key] ?? key, rect.w - cardRect.w - 32, 2)) {
      ctx.fillText(line, tx, y);
      y += 15;
    }
  }
  ctx.restore();
}

/** The banner that sweeps the table when the turn changes. */
export function drawTurnBanner(ctx, text, k, tint = '#ffd79b') {
  if (k <= 0) return;
  const ease = k < 0.2 ? k / 0.2 : k > 0.75 ? (1 - k) / 0.25 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, ease));
  const y = VIEW.h / 2 - 46;
  ctx.fillStyle = 'rgba(8,4,16,0.74)';
  ctx.fillRect(0, y, VIEW.w, 92);
  ctx.fillStyle = alpha(tint, 0.18);
  ctx.fillRect(0, y, VIEW.w * Math.min(1, k * 2.2), 92);
  ctx.strokeStyle = alpha(tint, 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(VIEW.w, y);
  ctx.moveTo(0, y + 92);
  ctx.lineTo(VIEW.w, y + 92);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font(800, 46, FONTS.display);
  ctx.letterSpacing = '8px';
  strokedText(ctx, text, VIEW.w / 2, y + 46, { fill: tint, outline: 'rgba(10,4,16,0.9)', width: 7 });
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
  ctx.restore();
}

export const END_BUTTONS = {
  again: { x: VIEW.w / 2 - 230, y: 626, w: 214, h: 54 },
  title: { x: VIEW.w / 2 + 16, y: 626, w: 214, h: 54 },
};

/** The win or loss screen, with the tally of the duel just fought. */
export function drawEndScreen(ctx, state, t, ui) {
  const won = state.winner === 'you';
  veil(ctx, 0.84);

  if (won) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + t * 0.35;
      ctx.strokeStyle = i % 2 ? 'rgba(255,196,110,0.5)' : 'rgba(255,230,180,0.3)';
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(VIEW.w / 2, 250);
      ctx.lineTo(VIEW.w / 2 + Math.cos(a) * 900, 250 + Math.sin(a) * 900);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = font(800, 76, FONTS.display);
  ctx.letterSpacing = '10px';
  const tint = won ? '#ffe2ad' : '#b9a0ff';
  withGlow(ctx, alpha(tint, 0.9), 40, () => {
    strokedText(ctx, won ? 'THE LIGHT HOLDS' : 'THE LANTERN GUTTERS', VIEW.w / 2, 168, { fill: tint, outline: 'rgba(12,5,20,0.9)', width: 8 });
  });
  ctx.letterSpacing = '0px';
  ctx.font = font(600, 19, FONTS.display);
  ctx.fillStyle = won ? '#d9c2ff' : '#a78fd4';
  ctx.fillText(
    won ? 'The Hollow Warden folds into ash and the observatory steadies.' : 'The Warden sets the last sigil, and the dome goes dark.',
    VIEW.w / 2, 226,
  );
  ctx.restore();

  const stats = state.stats.you;
  const foeStats = state.stats.foe;
  const rows = [
    ['Rounds fought', String(state.round)],
    ['Light left', `${Math.max(0, state.you.light)} / ${state.you.lightMax}`],
    ['Warden’s Light', `${Math.max(0, state.foe.light)} / ${state.foe.lightMax}`],
    ['Damage dealt', String(stats.damage)],
    ['Damage taken', String(foeStats.damage)],
    ['Sigils set', String(stats.set)],
    ['Resonances rung', String(stats.resonance)],
    ['Lanes attuned', String(stats.attuned)],
    ['Heaviest blow', String(stats.best)],
    ['Seed', state.seedText],
  ];

  ctx.save();
  const panel = { x: VIEW.w / 2 - 300, y: 278, w: 600, h: 318 };
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 14);
  ctx.fillStyle = 'rgba(18,11,32,0.92)';
  ctx.fill();
  ctx.strokeStyle = alpha(tint, 0.5);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.font = font(800, 14, FONTS.ui);
  ctx.fillStyle = alpha(tint, 0.85);
  ctx.textBaseline = 'top';
  ctx.fillText('DUEL RECORD', panel.x + 26, panel.y + 18);
  rows.forEach((row, i) => {
    const col = i % 2;
    const line = Math.floor(i / 2);
    const x = panel.x + 26 + col * 290;
    const y = panel.y + 52 + line * 50;
    ctx.font = font(600, 12, FONTS.ui);
    ctx.fillStyle = '#9b86c4';
    ctx.fillText(row[0], x, y);
    ctx.font = font(800, 24, FONTS.display);
    ctx.fillStyle = '#f2e4ff';
    ctx.fillText(row[1], x, y + 16);
  });
  ctx.restore();

  drawButton(ctx, END_BUTTONS.again, 'DUEL AGAIN', 'ENTER', { hot: ui.hoverButton === 'again' });
  drawButton(ctx, END_BUTTONS.title, 'TITLE SCREEN', 'ESC', { hot: ui.hoverButton === 'title' });
}

/** The key hints along the foot of the table. */
export function drawHelpBar(ctx, text) {
  ctx.save();
  ctx.font = font(600, 11.5, FONTS.ui);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(150,126,196,0.7)';
  ctx.fillText(text, VIEW.w / 2, VIEW.h - 7);
  ctx.textAlign = 'left';
  ctx.restore();
}
