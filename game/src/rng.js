// Seeded randomness. Every shuffle, every lane attunement and every choice the Hollow Warden makes
// runs through one of these, so a duel played from the same seed replays exactly: the screenshots
// and the "?seed=" link both depend on it.

/** A 32-bit mixing hash, so a short seed string spreads over the whole state space. */
export function hashSeed(text) {
  let h = 0x811c9dc5;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** A small, fast, repeatable generator (mulberry32) with helpers the rules layer wants. */
export function makeRng(seed) {
  let state = (typeof seed === 'number' ? seed : hashSeed(seed)) >>> 0;
  if (state === 0) state = 0x9e3779b9;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    /** A float in [0, 1). */
    float: next,
    /** An integer in [0, n). */
    int: (n) => Math.floor(next() * n),
    /** One member of a non-empty array. */
    pick: (list) => list[Math.floor(next() * list.length)],
    /** A new array, Fisher-Yates shuffled; the input is left alone. */
    shuffle: (list) => {
      const copy = list.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const swap = copy[i];
        copy[i] = copy[j];
        copy[j] = swap;
      }
      return copy;
    },
    /** The generator's current state, for a save or a replay. */
    state: () => state,
  };
}

/** A seed phrase made of the game's own words, so a seed is readable and sharable. */
export function seedPhrase(rng) {
  const first = ['ash', 'dusk', 'glass', 'tide', 'ember', 'vault', 'storm', 'moon', 'rune', 'pyre'];
  const second = ['fall', 'light', 'ward', 'song', 'spire', 'veil', 'wake', 'mark', 'bloom', 'shard'];
  return `${rng.pick(first)}${rng.pick(second)}-${100 + rng.int(900)}`;
}
