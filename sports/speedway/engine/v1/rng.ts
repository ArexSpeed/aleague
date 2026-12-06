import type { Rng } from "./types";

/** Deterministic random numbers: the same seed always gives the same sequence. */
export function createRng(seed: string): Rng {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = (h ^ (h >>> 16)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A value spread evenly around the middle of [min, max]. `scale` widens (above 1) or narrows (below 1)
 * only the spread: the middle stays where it is.
 */
export const scatter = (rng: Rng, min: number, max: number, scale = 1) => {
  const middle = (min + max) / 2;
  const halfWidth = ((max - min) / 2) * scale;
  return middle + (rng() * 2 - 1) * halfWidth;
};
