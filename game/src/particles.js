// Embers and dust. A slow field of motes drifts across the observatory the whole time, and bursts
// are thrown on top of it when a sigil lands, dies or wins the duel.

/** A particle field: one of these for the background, one for burst effects. */
export function createField(capacity = 320) {
  return { parts: [], capacity };
}

function spawn(field, part) {
  if (field.parts.length >= field.capacity) field.parts.shift();
  field.parts.push(part);
}

/** Fill the field with the ambient motes that hang over the table. */
export function seedAmbient(field, rng, width, height, count = 90) {
  for (let i = 0; i < count; i++) {
    spawn(field, {
      kind: 'mote',
      x: rng.float() * width,
      y: rng.float() * height,
      vx: (rng.float() - 0.5) * 9,
      vy: -5 - rng.float() * 16,
      r: 0.8 + rng.float() * 2.1,
      life: 0,
      ttl: 6 + rng.float() * 9,
      colour: rng.float() < 0.3 ? '#9fd8ff' : '#ffb469',
      alpha: 0.25 + rng.float() * 0.5,
      wob: rng.float() * 6.28,
    });
  }
}

/** A spray of sparks: the colour and count say what happened. */
export function burst(field, x, y, opts = {}) {
  const n = opts.count ?? 18;
  for (let i = 0; i < n; i++) {
    const a = (opts.angle ?? Math.PI * 2) * (i / n) + (opts.spin ?? 0);
    const speed = (opts.speed ?? 150) * (0.45 + Math.random() * 0.8);
    spawn(field, {
      kind: 'spark',
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - (opts.rise ?? 20),
      r: opts.size ?? 2.6,
      life: 0,
      ttl: opts.ttl ?? 0.75,
      colour: opts.colour ?? '#ffcf86',
      alpha: 1,
      gravity: opts.gravity ?? 320,
      wob: 0,
    });
  }
}

/** Slow drifting shards for the win flourish. */
export function glassfall(field, width, opts = {}) {
  for (let i = 0; i < (opts.count ?? 40); i++) {
    spawn(field, {
      kind: 'shard',
      x: Math.random() * width,
      y: -20 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 26,
      vy: 70 + Math.random() * 120,
      r: 3 + Math.random() * 5,
      life: 0,
      ttl: 4.2,
      colour: opts.colour ?? '#ffd79b',
      alpha: 0.9,
      gravity: 24,
      wob: Math.random() * 6.28,
    });
  }
}

/** Advance the field; motes that leave the top are respawned at the bottom. */
export function updateField(field, dt, width, height) {
  for (let i = field.parts.length - 1; i >= 0; i--) {
    const p = field.parts[i];
    p.life += dt;
    p.wob += dt * 2;
    p.x += (p.vx + (p.kind === 'mote' ? Math.sin(p.wob) * 7 : 0)) * dt;
    p.y += p.vy * dt;
    if (p.gravity) p.vy += p.gravity * dt;
    if (p.kind === 'mote' && (p.y < -10 || p.life > p.ttl)) {
      p.x = Math.random() * width;
      p.y = height + 8;
      p.life = 0;
    } else if (p.kind !== 'mote' && p.life >= p.ttl) {
      field.parts.splice(i, 1);
    }
  }
}

/** Draw every particle with additive light, so sparks read as glow and not as paint. */
export function drawField(ctx, field) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of field.parts) {
    const k = p.kind === 'mote' ? 1 : 1 - p.life / p.ttl;
    ctx.globalAlpha = Math.max(0, p.alpha * (p.kind === 'mote' ? 0.55 + Math.sin(p.wob) * 0.3 : k));
    ctx.fillStyle = p.colour;
    if (p.kind === 'shard') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.wob);
      ctx.fillRect(-p.r * 0.35, -p.r, p.r * 0.7, p.r * 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (p.kind === 'spark' ? 0.4 + k : 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
