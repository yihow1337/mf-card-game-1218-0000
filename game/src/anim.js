// The motion layer: tweens, delayed steps, floating numbers and table shake. Every card that
// slides, flips, lifts or snaps does it by a tween on its own `view` object, so the table draws
// whatever the current frame says and never has to know what is in flight.

const EASE = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2),
  outCubic: (t) => 1 - (1 - t) ** 3,
  outBack: (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2,
  outElastic: (t) => (t === 0 || t === 1 ? t : 2 ** (-9 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1),
  outBounce: (t) => {
    if (t < 1 / 2.75) return 7.5625 * t * t;
    if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
    if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
    return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
  },
};

/** A motion stage: hold one of these for the whole session and update it once a frame. */
export function createStage() {
  return { tweens: [], timers: [], floats: [], rings: [], shake: 0, shakeSeed: 0, time: 0 };
}

/** Tween numeric properties of `obj` towards `to` over `dur` seconds. */
export function tween(stage, obj, to, opts = {}) {
  const entry = {
    obj,
    to,
    from: {},
    dur: Math.max(0.0001, opts.dur ?? 0.3),
    delay: opts.delay ?? 0,
    ease: EASE[opts.ease ?? 'outCubic'] ?? EASE.outCubic,
    t: 0,
    started: false,
    onDone: opts.onDone,
    tag: opts.tag,
  };
  if (opts.replace !== false) {
    for (const old of stage.tweens) {
      if (old.obj !== obj) continue;
      for (const key of Object.keys(to)) delete old.to[key];
    }
  }
  stage.tweens.push(entry);
  return entry;
}

/** Run `fn` after `delay` seconds — the backbone of every scripted combat beat. */
export function after(stage, delay, fn) {
  stage.timers.push({ t: 0, delay, fn });
}

/** Cancel everything in flight (a new duel, or the title screen). */
export function clearStage(stage) {
  stage.tweens.length = 0;
  stage.timers.length = 0;
  stage.floats.length = 0;
  stage.rings.length = 0;
  stage.shake = 0;
}

/** A number or word that rises off the table and fades: damage, mends, Resonance. */
export function floatText(stage, text, x, y, opts = {}) {
  stage.floats.push({
    text, x, y,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? -46,
    life: 0,
    ttl: opts.ttl ?? 1.1,
    colour: opts.colour ?? '#fff3d4',
    size: opts.size ?? 30,
    weight: opts.weight ?? 700,
    delay: opts.delay ?? 0,
  });
}

/** An expanding ring of light: strikes, attunements, the win flourish. */
export function shockRing(stage, x, y, opts = {}) {
  stage.rings.push({
    x, y,
    r: opts.r ?? 10,
    r1: opts.r1 ?? 120,
    life: 0,
    ttl: opts.ttl ?? 0.5,
    colour: opts.colour ?? '#ffd59a',
    width: opts.width ?? 3,
    delay: opts.delay ?? 0,
  });
}

/** Knock the whole table; the biggest hits knock it hardest. */
export function shakeTable(stage, amount) {
  stage.shake = Math.min(26, stage.shake + amount);
  stage.shakeSeed = (stage.shakeSeed + 7.31) % 1000;
}

/** Advance every tween, timer, float and ring by `dt` seconds. */
export function updateStage(stage, dt) {
  stage.time += dt;

  for (let i = stage.tweens.length - 1; i >= 0; i--) {
    const tw = stage.tweens[i];
    if (tw.delay > 0) {
      tw.delay -= dt;
      continue;
    }
    if (!tw.started) {
      for (const key of Object.keys(tw.to)) tw.from[key] = tw.obj[key] ?? 0;
      tw.started = true;
    }
    tw.t += dt;
    const k = tw.ease(Math.min(1, tw.t / tw.dur));
    for (const key of Object.keys(tw.to)) tw.obj[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * k;
    if (tw.t >= tw.dur) {
      for (const key of Object.keys(tw.to)) tw.obj[key] = tw.to[key];
      stage.tweens.splice(i, 1);
      tw.onDone?.();
    }
  }

  for (let i = stage.timers.length - 1; i >= 0; i--) {
    const timer = stage.timers[i];
    timer.t += dt;
    if (timer.t >= timer.delay) {
      stage.timers.splice(i, 1);
      timer.fn();
    }
  }

  for (let i = stage.floats.length - 1; i >= 0; i--) {
    const f = stage.floats[i];
    if (f.delay > 0) {
      f.delay -= dt;
      continue;
    }
    f.life += dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vy += 34 * dt;
    if (f.life >= f.ttl) stage.floats.splice(i, 1);
  }

  for (let i = stage.rings.length - 1; i >= 0; i--) {
    const ring = stage.rings[i];
    if (ring.delay > 0) {
      ring.delay -= dt;
      continue;
    }
    ring.life += dt;
    if (ring.life >= ring.ttl) stage.rings.splice(i, 1);
  }

  stage.shake = Math.max(0, stage.shake - dt * 46);
}

/** The pixel offset the table is drawn at this frame. */
export function shakeOffset(stage) {
  if (stage.shake <= 0) return { x: 0, y: 0 };
  const t = stage.time * 47 + stage.shakeSeed;
  return { x: Math.sin(t) * stage.shake, y: Math.cos(t * 1.37) * stage.shake * 0.6 };
}

/** Draw the floating numbers and rings over everything else. */
export function drawStage(ctx, stage) {
  for (const ring of stage.rings) {
    if (ring.delay > 0) continue;
    const k = ring.life / ring.ttl;
    ctx.save();
    ctx.globalAlpha = (1 - k) * 0.9;
    ctx.strokeStyle = ring.colour;
    ctx.lineWidth = ring.width * (1 - k * 0.6);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r + (ring.r1 - ring.r) * EASE.outCubic(k), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const f of stage.floats) {
    if (f.delay > 0) continue;
    const k = f.life / f.ttl;
    ctx.save();
    ctx.globalAlpha = k < 0.15 ? k / 0.15 : 1 - ((k - 0.15) / 0.85) ** 2;
    ctx.font = `${f.weight} ${f.size}px "Iowan Old Style", Palatino, Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(8,4,16,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.colour;
    ctx.shadowColor = f.colour;
    ctx.shadowBlur = 16;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

export { EASE };
