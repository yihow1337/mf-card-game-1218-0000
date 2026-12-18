// The card catalogue of LUMENFALL: four suits and the twenty sigils drawn from them.
//
// A sigil is cost / power / ward plus up to three scripted hooks — play (always), attune (the lane
// it lands in shares its suit) and resonance (a friendly sigil of the same suit sits in a
// neighbouring lane) — and a few static keywords. abilities.js is the only file that reads the
// hooks; cardart.js is the only file that reads `art`.

/** The four suits, each told apart by colour *and* by the shape of its glyph. */
export const SUITS = {
  ember: {
    id: 'ember', name: 'Ember', glyph: 'triangle',
    hue: '#ff8a3d', bright: '#ffd9a6', deep: '#3b1206', edge: '#ffb46a',
    motto: 'Burns first, counts later',
  },
  tide: {
    id: 'tide', name: 'Tide', glyph: 'droplet',
    hue: '#3fd2e0', bright: '#c8f6ff', deep: '#04283a', edge: '#6fe4ef',
    motto: 'Takes the board back',
  },
  stone: {
    id: 'stone', name: 'Stone', glyph: 'hexagon',
    hue: '#e0b24a', bright: '#ffeab6', deep: '#3a2a08', edge: '#f0cd77',
    motto: 'Outlasts the storm',
  },
  gale: {
    id: 'gale', name: 'Gale', glyph: 'chevron',
    hue: '#b98bff', bright: '#e8d8ff', deep: '#241043', edge: '#cda7ff',
    motto: 'Strikes before it is seen',
  },
};

export const SUIT_ORDER = ['ember', 'tide', 'stone', 'gale'];

/** What each static keyword does, in the words the rules panel shows. */
export const KEYWORDS = {
  swift: 'Swift — may strike the turn it is set.',
  bulwark: 'Bulwark — takes 1 less from every strike.',
  anchor: 'Anchor — cannot be pushed; neighbours keep +1 Ward.',
  pierce: 'Pierce — damage past a slain blocker hits Light.',
  ignite: 'Ignite — on death, burns the facing sigil for 2.',
};

const card = (id, name, suit, cost, power, ward, art, text, hooks = {}) => ({
  id, name, suit, cost, power, ward, art, text,
  keys: hooks.keys ?? [],
  play: hooks.play ?? [],
  attune: hooks.attune ?? [],
  resonance: hooks.resonance ?? [],
  death: hooks.death ?? [],
});

/** The twenty sigils, five to a suit, low cost to high. */
export const CARDS = [
  // --- Ember: reach and damage, weak to attrition ---
  card('cinder-imp', 'Cinder Imp', 'ember', 1, 2, 1, 'imp', 'Swift.', { keys: ['swift'] }),
  card('torchbearer', 'Ashen Torchbearer', 'ember', 2, 2, 2, 'torch', 'Set: Scorch 1. Attuned: Scorch 2 more.', {
    play: [{ k: 'scorch', n: 1 }], attune: [{ k: 'scorch', n: 2 }],
  }),
  card('pyre-hound', 'Pyre Hound', 'ember', 3, 4, 2, 'hound', 'Ignite.', { keys: ['ignite'] }),
  card('forge-smith', 'Emberforge Smith', 'ember', 4, 3, 4, 'forge', 'Resonance: your Ember sigils gain +2 Power.', {
    resonance: [{ k: 'empowerSuit', n: 2, suit: 'ember' }],
  }),
  card('magmaheart', 'Magmaheart Colossus', 'ember', 6, 7, 6, 'colossus', 'Pierce. Set: Scorch every enemy sigil for 1.', {
    keys: ['pierce'], play: [{ k: 'volley', n: 1 }],
  }),

  // --- Tide: cards, healing and taking the board back ---
  card('tide-wisp', 'Tide Wisp', 'tide', 1, 1, 2, 'wisp', 'Resonance: draw a card.', {
    resonance: [{ k: 'draw', n: 1 }],
  }),
  card('saltglass', 'Saltglass Oracle', 'tide', 2, 1, 3, 'oracle', 'Set: draw a card. Attuned: mend 2 Light.', {
    play: [{ k: 'draw', n: 1 }], attune: [{ k: 'mend', n: 2 }],
  }),
  card('undertow', 'Undertow Serpent', 'tide', 3, 3, 3, 'serpent', 'Set: wash a facing sigil of cost 2 or less back to hand.', {
    play: [{ k: 'drift', max: 2 }],
  }),
  card('moontide', 'Moontide Warden', 'tide', 4, 2, 6, 'warden', 'Bulwark. Set: mend 3 Light.', {
    keys: ['bulwark'], play: [{ k: 'mend', n: 3 }],
  }),
  card('leviathan', 'Abyssal Leviathan', 'tide', 6, 5, 7, 'leviathan', 'Set: wash any facing sigil back to its owner’s hand.', {
    play: [{ k: 'drift', max: 99 }],
  }),

  // --- Stone: walls, wards and lane control ---
  card('quarry-sentry', 'Quarry Sentry', 'stone', 1, 0, 4, 'sentry', 'Bulwark.', { keys: ['bulwark'] }),
  card('rune-mason', 'Runestone Mason', 'stone', 2, 2, 3, 'mason', 'Set: neighbouring allies gain +1 Ward.', {
    play: [{ k: 'blessWard', n: 1 }],
  }),
  card('granite-wall', 'Granite Bulwark', 'stone', 3, 2, 6, 'wall', 'Bulwark. Anchor.', { keys: ['bulwark', 'anchor'] }),
  card('monolith', 'Hollow Monolith', 'stone', 5, 4, 7, 'monolith', 'Anchor. Attuned: +3 Ward.', {
    keys: ['anchor'], attune: [{ k: 'ward', n: 3 }],
  }),
  card('stonewake', 'Stonewake Titan', 'stone', 7, 8, 8, 'titan', 'Bulwark. Pierce.', { keys: ['bulwark', 'pierce'] }),

  // --- Gale: tempo, pushes and extra strikes ---
  card('zephyr-scout', 'Zephyr Scout', 'gale', 1, 1, 1, 'scout', 'Swift. Resonance: gain 1 Lumen.', {
    keys: ['swift'], resonance: [{ k: 'lumen', n: 1 }],
  }),
  card('storm-dancer', 'Stormcall Dancer', 'gale', 2, 2, 2, 'dancer', 'Swift. Attuned: +2 Power.', {
    keys: ['swift'], attune: [{ k: 'empower', n: 2 }],
  }),
  card('trickster', 'Galeborn Trickster', 'gale', 3, 2, 3, 'trickster', 'Set: shove the facing sigil into an open lane, else Scorch 1.', {
    play: [{ k: 'gust', n: 1 }],
  }),
  card('herald', 'Thunderstep Herald', 'gale', 4, 3, 3, 'herald', 'Swift. Resonance: strike at once.', {
    keys: ['swift'], resonance: [{ k: 'echoStrike' }],
  }),
  card('sovereign', 'Tempest Sovereign', 'gale', 6, 5, 5, 'sovereign', 'Swift. Set: Scorch every enemy sigil for 1.', {
    keys: ['swift'], play: [{ k: 'volley', n: 1 }],
  }),
];

/** Every card by id, for the deck builder and the inspector. */
export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));

/** The thirty-card duelling deck both courts bring: a curve from one-drops to a single titan. */
export const DECK_LIST = [
  ['cinder-imp', 2], ['torchbearer', 2], ['pyre-hound', 2], ['forge-smith', 1], ['magmaheart', 1],
  ['tide-wisp', 2], ['saltglass', 2], ['undertow', 2], ['moontide', 1], ['leviathan', 1],
  ['quarry-sentry', 2], ['rune-mason', 2], ['granite-wall', 2], ['monolith', 1], ['stonewake', 1],
  ['zephyr-scout', 2], ['storm-dancer', 2], ['trickster', 1], ['herald', 1], ['sovereign', 0],
];

/** The deck list expanded into one entry per physical card. */
export function deckCardIds() {
  const ids = [];
  for (const [id, count] of DECK_LIST) for (let i = 0; i < count; i++) ids.push(id);
  return ids;
}
