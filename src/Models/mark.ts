/**
 * What comes up in the exercises for the aim: a painted disc on a pole, after the ingot of silver ("жамбы") that riders shot down from a high pole,
 * and the lure of a falconer ("шырға"), the wings of a goose sewn to a pad of leather.
 */
import { v3 } from '../Physics/vec.ts';
import { MeshKit, type RGB } from './meshKit.ts';

const RED: RGB = [1.5, 0.1, 0.05], CREAM: RGB = [1.8, 1.72, 1.52], SILVER: RGB = [1.5, 1.5, 1.55], GOLD: RGB = [1.55, 1.05, 0.34], DARK: RGB = [0.1, 0.09, 0.09];

/** The disc faces +X, its middle is the origin. Rings in the picture of a target, and a boss of silver in the middle. */
export function discModel(r: number): MeshKit {
  const k = new MeshKit(), face = r * 0.06, ring = (from: number, to: number, tint: RGB): void => { k.with({ mat: 'metalpaint', tint, uv: 2.2 }, () => k.lathe([[r * to, face], [r * from, face]], 36)); };
  k.rot('y', 90, () => {
    ring(0.72, 0.965, RED); ring(0.45, 0.72, CREAM); ring(0.2, 0.45, RED); k.with({ mat: 'bright', tint: SILVER, uv: 0.5 }, () => k.lathe([[r * 0.2, face], [r * 0.19, face * 1.9], [r * 0.12, face * 2.8], [0, face * 3.1]], 20));
    k.with({ mat: 'metalpaint', tint: RED, uv: 2.2 }, () => k.lathe([[0, -face], [r * 0.965, -face], [r, -face * 0.4], [r, face * 0.5], [r * 0.965, face]], 36));
  });
  return k;
}
/** The pole behind such a disc, `h` from its middle down to the ground. */
export function poleModel(h: number, r: number): MeshKit {
  const k = new MeshKit(), x = -r * 0.06 - 0.75; k.at(x, 0, 0, () => {
    k.with({ mat: 'beam', tint: [1.25, 1.05, 0.85] }, () => k.lathe([[0, -h], [1, -h], [0.85, -h * 0.5], [0.72, r * 0.5], [0, r * 0.62]], 8)); k.with({ mat: 'fabric', tint: RED, uv: 1.4 }, () => { for (const z of [-r - 2.2, -r - 3.6]) k.tube(0.98, 0.5, z, z + 0.8, 8); });
    k.with({ mat: 'wood', tint: [0.9, 0.8, 0.7] }, () => { k.box(-5.5, -0.9, -h, 5.5, 0.9, -h + 1.1, 0.2); k.box(-0.9, -5.5, -h + 0.01, 0.9, 5.5, -h + 1.11, 0.2); });
  });
  return k;
}

/** Where a wing is fixed to the pad, from the middle of it. */
export const SHOULDER = v3(1.5, 2.6, 0.4);
/** Without its wings: it flies towards +X, its back is +Z. */
export function lureModel(): MeshKit {
  const k = new MeshKit(), ring = (z: number, w: number, h: number): ReturnType<typeof v3>[] => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return v3(Math.cos(a) * h, Math.sin(a) * w, z); });
  k.rot('y', 90, () => k.with({ mat: 'leather', tint: [1.35, 0.55, 0.22], uv: 0.8 }, () => k.loft([ring(-9.5, 0.6, 0.4), ring(-8, 2.2, 1.1), ring(-4, 3.4, 1.9), ring(0.5, 4.1, 2.4), ring(4, 3.5, 2.2), ring(6.2, 2.4, 1.7), ring(8.2, 1.8, 1.4), ring(9.6, 0.5, 0.5)])));
  // a round piece of embroidery on its back, and two ribbons behind it
  k.at(0.5, 0, 2.05, () => { for (const [from, to, tint] of [[0, 1.3, GOLD], [1.3, 2.6, RED], [2.6, 3.5, CREAM]] as const) k.with({ mat: 'fabric', tint, uv: 1.6 }, () => k.lathe([[to, 0.4], [from, 0.5]], 24)); });
  k.with({ mat: 'fabric', tint: RED, uv: 1.2 }, () => { for (const s of [-1, 1]) k.sweep(Array.from({ length: 9 }, (_, i) => v3(-8.4 - i * 1.5, s * (0.9 + i * 0.22) + Math.sin(i * 1.1 + s) * 0.5, 0.3 + Math.sin(i * 0.9) * 0.5)), (t) => 0.62 - t * 0.25, 4); });
  return k;
}
/** The left wing from its root outwards (+Y), or the right one; nine feathers, red with white ends like the discs, so that it is seen before the sky and before a wall. */
export function wingModel(side: 1 | -1): MeshKit {
  const k = new MeshKit(), draw = (): void => {
    k.with({ mat: 'fabric', tint: CREAM, uv: 1 }, () => k.sweep([v3(0, -1, 0), v3(2.2, 3.2, 0.2), v3(1.9, 8, 0.1), v3(-1.6, 13.2, 0)], (t) => 1.15 - t * 0.7, 6));
    for (let i = 0; i < 9; i++) { const t = i / 8, x = 1.6 - Math.max(0, t - 0.55) * 7, y = -0.4 + t * 12.6, turn = 176 - t * 62, long = 7.6 + Math.sin(t * Math.PI * 0.8) * 2.6; k.at(x, y, -0.1 + i * 0.05, () => k.rot('z', turn, () => { k.with({ mat: 'fabric', tint: RED, uv: 1.4 }, () => k.box(0, -0.95, -0.1, long * 0.62, 0.95, 0.1)); k.with({ mat: 'fabric', tint: CREAM, uv: 1.4 }, () => k.box(long * 0.62, -0.9, -0.1, long, 0.72, 0.1, 0.05)); })); }
  };
  if (side > 0) draw(); else k.push(new Float64Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0]), draw); return k;
}
