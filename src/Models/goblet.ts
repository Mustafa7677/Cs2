/**
 * The goblet of the cup: a bowl of metal on a foot of dark stone, with the horns of a ram for handles, a band of enamel with the same horns around it,
 * the sun on both its faces and a shanyraq on its lid. The middle of its foot is the origin, +Z is up, +X looks at whoever stands before it, the handles lie along Y. HU.
 */
import { v3, type V3 } from '../Physics/vec.ts';
import { MeshKit, type P2, type Paint, type RGB } from './meshKit.ts';

/** Radius of the foot, and the height of the whole. */
export const FOOT = 3.9, HIGH = 21.1;
/** Bronze, silver and gold, and the enamel on each: carnelian, lapis and turquoise. */
const METAL: readonly RGB[] = [[1.34, 0.76, 0.42], [1.42, 1.42, 1.48], [1.52, 1.04, 0.33]], ENAMEL: readonly RGB[] = [[1.35, 0.16, 0.1], [0.14, 0.26, 1.2], [0.05, 0.92, 0.95]];
const STONE: Paint = { mat: 'marble', tint: [0.055, 0.06, 0.075], uv: 1.5 };

/** Smooth way through points: `u` 0 at the first, 1 at the last. */
function along(l: readonly P2[], u: number): P2 {
  const n = l.length - 1, at = Math.min(n - 1e-9, Math.max(0, u * n)), i = Math.floor(at), t = at - i, [p, a, b, q] = [l[Math.max(0, i - 1)]!, l[i]!, l[i + 1]!, l[Math.min(n, i + 2)]!]; const f = (k: 0 | 1): number => 0.5 * (2 * a[k] + (b[k] - p[k]) * t + (2 * p[k] - 5 * a[k] + 4 * b[k] - q[k]) * t * t + (3 * a[k] - p[k] - 3 * b[k] + q[k]) * t ** 3); return [f(0), f(1)];
}
/** Its outline from below to above, radius and height: the foot and its stem, the bowl, the lid. */
const STEM: readonly P2[] = [[3.55, 1.5], [3.55, 1.85], [3.15, 2.12], [2.2, 2.45], [1.35, 2.95], [0.92, 3.6], [0.86, 4.05], [1.05, 4.2], [1.38, 4.42], [1.5, 4.7], [1.38, 4.98], [1.05, 5.2], [0.98, 5.4]];
const BOWL: readonly P2[] = [[1, 5.45], [1.55, 5.72], [2.65, 6.3], [3.75, 7.3], [4.5, 8.5], [4.95, 9.9], [5.2, 11.3], [5.3, 12.5]], LID: readonly P2[] = [[5.2, 13.25], [4.9, 13.65], [4.1, 14.35], [2.9, 14.98], [1.75, 15.42], [1, 15.75], [0.7, 16.1]];
const RIM: readonly P2[] = [[5.3, 12.5], [5.66, 12.62], [5.84, 12.88], [5.66, 13.14], [5.2, 13.25]];
const BOWLED: readonly P2[] = Array.from({ length: 22 }, (_, i) => along(BOWL, i / 21)), OUTLINE: readonly P2[] = [[FOOT, 0], [FOOT, 1.2], ...STEM, ...BOWLED, ...RIM, ...LID];
/** How far it reaches from its axis at a height, without the handles; nothing below it and above its lid. */
export function bowlAt(z: number): number { if (z < 0) return 0; let r = 0; for (let i = 1; i < OUTLINE.length; i++) { const [a, b] = [OUTLINE[i - 1]!, OUTLINE[i]!]; if (z >= a[1] && z <= b[1] && b[1] > a[1]) r = Math.max(r, a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1])); } return r; }

/** The left handle, out of the bowl, outward, down and in again: along Y and Z. */
const HORN: readonly P2[] = [[4.6, 11], [6.5, 12.5], [8.8, 13], [10.7, 11.9], [11.5, 9.8], [11.2, 7.8], [10.2, 6.6], [8.6, 6.25], [7, 6.35], [5.85, 7.3], [5.95, 8.9], [7.1, 9.7]];
/** Middle of the left handle and its thickness; `u`: 0 in the bowl, 1 at its tip. */
export function hornAt(u: number): { y: number; z: number; r: number } { const [y, z] = along(HORN, u); return { y, z, r: 1 - 0.62 * Math.max(0, u) ** 1.35 }; }
/** Where a hand holds it: the middle of the lowest stretch. */
export const GRIP = (() => { let best = hornAt(0); for (let u = 0.5; u < 0.8; u += 0.002) { const h = hornAt(u); if (Math.abs(h.y - 8.6) < Math.abs(best.y - 8.6)) best = h; } return best; })();

/** A point on the face of the bowl: so far to the left of its middle and so high, `up` over the metal. `turn`: degrees around the axis. */
function on(turn: number, side: number, z: number, up: number): V3 { const r = bowlAt(z), a = (turn * Math.PI) / 180 + side / r, lean = (bowlAt(z + 0.05) - bowlAt(z - 0.05)) / 0.1, l = Math.hypot(1, lean); return v3((r + up / l) * Math.cos(a), (r + up / l) * Math.sin(a), z - (up * lean) / l); }
/** The horns of a ram as weavers draw them: half of a pair, to the right and up from its root. */
const CURL: readonly P2[] = [[0, -0.72], [0, -0.1], [0.2, 0.42], [0.58, 0.64], [0.98, 0.42], [1, 0.02], [0.72, -0.2], [0.46, -0.04], [0.56, 0.2]];

/** All of it in one kit; `tier`: 0 for bronze, 1 for silver, 2 for gold. */
export function gobletModel(tier: number): MeshKit {
  const k = new MeshKit(), metal: Paint = { mat: 'bright', tint: METAL[tier] ?? METAL[2]!, uv: 0.5 }, enamel: Paint = { mat: 'plastic', tint: ENAMEL[tier] ?? ENAMEL[2]!, uv: 1.5 };
  k.with(STONE, () => k.lathe([[0, 0], [FOOT - 0.12, 0], [FOOT, 0.12], [FOOT, 1.2], [FOOT - 0.3, 1.5], [0, 1.5]], 40, { crease: 20 }));
  k.with(metal, () => {
    k.tube(FOOT + 0.07, FOOT - 0.1, 0.45, 0.78, 40); k.lathe([...STEM], 32, { crease: 62 }); k.lathe([...BOWLED, ...RIM.slice(1), ...LID.slice(1)], 48, { crease: 62 }); k.ball(0, 0, 16.5, 0.66, 0.66, 0.66, 14, 8);
    // two rings that hold the enamel
    for (const z of [9.72, 11.98]) { const r = bowlAt(z); k.lathe([[r - 0.05, z - 0.17], [r + 0.15, z - 0.07], [r + 0.15, z + 0.07], [r - 0.05, z + 0.17]], 48, { crease: 75 }); }
    // the handles, ringed like horns
    const path = Array.from({ length: 105 }, (_, i) => hornAt(i / 104)); k.mirrorY(() => { k.sweep(path.map((h) => v3(0, h.y, h.z)), (u) => hornAt(u).r * (u < 0.92 ? 1 + 0.05 * Math.cos(u * 26 * 2 * Math.PI) : Math.sqrt(Math.max(0.02, 1 - ((u - 0.92) / 0.08) ** 2))), 10); });
    for (const face of [0, 180]) {
      // the sun on both faces
      const mid = 7.95, [c, a, b] = [on(face, 0, mid, 0.02), on(face, 0, mid - 0.4, 0.02), on(face, 0, mid + 0.4, 0.02)], lean = (Math.atan2(Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y), b.z - a.z) * 180) / Math.PI; k.rot('z', face, () => k.at(Math.hypot(c.x, c.y), 0, c.z, () => k.rot('y', lean, () => k.with(enamel, () => k.ball(0, 0, 0, 0.26, 0.74, 0.74, 18, 8)))));
      for (let i = 0; i < 16; i++) { const t = (i / 16) * 2 * Math.PI, at = (r: number): V3 => on(face, Math.cos(t) * r, mid + Math.sin(t) * r * 0.86, 0.05), long = i % 2 ? 1.34 : 1.66; k.sweep([at(0.9), at((0.9 + long) / 2), at(long)], (u) => 0.18 * (1 - u * 0.78), 4); }
    }
    // the horns around the band, and a stud between two of them; the handles come out where there would be a pair
    for (let i = 0; i < 12; i++) { const turn = i * 30; if (turn % 180 !== 90) for (const s of [1, -1]) k.sweep(Array.from({ length: 17 }, (_, j) => { const [a, h] = along(CURL, j / 16); return on(turn, a * s, 10.9 + h, 0.1); }), (u) => 0.1 * (1 - u * 0.35), 4); if (turn % 180 !== 60 && turn % 180 !== 90) { const p = on(turn + 15, 0, 10.35, 0.08); k.ball(p.x, p.y, p.z, 0.16, 0.16, 0.16, 6, 4); } }
    // the shanyraq on the lid: a wheel with two times three staves that cross and bulge a little
    k.at(0, 0, 18.75, () => { k.sweep(Array.from({ length: 29 }, (_, i) => { const a = (i / 28) * 2 * Math.PI; return v3(0, Math.cos(a) * 2.12, Math.sin(a) * 2.12); }), 0.23, 7); for (const turned of [false, true]) for (const o of [-0.5, 0, 0.5]) { const half = Math.sqrt(2.12 ** 2 - o * o); k.sweep(Array.from({ length: 7 }, (_, i) => { const s = (i / 6) * 2 - 1, x = 0.3 * (1 - s * s) * (turned ? 1 : -1); return turned ? v3(x, s * half, o) : v3(x, o, s * half); }), 0.115, 5); } });
  });
  // the band, and stones around the knob of the stem
  k.with(enamel, () => { k.lathe(Array.from({ length: 7 }, (_, i): P2 => { const z = 9.85 + i * 0.335; return [bowlAt(z) + 0.05, z]; }), 48, { crease: 40 }); for (let i = 0; i < 8; i++) k.rot('z', i * 45 + 22.5, () => k.ball(1.46, 0, 4.7, 0.17, 0.27, 0.27, 8, 6)); });
  return k;
}
