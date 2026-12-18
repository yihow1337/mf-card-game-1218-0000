// The loop. It owns the scene (title, duel, rules, end), the pointer and keyboard state, and the
// `fx` sink that turns what the rules did into motion, sparks and sound. Rules decide; this file
// performs. Cards ease towards the slots layout.js gives them, so a hand that changes shape — a
// draw, a card set, a sigil washed back — rearranges itself without anyone scripting it.

import { after, clearStage, createStage, drawStage, floatText, shakeOffset, shakeTable, shockRing, tween, updateStage } from './anim.js';
import { chooseBestPlay, thinkingTime, wardenThought } from './ai.js';
import { isMuted, playSound, toggleMute, wakeAudio } from './audio.js';
import { SUITS } from './cards.js';
import { drawEndScreen, drawHelpBar, drawInspector, drawRules, drawTitleScreen, drawTurnBanner, END_BUTTONS, TITLE_BUTTONS } from './hud.js';
import { attachInput } from './input.js';
import { HAND_CARD, LANES, PANELS, VIEW, centreOf, handIndexAt, handSlot, inRect, laneAt, laneRect } from './layout.js';
import { burst, createField, drawField, glassfall, seedAmbient, updateField } from './particles.js';
import { makeRng } from './rng.js';
import { beginTurn, boardTension, freshSeed, legalPlay, newGame, playCard, pushLog, settleBoard, strikeOne } from './rules.js';
import { applyShot, shotFromQuery } from './shots.js';
import { drawTable } from './table.js';

const canvas = document.getElementById('table');
const ctx = canvas.getContext('2d', { alpha: false });
const stage = createStage();
const sparks = createField(420);
const ambient = createField(140);
const decor = makeRng('lumenfall-ambient');
seedAmbient(ambient, decor, VIEW.w, VIEW.h, 80);

const ui = {
  scene: 'title',
  hoverHand: -1,
  hoverLane: null,
  hoverSigil: null,
  hoverEnd: false,
  hoverButton: null,
  selectedIndex: -1,
  targetLane: null,
  legalLanes: new Set(),
  prompt: '',
  inspect: null,
  banner: null,
  busy: false,
  seedText: '',
  pointer: { x: -1, y: -1 },
  handW: HAND_CARD.w,
  handH: HAND_CARD.h,
  shotMode: null,
};

let state = null;
let lastFrame = performance.now();

// ---------------------------------------------------------------- effects

const laneCentre = (sideKey, lane) => centreOf(laneRect(sideKey, lane));
const panelOf = (side) => (side.key === 'you' ? PANELS.you : PANELS.foe);

/** Where a card of a hand belongs right now, including the lift of the chosen one. */
function handTarget(index, count) {
  const raise = index === ui.selectedIndex ? 34 : index === ui.hoverHand ? 22 : 0;
  return handSlot(index, count, { raise });
}

const fx = {
  play(sigil, lane) {
    const to = laneRect(sigil.side, lane);
    const at = laneCentre(sigil.side, lane);
    sigil.view.flip = 0;
    sigil.view.scale = 1.14;
    if (!sigil.view.x) {
      sigil.view.x = sigil.side === 'you' ? VIEW.w / 2 - HAND_CARD.w / 2 : PANELS.foeHand.x + PANELS.foeHand.w / 2;
      sigil.view.y = sigil.side === 'you' ? 600 : 20;
    }
    tween(stage, sigil.view, { flip: 1 }, { dur: 0.3, ease: 'outQuad' });
    tween(stage, sigil.view, { scale: 1 }, { dur: 0.36, delay: 0.12, ease: 'outBack' });
    tween(stage, sigil.view, { glow: 0.9 }, { dur: 0.16 });
    tween(stage, sigil.view, { glow: 0 }, { dur: 0.6, delay: 0.2 });
    playSound('place');
    after(stage, 0.16, () => {
      shockRing(stage, at.x, at.y, { r: 20, r1: 110, colour: SUITS[sigil.suit].hue, ttl: 0.45 });
      burst(sparks, at.x, at.y + to.h * 0.3, { count: 14, colour: SUITS[sigil.suit].bright, speed: 120, ttl: 0.6 });
      shakeTable(stage, 3);
    });
  },
  attune(sigil, lane) {
    const at = laneCentre(sigil.side, lane);
    playSound('attune');
    floatText(stage, 'ATTUNED', at.x, at.y - 40, { colour: SUITS[sigil.suit].bright, size: 24 });
    shockRing(stage, at.x, at.y, { r: 30, r1: 160, colour: SUITS[sigil.suit].bright, ttl: 0.6, width: 4 });
    burst(sparks, at.x, at.y, { count: 22, colour: SUITS[sigil.suit].hue, speed: 190, ttl: 0.8 });
  },
  resonance(sigil, lane) {
    const at = laneCentre(sigil.side, lane);
    playSound('resonance');
    floatText(stage, 'RESONANCE', at.x, at.y - 66, { colour: '#ffe9b0', size: 26, delay: 0.1 });
    for (let i = 0; i < 3; i++) shockRing(stage, at.x, at.y, { r: 20 + i * 14, r1: 190, colour: SUITS[sigil.suit].bright, ttl: 0.7, delay: i * 0.08, width: 3 });
    shakeTable(stage, 5);
  },
  hit(sigil, amount) {
    if (amount <= 0) return;
    const at = laneCentre(sigil.side, sigil.lane);
    playSound('hit');
    floatText(stage, `−${amount}`, at.x + (Math.random() - 0.5) * 22, at.y - 10, { colour: '#ff9a6a', size: 32 });
    burst(sparks, at.x, at.y, { count: 12, colour: '#ffb07a', speed: 170, ttl: 0.5 });
    sigil.view.shake = 0.5;
    tween(stage, sigil.view, { shake: 0 }, { dur: 0.35, ease: 'outQuad' });
    shakeTable(stage, Math.min(9, 2 + amount));
  },
  death(sigil, lane) {
    const at = laneCentre(sigil.side, lane);
    playSound('death');
    burst(sparks, at.x, at.y, { count: 34, colour: SUITS[sigil.suit].hue, speed: 230, ttl: 0.9, gravity: 420 });
    shockRing(stage, at.x, at.y, { r: 16, r1: 150, colour: '#ff8a5c', ttl: 0.5 });
    floatText(stage, 'FALLS', at.x, at.y + 18, { colour: '#c7a2ff', size: 20, delay: 0.08 });
    shakeTable(stage, 7);
  },
  light(side, amount) {
    const panel = panelOf(side);
    playSound('light');
    floatText(stage, `−${amount}`, panel.x + panel.w / 2, panel.y + panel.h / 2, { colour: '#ff7a5c', size: 40 });
    burst(sparks, panel.x + panel.w / 2, panel.y + panel.h / 2, { count: 18, colour: '#ff9a6a', speed: 150, ttl: 0.7 });
    shakeTable(stage, Math.min(16, 4 + amount * 1.3));
  },
  mend(side, amount) {
    if (amount <= 0) return;
    const panel = panelOf(side);
    playSound('mend');
    floatText(stage, `+${amount}`, panel.x + panel.w / 2, panel.y + panel.h / 2, { colour: '#8ff0b4', size: 32 });
  },
  buff(sigil, label) {
    const at = laneCentre(sigil.side, sigil.lane);
    floatText(stage, label, at.x, at.y - 30, { colour: '#9fffc4', size: 22 });
  },
  lumen(side, amount) {
    playSound('lumen');
    const panel = panelOf(side);
    // Rise into the open felt above the panel, so the Lumen row underneath stays readable.
    floatText(stage, `+${amount} LUMEN`, panel.x + panel.w / 2, Math.max(44, panel.y - 10), { colour: '#7fe8ff', size: 20, vy: -34 });
  },
  draw(side, card) {
    if (side.key !== 'you') return;
    card.view.x = PANELS.deck.x;
    card.view.y = PANELS.deck.y;
    card.view.scale = 0.8;
    card.view.rot = -0.3;
    playSound('deal');
  },
  fade(side, amount) {
    const panel = panelOf(side);
    floatText(stage, `FADE −${amount}`, panel.x + panel.w / 2, panel.y + 10, { colour: '#c08aff', size: 24 });
    shakeTable(stage, 6);
  },
  drift(sigil, side, lane) {
    const at = laneCentre(side.key, lane);
    playSound('flip');
    floatText(stage, 'WASHED BACK', at.x, at.y, { colour: '#8fe8ff', size: 22 });
    burst(sparks, at.x, at.y, { count: 20, colour: '#8fe8ff', speed: 160, ttl: 0.7 });
  },
  shove(sigil, lane) {
    playSound('flip');
    const at = laneCentre(sigil.side, lane);
    floatText(stage, 'SHOVED', at.x, at.y - 20, { colour: '#cda7ff', size: 20 });
  },
  strike(sigil, lane, defender, echo) {
    const at = laneCentre(sigil.side, lane);
    playSound('strike');
    const dir = sigil.side === 'you' ? -1 : 1;
    sigil.view.nudge = 0;
    tween(stage, sigil.view, { nudge: dir * 30 }, { dur: 0.1, ease: 'outQuad' });
    tween(stage, sigil.view, { nudge: 0 }, { dur: 0.28, delay: 0.1, ease: 'outBack' });
    if (echo) floatText(stage, 'ECHO', at.x, at.y - 54, { colour: '#cda7ff', size: 22 });
    burst(sparks, at.x, at.y + dir * 40, { count: 10, colour: '#ffe08a', speed: 130, ttl: 0.4 });
  },
  prism() {
    playSound('prism');
    for (let i = 0; i < LANES; i++) {
      const at = centreOf({ ...laneRect('you', i), y: 318, h: 74 });
      shockRing(stage, at.x, at.y, { r: 8, r1: 90, colour: '#d9c2ff', ttl: 0.5, delay: i * 0.06 });
    }
  },
  turn(sideKey) {
    playSound('turn');
  },
  win(winner) {
    ui.busy = true;
    after(stage, 0.75, () => {
      ui.scene = 'over';
      playSound(winner === 'you' ? 'win' : 'loss');
      if (winner === 'you') {
        glassfall(sparks, VIEW.w, { count: 60 });
        for (let i = 0; i < 6; i++) {
          after(stage, i * 0.14, () => {
            burst(sparks, VIEW.w / 2 + (Math.random() - 0.5) * 700, 300 + Math.random() * 200, { count: 26, colour: '#ffd79b', speed: 240, ttl: 1.1, gravity: 180 });
            shakeTable(stage, 6);
          });
        }
      } else {
        shakeTable(stage, 14);
      }
    });
  },
  burn() {
    playSound('deny');
  },
};

// ---------------------------------------------------------------- turn driving

const canStrike = (sigil) => sigil && sigil.ward > 0 && !sigil.kindled && !sigil.struck;

/** Each ready sigil of a side strikes in turn, a beat apart, so the exchange can be followed. */
function runStrikes(sideKey, done) {
  let lane = 0;
  const step = () => {
    if (state.winner) {
      done();
      return;
    }
    while (lane < LANES && !canStrike(state[sideKey].board[lane])) lane++;
    if (lane >= LANES) {
      settleBoard(state, fx);
      after(stage, 0.2, done);
      return;
    }
    strikeOne(state, sideKey, lane, fx);
    lane++;
    after(stage, 0.44, step);
  };
  step();
}

function banner(text, tint) {
  ui.banner = { text, tint: tint ?? '#ffd79b', k: 0 };
}

/** Your turn is over: strike, then hand the lanes to the Warden. */
function endPlayerTurn() {
  if (ui.busy || state.active !== 'you' || state.winner) return;
  ui.busy = true;
  ui.selectedIndex = -1;
  ui.targetLane = null;
  state.phase = 'strike';
  runStrikes('you', () => {
    if (state.winner) return;
    state.phase = 'play';
    beginFoeTurn();
  });
}

function beginFoeTurn() {
  banner("WARDEN'S TURN", '#c7a2ff');
  beginTurnFor('foe');
  after(stage, 0.75, wardenStep);
}

/** One of the Warden's decisions, then the next, until nothing is worth its Lumen. */
function wardenStep(index = 0) {
  if (state.winner) return;
  const play = chooseBestPlay(state, state.rng);
  if (!play) {
    after(stage, 0.4, endFoeTurn);
    return;
  }
  pushLog(state, wardenThought(state, play));
  playCard(state, 'foe', play.card.uid, play.lane, fx);
  after(stage, thinkingTime(state, index), () => wardenStep(index + 1));
}

function endFoeTurn() {
  if (state.winner) return;
  state.phase = 'strike';
  runStrikes('foe', () => {
    if (state.winner) return;
    state.round += 1;
    state.phase = 'play';
    beginTurnFor('you');
    banner('YOUR TURN', '#ffd79b');
    ui.busy = false;
  });
}

/** Open a side's turn with the table's effects wired in. */
function beginTurnFor(sideKey) {
  beginTurn(state, sideKey, fx);
}

// ---------------------------------------------------------------- player actions

/** Set the chosen sigil into a lane, or say why it cannot be set there. */
function setSigil(lane) {
  if (ui.busy || state.active !== 'you' || ui.selectedIndex < 0) return;
  const card = state.you.hand[ui.selectedIndex];
  if (!card) return;
  const check = legalPlay(state, 'you', card, lane);
  if (!check.ok) {
    playSound('deny');
    ui.prompt = check.why;
    shakeTable(stage, 3);
    return;
  }
  playCard(state, 'you', card.uid, lane, fx);
  ui.selectedIndex = -1;
  ui.targetLane = null;
  refreshLegalLanes();
}

/** Pick a card out of the hand (mouse click or a digit key). */
function selectCard(index) {
  if (ui.busy || state.active !== 'you' || state.winner) return;
  if (index < 0 || index >= state.you.hand.length) return;
  if (ui.selectedIndex === index) {
    ui.selectedIndex = -1;
    ui.targetLane = null;
    playSound('select');
    refreshLegalLanes();
    return;
  }
  ui.selectedIndex = index;
  playSound('select');
  refreshLegalLanes();
  const lanes = [...ui.legalLanes];
  ui.targetLane = lanes.length > 0 ? (lanes.includes(ui.targetLane) ? ui.targetLane : lanes[0]) : null;
}

/** Which lanes the chosen card could legally be set into. */
function refreshLegalLanes() {
  ui.legalLanes = new Set();
  const card = state.you.hand[ui.selectedIndex];
  if (!card) return;
  for (let lane = 0; lane < LANES; lane++) {
    if (legalPlay(state, 'you', card, lane).ok) ui.legalLanes.add(lane);
  }
}

function moveLane(step) {
  if (ui.selectedIndex < 0) {
    selectCard(0);
    return;
  }
  const lanes = [...ui.legalLanes];
  if (lanes.length === 0) return;
  const at = lanes.indexOf(ui.targetLane);
  ui.targetLane = lanes[(at + step + lanes.length) % lanes.length];
  playSound('hover');
}

function moveHand(step) {
  const count = state.you.hand.length;
  if (count === 0) return;
  const at = ui.selectedIndex < 0 ? (step > 0 ? -1 : 0) : ui.selectedIndex;
  selectCardDirect((at + step + count) % count);
}

function selectCardDirect(index) {
  ui.selectedIndex = index;
  playSound('select');
  refreshLegalLanes();
  const lanes = [...ui.legalLanes];
  ui.targetLane = lanes.length > 0 ? lanes[0] : null;
}

// ---------------------------------------------------------------- scenes

function startDuel(seedText) {
  state = newGame(seedText ?? freshSeed());
  ui.seedText = state.seedText;
  ui.scene = 'duel';
  ui.busy = false;
  ui.selectedIndex = -1;
  ui.targetLane = null;
  ui.legalLanes = new Set();
  ui.banner = null;
  clearStage(stage);
  sparks.parts.length = 0;
  state.you.hand.forEach((card, i) => {
    const slot = handSlot(i, state.you.hand.length);
    card.view.x = PANELS.deck.x;
    card.view.y = PANELS.deck.y;
    card.view.scale = 0.8;
    tween(stage, card.view, { scale: 1 }, { dur: 0.4, delay: 0.1 + i * 0.09, ease: 'outBack' });
    after(stage, 0.1 + i * 0.09, () => playSound('deal'));
  });
  banner('YOUR TURN', '#ffd79b');
}

function toTitle() {
  ui.scene = 'title';
  ui.seedText = state?.seedText ?? '—';
  clearStage(stage);
}

// ---------------------------------------------------------------- input

function pointerMoved(x, y) {
  ui.pointer = { x, y };
  if (ui.scene === 'title') {
    ui.hoverButton = inRect(x, y, TITLE_BUTTONS.start) ? 'start' : inRect(x, y, TITLE_BUTTONS.rules) ? 'rules' : null;
    return;
  }
  if (ui.scene === 'rules') {
    ui.hoverButton = inRect(x, y, { x: VIEW.w / 2 - 110, y: VIEW.h - 68, w: 220, h: 46 }) ? 'close' : null;
    return;
  }
  if (ui.scene === 'over') {
    ui.hoverButton = inRect(x, y, END_BUTTONS.again) ? 'again' : inRect(x, y, END_BUTTONS.title) ? 'title' : null;
    return;
  }

  const previousHand = ui.hoverHand;
  ui.hoverHand = handIndexAt(x, y, state.you.hand.length, ui.selectedIndex);
  if (ui.hoverHand !== previousHand && ui.hoverHand >= 0) playSound('hover');
  ui.hoverEnd = inRect(x, y, PANELS.endTurn);

  const over = laneAt(x, y);
  ui.hoverLane = over ? over.lane : null;
  ui.hoverSigil = over && state[over.sideKey].board[over.lane] ? state[over.sideKey].board[over.lane].uid : null;
  if (over && ui.selectedIndex >= 0 && over.sideKey === 'you' && ui.legalLanes.has(over.lane)) ui.targetLane = over.lane;

  ui.inspect = null;
  if (ui.hoverHand >= 0) ui.inspect = state.you.hand[ui.hoverHand];
  else if (over && state[over.sideKey].board[over.lane]) ui.inspect = state[over.sideKey].board[over.lane];
  else if (ui.selectedIndex >= 0) ui.inspect = state.you.hand[ui.selectedIndex];
}

function pressed(x, y) {
  wakeAudio();
  if (ui.scene === 'title') {
    if (inRect(x, y, TITLE_BUTTONS.start)) startDuel();
    else if (inRect(x, y, TITLE_BUTTONS.rules)) ui.scene = 'rules';
    return;
  }
  if (ui.scene === 'rules') {
    ui.scene = state ? 'duel' : 'title';
    return;
  }
  if (ui.scene === 'over') {
    if (inRect(x, y, END_BUTTONS.again)) startDuel();
    else if (inRect(x, y, END_BUTTONS.title)) toTitle();
    return;
  }
  if (inRect(x, y, PANELS.endTurn)) {
    endPlayerTurn();
    return;
  }
  const hand = handIndexAt(x, y, state.you.hand.length, ui.selectedIndex);
  if (hand >= 0) {
    selectCard(hand);
    return;
  }
  const over = laneAt(x, y);
  if (over && over.sideKey === 'you' && ui.selectedIndex >= 0) setSigil(over.lane);
  else if (ui.selectedIndex >= 0) {
    ui.selectedIndex = -1;
    ui.targetLane = null;
  }
}

function intent(name) {
  wakeAudio();
  if (name === 'mute') {
    toggleMute();
    return;
  }
  if (ui.scene === 'title') {
    if (name === 'confirm' || name === 'endTurn') startDuel();
    else if (name === 'rules') ui.scene = 'rules';
    return;
  }
  if (ui.scene === 'rules') {
    if (name === 'rules' || name === 'escape' || name === 'cancel' || name === 'confirm') ui.scene = state ? 'duel' : 'title';
    return;
  }
  if (ui.scene === 'over') {
    if (name === 'confirm' || name === 'newDuel') startDuel();
    else if (name === 'escape') toTitle();
    return;
  }
  switch (name) {
    case 'rules': ui.scene = 'rules'; break;
    case 'newDuel': startDuel(); break;
    case 'endTurn': endPlayerTurn(); break;
    case 'confirm': if (ui.targetLane != null) setSigil(ui.targetLane); else moveHand(1); break;
    case 'cancel': ui.selectedIndex = -1; ui.targetLane = null; break;
    case 'escape': ui.selectedIndex = -1; ui.targetLane = null; break;
    case 'laneLeft': moveLane(-1); break;
    case 'laneRight': moveLane(1); break;
    case 'handPrev': moveHand(-1); break;
    case 'handNext': moveHand(1); break;
    case 'cycleHand': moveHand(1); break;
    default: break;
  }
}

// ---------------------------------------------------------------- frame

/** Ease every card towards the slot the layout gives it. */
function settleViews(dt) {
  const k = 1 - Math.exp(-dt * 13);
  const count = state.you.hand.length;
  state.you.hand.forEach((card, i) => {
    const slot = handTarget(i, count);
    card.view.x += (slot.x - card.view.x) * k;
    card.view.y += (slot.y - card.view.y) * k;
    card.view.rot += (slot.rot - card.view.rot) * k;
    const wanted = i === ui.selectedIndex ? 1.07 : i === ui.hoverHand ? 1.04 : 1;
    card.view.scale += (wanted - card.view.scale) * k;
  });
  for (const sideKey of ['you', 'foe']) {
    state[sideKey].board.forEach((sigil, lane) => {
      if (!sigil) return;
      const slot = laneRect(sideKey, lane);
      sigil.lane = lane;
      sigil.view.x += (slot.x - sigil.view.x) * k;
      sigil.view.y += (slot.y - sigil.view.y) * k;
      sigil.view.rot += (0 - sigil.view.rot) * k;
    });
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(VIEW.w * dpr)) {
    canvas.width = Math.round(VIEW.w * dpr);
    canvas.height = Math.round(VIEW.h * dpr);
  }

  updateStage(stage, dt);
  updateField(ambient, dt, VIEW.w, VIEW.h);
  updateField(sparks, dt, VIEW.w, VIEW.h);
  if (state && ui.scene !== 'title') settleViews(dt);
  if (ui.banner) {
    ui.banner.k += dt / 1.5;
    if (ui.banner.k >= 1) ui.banner = null;
  }

  const offset = shakeOffset(stage);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  ctx.save();
  ctx.translate(offset.x, offset.y);

  if (ui.scene === 'title') {
    drawTitleScreen(ctx, stage.time, ui);
    drawField(ctx, ambient);
  } else {
    ui.prompt = state.winner ? 'The duel is decided.' : state.active === 'you' ? boardTension(state) : 'The Warden is setting sigils.';
    drawTable(ctx, state, ui, stage.time);
    drawField(ctx, ambient);
    drawField(ctx, sparks);
    drawStage(ctx, stage);
    if (ui.inspect) drawInspector(ctx, ui.inspect, { x: 16, y: 424, w: 282, h: 162 });
    drawHelpBar(ctx, '1-8 pick a sigil · A/D lane · ENTER set · E strike & end turn · X cancel · R rules · M mute · N new duel');
    if (ui.banner) drawTurnBanner(ctx, ui.banner.text, ui.banner.k, ui.banner.tint);
    if (ui.scene === 'rules') drawRules(ctx, ui);
    if (ui.scene === 'over') drawEndScreen(ctx, state, stage.time, ui);
  }
  ctx.restore();

  canvas.classList.toggle('is-pointing', ui.hoverButton !== null || ui.hoverHand >= 0 || ui.hoverEnd);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- start

attachInput(canvas, VIEW, {
  pointer: pointerMoved,
  press: pressed,
  pick: (index) => {
    if (ui.scene === 'duel') selectCard(index);
  },
  intent,
});

/** Put every card exactly where it belongs, with no motion left over: how a screenshot starts. */
function snapViews() {
  state.you.hand.forEach((card, i) => {
    const slot = handTarget(i, state.you.hand.length);
    Object.assign(card.view, { x: slot.x, y: slot.y, rot: slot.rot, scale: 1, lift: 0, glow: 0, flip: 1 });
  });
  for (const sideKey of ['you', 'foe']) {
    state[sideKey].board.forEach((sigil, lane) => {
      if (!sigil) return;
      const slot = laneRect(sideKey, lane);
      Object.assign(sigil.view, { x: slot.x, y: slot.y, flip: 1, scale: 1, glow: 0, rot: 0, shake: 0, nudge: 0 });
    });
  }
}

const shot = shotFromQuery(window.location.search);
state = newGame(shot?.seed ?? freshSeed());
ui.seedText = state.seedText;
if (shot) {
  const outcome = applyShot(state, shot.name);
  state = outcome.state;
  ui.scene = outcome.scene;
  ui.seedText = state.seedText;
  ui.shotMode = shot.name;
  clearStage(stage);
  snapViews();
  // The live beat is played with the real effects, so a scenario can be caught mid-flourish.
  outcome.live?.(fx);
  Object.assign(ui, outcome.ui ?? {});
  refreshLegalLanes();
  if (ui.selectedIndex >= 0) ui.inspect = state.you.hand[ui.selectedIndex];
}

document.body.classList.add('ready');
requestAnimationFrame((now) => {
  lastFrame = now;
  frame(now);
});
