// Shared canvas primitives: the fonts, the rounded and notched shapes, gradients, glows and the
// text measurement every other drawing file leans on. Keeping them here means the card art, the
// table and the overlays all speak the same visual language.

export const FONTS = {
  display: '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
  ui: '"Avenir Next", "Segoe UI", Roboto, system-ui, sans-serif',
};

export const font = (weight, size, family = FONTS.ui) => `${weight} ${size}px ${family}`;

/** A rounded rectangle path. */
export function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/** A rectangle with its corners cut off at 45 degrees — the Ember and Gale frames. */
export function notchRect(ctx, x, y, w, h, cut, corners = [1, 1, 1, 1]) {
  const [tl, tr, br, bl] = corners;
  ctx.beginPath();
  ctx.moveTo(x + (tl ? cut : 0), y);
  ctx.lineTo(x + w - (tr ? cut : 0), y);
  if (tr) ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h - (br ? cut : 0));
  if (br) ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x + (bl ? cut : 0), y + h);
  if (bl) ctx.lineTo(x, y + h - cut);
  ctx.lineTo(x, y + (tl ? cut : 0));
  ctx.closePath();
}

/** A vertical gradient between two colours. */
export function vGrad(ctx, y0, y1, from, to) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  return g;
}

/** A radial glow centred on a point. */
export function radial(ctx, x, y, r, from, to) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  return g;
}

/** Run `fn` with a shadow colour set, so a shape paints with light around it. */
export function withGlow(ctx, colour, blur, fn) {
  ctx.save();
  ctx.shadowColor = colour;
  ctx.shadowBlur = blur;
  fn();
  ctx.restore();
}

/** Draw a path from normalised points inside a box — how every card motif is described. */
export function shape(ctx, box, points, close = true) {
  ctx.beginPath();
  points.forEach(([u, v], i) => {
    const x = box.x + u * box.w;
    const y = box.y + v * box.h;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  if (close) ctx.closePath();
}

/** Text broken into lines that fit `width`, at the font already set on the context. */
export function wrapText(ctx, text, width, maxLines = 3) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= width || !line) line = candidate;
    else {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  return lines.slice(0, maxLines);
}

/** Centred text with a dark outline, legible over any art. */
export function strokedText(ctx, text, x, y, { fill = '#fff', outline = 'rgba(6,3,12,0.9)', width = 4, align = 'center' } = {}) {
  ctx.save();
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = outline;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** A soft inner shadow inside a path already on the context, for depth in panels and slots. */
export function innerShade(ctx, x, y, w, h, strength = 0.5) {
  ctx.save();
  ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, `rgba(0,0,0,${strength})`);
  g.addColorStop(0.45, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength * 0.8})`);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/** Mix two hex colours; used for suit tints over the neutral card stock. */
export function mix(a, b, k) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * k));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** A hex colour at an alpha, as an rgba string. */
export function alpha(hex, a) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${a})`;
}
