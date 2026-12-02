/** Small deterministic PRNG utilities. No crypto, no globals. */

export interface RNG {
  next(): number;
  range(min: number, max: number): number;
  int(min: number, max: number): number;
  chance(probability: number): boolean;
  pick<T>(items: readonly T[]): T;
  weighted<T>(items: ReadonlyArray<{ item: T; weight: number }>): T;
  shuffle<T>(items: readonly T[]): T[];
}

export function hash32(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed: number | string): RNG {
  const numeric = typeof seed === 'string' ? hash32(seed) : seed >>> 0;
  const source = mulberry32(numeric);

  const rng: RNG = {
    next: source,
    range(min, max) {
      return min + source() * (max - min);
    },
    int(min, max) {
      if (max <= min) return min;
      return Math.floor(min + source() * (max - min + 1));
    },
    chance(probability) {
      return source() < probability;
    },
    pick(items) {
      return items[Math.floor(source() * items.length)];
    },
    weighted(items) {
      const total = items.reduce((sum, entry) => sum + Math.max(0, entry.weight), 0);
      if (total <= 0) return items[0].item;
      let roll = source() * total;
      for (const entry of items) {
        roll -= Math.max(0, entry.weight);
        if (roll <= 0) return entry.item;
      }
      return items[items.length - 1].item;
    },
    shuffle(items) {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(source() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };

  return rng;
}

/** Named, independent random streams derived from the run seed + sprint. */
export function streamRng(runSeed: number, sprint: number, stream: string): RNG {
  return makeRng(hash32(`${runSeed}::${sprint}::${stream}`));
}
