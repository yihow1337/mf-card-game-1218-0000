// Where everything sits. The table is drawn at a fixed 1,280 by 800 logical size and scaled to the
// window, so one set of rectangles describes the lanes, the Prism Row, both hands, the panels and
// the piles — and the same rectangles answer "what is under the pointer?".

export const VIEW = { w: 1280, h: 800 };
export const LANES = 4;

export const LANE = { w: 152, h: 178, gap: 18 };
export const CARD = { w: 146, h: 178 };
export const HAND_CARD = { w: 142, h: 188 };

const ROW_TOP = 128;      // the Warden's sigil row
const BAND_TOP = 316;     // the Prism Row between the two sigil rows
const ROW_BOTTOM = 398;   // your sigil row
const HAND_TOP = 592;     // your hand, clear of the control hints along the foot

export const LANE_STRIP_W = LANES * LANE.w + (LANES - 1) * LANE.gap;
export const LANE_X0 = Math.round((VIEW.w - LANE_STRIP_W) / 2);

/** The panels and buttons framing the lanes. */
export const PANELS = {
  foe: { x: 16, y: 14, w: 282, h: 112 },
  log: { x: 982, y: 14, w: 282, h: 112 },
  you: { x: 16, y: BAND_TOP - 8, w: 282, h: 96 },
  endTurn: { x: 982, y: BAND_TOP - 4, w: 282, h: 60 },
  phase: { x: 982, y: BAND_TOP + 60, w: 282, h: 30 },
  deck: { x: 26, y: 618, w: 112, h: 156 },
  ash: { x: VIEW.w - 138, y: 618, w: 112, h: 156 },
  foeHand: { x: 430, y: 8, w: 420, h: 94 },
};

/** The slot a sigil of `sideKey` occupies in lane `i`. */
export function laneRect(sideKey, i) {
  const x = LANE_X0 + i * (LANE.w + LANE.gap);
  const y = sideKey === 'foe' ? ROW_TOP : ROW_BOTTOM;
  return { x: x + (LANE.w - CARD.w) / 2, y, w: CARD.w, h: CARD.h };
}

/** The lane's slot including its margin, used for the glow and the drop target. */
export function laneSlot(sideKey, i) {
  const x = LANE_X0 + i * (LANE.w + LANE.gap);
  const y = sideKey === 'foe' ? ROW_TOP - 6 : ROW_BOTTOM - 6;
  return { x, y, w: LANE.w, h: LANE.h + 12 };
}

/** The attunement badge for lane `i`, in the band between the rows. */
export function prismRect(i) {
  const x = LANE_X0 + i * (LANE.w + LANE.gap);
  return { x, y: BAND_TOP, w: LANE.w, h: 74 };
}

/**
 * A hand card's resting place: a shallow fan, centred, that spreads as the hand empties and tucks
 * closer as it fills. `raise` lifts the hovered card clear of its neighbours.
 */
export function handSlot(index, count, opts = {}) {
  const span = Math.min(118, 960 / Math.max(1, count));
  const total = (count - 1) * span;
  const centre = VIEW.w / 2;
  const x = centre - total / 2 + index * span - HAND_CARD.w / 2;
  const offset = count <= 1 ? 0 : (index - (count - 1) / 2) / Math.max(1, (count - 1) / 2);
  const arc = Math.abs(offset) ** 2 * 20;
  return {
    x,
    y: HAND_TOP + arc - (opts.raise ?? 0),
    w: HAND_CARD.w,
    h: HAND_CARD.h,
    rot: offset * 0.055,
  };
}

export const inRect = (px, py, r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;

/** Which lane of which row the pointer is over, or null. */
export function laneAt(px, py) {
  for (const sideKey of ['foe', 'you']) {
    for (let i = 0; i < LANES; i++) {
      if (inRect(px, py, laneSlot(sideKey, i))) return { sideKey, lane: i };
    }
  }
  return null;
}

/** Which hand card the pointer is over: the topmost of the fan, so overlaps resolve rightwards. */
export function handIndexAt(px, py, count, raisedIndex = -1) {
  if (count <= 0) return -1;
  for (let i = count - 1; i >= 0; i--) {
    const slot = handSlot(i, count, { raise: i === raisedIndex ? 34 : 0 });
    if (inRect(px, py, { x: slot.x, y: slot.y, w: slot.w, h: slot.h })) return i;
  }
  return -1;
}

/** The centre of a rectangle, for rings, bursts and floating numbers. */
export const centreOf = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
