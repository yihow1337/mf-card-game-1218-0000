// Decks, hands and the piles either side of them. A duellist's whole paper state lives here: the
// draw pile, the hand, the ash pile (discards) and the Fade that answers an empty deck.

import { CARD_BY_ID, deckCardIds } from './cards.js';

let nextUid = 1;

/** A fresh physical card: one catalogue entry plus the visual slot the table animates. */
export function makeCard(id) {
  const def = CARD_BY_ID.get(id);
  return {
    uid: nextUid++,
    def,
    suit: def.suit,
    cost: def.cost,
    power: def.power,
    ward: def.ward,
    view: { x: 0, y: 0, rot: 0, scale: 1, lift: 0, flip: 0, glow: 0, tilt: 0 },
  };
}

/** One duellist: deck, hand, ash pile, four lane slots, Light and Lumen. */
export function makeSide(key, name, rng, handSize) {
  const deck = rng.shuffle(deckCardIds()).map(makeCard);
  const side = {
    key,
    name,
    light: 24,
    lightMax: 24,
    lumen: 0,
    lumenMax: 0,
    deck,
    hand: [],
    ash: [],
    board: [null, null, null, null],
    fade: 0,
    lastDrawn: null,
  };
  for (let i = 0; i < handSize; i++) drawCard(side);
  return side;
}

/**
 * Moves the top card of the deck into the hand. An empty deck deals Fade instead, a wound that
 * deepens with every further draw; a hand already at eight burns the card to ash.
 */
export function drawCard(side, fx) {
  if (side.deck.length === 0) {
    side.fade += 1;
    side.light -= side.fade;
    fx?.fade?.(side, side.fade);
    return null;
  }
  const drawn = side.deck.pop();
  if (side.hand.length >= 8) {
    side.ash.push(drawn);
    fx?.burn?.(side, drawn);
    return drawn;
  }
  side.hand.push(drawn);
  side.lastDrawn = drawn.uid;
  fx?.draw?.(side, drawn);
  return drawn;
}

/** Puts a card from the hand back on top of the deck (the Tide's wash, reversed). */
export function returnToHand(side, card) {
  if (side.hand.length >= 8) {
    side.ash.push(card);
    return false;
  }
  side.hand.push(card);
  return true;
}

/** Moves a card out of the hand by uid, returning it. */
export function takeFromHand(side, uid) {
  const at = side.hand.findIndex((c) => c.uid === uid);
  if (at === -1) return null;
  return side.hand.splice(at, 1)[0];
}

/** How many cards of the hand the duellist can pay for right now. */
export function affordableCount(side, discountFor) {
  let n = 0;
  for (const c of side.hand) if (discountFor(c) <= side.lumen) n++;
  return n;
}
