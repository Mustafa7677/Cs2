/** What the winners of a match stand on: a slab of carved stone with a carpet over it, and on it a round block for the best of them, or three blocks for the first, the second and the third. */
import { MeshKit, type Paint, type RGB } from './meshKit.ts';

/** Somebody who stands there, in the space of the steps: to the right and away from whoever looks at them, and over the ground, HU. */
export interface Foot { side: number; off: number; up: number }

/** Top of the slab over the ground, and how far it goes beyond the outer ones, in front of them and behind them, HU. */
export const SLAB = 5, END = 27, FRONT = 29, BEHIND = 31;
/** Radius of the block under the best one, and half the width of each of the three. */
const ROUND = 18.5, HALF = 20.5;
/** Thickness of a carpet. */
const PILE = 0.35;
/** Carpets of both sides, and of nobody's. */
const CLOTH: readonly RGB[] = [[1.45, 1.1, 0.5], [1.15, 1, 1], [0.42, 0.85, 1.5]];
const STONE: Paint = { mat: 'carved', tint: [1.2, 1.15, 1.08] }, PLAIN: Paint = { mat: 'sandstone', tint: [1.18, 1.14, 1.1] }, GOLD: Paint = { mat: 'bright', tint: [1.5, 1.02, 0.34], uv: 0.5 };

/** A strip of carpet that lies on a step and hangs over its front: from `x0` to `x1`, from behind (`y1`) to the edge (`y0`), `top` high, down to `low`. */
function runner(k: MeshKit, cloth: RGB, x0: number, x1: number, y0: number, y1: number, top: number, low: number): void {
  const paint: Paint = { mat: 'carpet', tint: cloth, uv: 1.15 }, lit: Paint = { mat: 'carpet', tint: [cloth[0] * 1.2, cloth[1] * 1.2, cloth[2] * 1.2], uv: 1.15 };
  k.with(paint, () => { k.box(x0, y0, top, x1, y1, top + PILE, 0.12); k.box(x0, y0 - PILE, low + 0.9, x1, y0 + 0.02, top + PILE, 0.12); });
  // its hem, and the fringe under it
  k.with(GOLD, () => { for (const x of [x0 + 0.7, x1 - 0.7]) { k.box(x - 0.35, y0 - PILE - 0.05, low + 0.9, x + 0.35, y1, top + PILE + 0.05, 0); } k.box(x0, y0 - PILE - 0.06, low + 0.75, x1, y0 - 0.1, low + 1.25, 0); });
  k.with(lit, () => { const n = Math.round((x1 - x0) / 1.3); for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) * (x1 - x0)) / n; k.box(x - 0.22, y0 - PILE + 0.06, low + 0.08, x + 0.22, y0 - 0.1, low + 0.85, 0); } });
}
/** Bars of gold on the front of a block: one, two or three. */
function number(k: MeshKit, n: number, x: number, y: number, z: number, h: number): void { k.with(GOLD, () => { for (let i = 0; i < n; i++) { const at = x + (i - (n - 1) / 2) * 2.3; k.box(at - 0.55, y - 0.4, z, at + 0.55, y + 0.2, z + h, 0.12); } for (const at of [z - 0.9, z + h + 0.25]) k.box(x - n * 1.15 - 0.9, y - 0.35, at, x + n * 1.15 + 0.9, y + 0.2, at + 0.65, 0.1); }); }

/** Everything in one kit: +X to the right of whoever looks, +Y away from them, +Z up, the middle of the row at the origin. `side`: whose colours it wears, 0 for nobody's; `ranked`: blocks for the first three. The best one comes first. */
export function daisModel(l: readonly Foot[], side: number, ranked: boolean): MeshKit {
  const k = new MeshKit(), cloth = CLOTH[side] ?? CLOTH[0]!, x0 = Math.min(...l.map((f) => f.side)) - END, x1 = Math.max(...l.map((f) => f.side)) + END;
  // one low step all around, and the slab
  k.with(PLAIN, () => k.box(x0 - 7, -FRONT - 7, -6, x1 + 7, BEHIND + 7, SLAB * 0.44, 0.35)); k.with(STONE, () => k.box(x0, -FRONT, SLAB * 0.44 - 0.2, x1, BEHIND, SLAB - PILE, 0.45)); k.with(GOLD, () => { k.box(x0 - 0.18, -FRONT - 0.18, SLAB - 1.5, x1 + 0.18, BEHIND + 0.18, SLAB - 1.1, 0); });
  if (ranked) { l.forEach((f, i) => { if (f.up <= SLAB + 0.5) { runner(k, cloth, f.side - 12, f.side + 12, -FRONT, BEHIND - 4, SLAB - PILE, SLAB * 0.44); return; } const top = f.up - PILE; k.with(STONE, () => k.box(f.side - HALF, f.off - 17, SLAB - 0.2, f.side + HALF, f.off + 17, top, 0.5)); k.with(GOLD, () => k.box(f.side - HALF - 0.16, f.off - 17.16, top - 1.2, f.side + HALF + 0.16, f.off + 17.16, top - 0.8, 0)); k.with({ mat: 'carpet', tint: cloth, uv: 1.15 }, () => k.box(f.side - HALF + 2.5, f.off - 15, top, f.side + HALF - 2.5, f.off + 15, f.up, 0.12)); number(k, i + 1, f.side, f.off - 17, SLAB + 1.6, Math.min(4.6, top - SLAB - 3.2)); }); return k; }
  const best = l[0]!, high = best.up - PILE;
  // a carpet over the whole length for the others
  runner(k, cloth, x0 + 4, x1 - 4, -FRONT, BEHIND - 5, SLAB - PILE, SLAB * 0.44);
  // and the round block of the best one: two rings of stone, gold between them, a carpet on top
  k.at(best.side, best.off, 0, () => { k.with(STONE, () => k.lathe([[ROUND + 2.2, SLAB - 0.2], [ROUND + 2.2, SLAB + (high - SLAB) * 0.45], [ROUND + 1.8, SLAB + (high - SLAB) * 0.5], [ROUND + 0.2, SLAB + (high - SLAB) * 0.5], [ROUND + 0.2, high - 0.4], [ROUND - 0.2, high], [0, high]], 40, { crease: 20 })); k.with(GOLD, () => { k.tube(ROUND + 2.45, ROUND + 2.1, SLAB + (high - SLAB) * 0.24, SLAB + (high - SLAB) * 0.34, 40); k.tube(ROUND + 0.5, ROUND + 0.1, high - 1.6, high - 1.05, 40); }); k.with({ mat: 'carpet', tint: cloth, uv: 1.15 }, () => k.lathe([[ROUND - 2, high - 0.1], [ROUND - 2, best.up - 0.1], [ROUND - 2.3, best.up], [0, best.up]], 40, { crease: 20 })); });
  return k;
}
