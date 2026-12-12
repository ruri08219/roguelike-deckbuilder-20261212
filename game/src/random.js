// Lanternfall — a small seeded random source so ?seed=N always deals the same
// run, the same map, and the same screenshot scenes.

/** Make a mulberry32 generator from an integer seed. */
export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Integer in [low, high], inclusive. */
    int(low, high) {
      return low + Math.floor(this.next() * (high - low + 1));
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    /** A shuffled copy of the list (Fisher-Yates). */
    shuffle(list) {
      const copy = list.slice();
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(this.next() * (i + 1));
        const tmp = copy[i];
        copy[i] = copy[j];
        copy[j] = tmp;
      }
      return copy;
    },
  };
}
