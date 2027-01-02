/**
 * What a person is put together from: cloth and everything round out of distance fields, boxes and buckles out of the
 * modelling kit. Only tools/bake/models.ts runs this; the game loads the finished file.
 */
import { BONE, LEG, REST } from '../../Animation/figure.ts';
import { smooth01, type N3 } from '../../Animation/xf.ts';
import { v3, type V3 } from '../../Physics/vec.ts';
import { material } from '../../Materials/library.ts';
import { MeshKit, type RGB } from '../meshKit.ts';
import { decimate, smax, smin, surfaceNets, wobble, type Field, type SdfMesh } from '../sdf.ts';

export type Weights = (x: number, y: number, z: number) => [number, number][];
/** Place in the texture, HU. `around`: how long a full turn is; where it ends the corners are doubled, and the length is fitted to the tiles, so that no seam is to be seen. */
export interface Skin { (x: number, y: number, z: number): [number, number]; around?: number }
/** The body, one of the heads that it can have, or a forearm with its hand, which lies in the space of the hand. */
export type Part = 'body' | 'head0' | 'head1' | 'head2' | 'armR' | 'armL';
export interface PersonPiece { mesh: SdfMesh; mat: string; tint: RGB; wear: number | readonly number[]; /** Places in the texture, HU. */ uv: readonly number[]; bones: Weights; part: Part }
export interface Cloth { mat: string; tint: RGB; wear?: number }

export const S = smooth01, KNEE = REST.hip[2] - LEG.thigh;
export const rigid = (bone: number): Weights => () => [[bone, 1]];
/** Cloth of the trunk bends along the spine. */
export const trunk: Weights = (_x, _y, z) => { const p = 1 - S((z - 40.5) / 5), c = S((z - 46.5) / 5.5), n = S((z - 59.6) / 2.6); return [[BONE.pelvis, p], [BONE.spine, Math.max(0, 1 - p - c)], [BONE.chest, c * (1 - n)], [BONE.neck, c * n]]; };
/** Stiff things over the ribs: they go with the chest, and give way a little at their lower edge. */
export const vest: Weights = (_x, _y, z) => { const c = S((z - 41) / 8); return [[BONE.spine, 1 - c], [BONE.chest, c]]; };
/** Something hard keeps its shape: all of it goes where the cloth goes at one place. */
export const at = (w: Weights, x: number, y: number, z: number): Weights => { const l = w(x, y, z); return () => l.map(([b, k]) => [b, k]); };
export const legOf = (s: 0 | 1): Weights => (_x, _y, z) => { const t = S((41 - z) / 5.4), k = S((KNEE + 2.3 - z) / 4.6), a = S((5.8 - z) / 2.8); return [[BONE.pelvis, 1 - t], [s ? BONE.thighL : BONE.thighR, t * (1 - k)], [s ? BONE.shinL : BONE.shinR, t * k * (1 - a)], [s ? BONE.footL : BONE.footR, t * k * a]]; };
/** The hem of a jacket goes with both legs. */
export const hem: Weights = (_x, y, z) => { const t = S((41.4 - z) / 6) * 0.8, l = S((y + 3) / 6), c = S((z - 46.5) / 5.5), p = (1 - t) * (1 - S((z - 40.5) / 5)), n = S((z - 59.6) / 2.6); return [[BONE.pelvis, p], [BONE.thighR, t * (1 - l)], [BONE.thighL, t * l], [BONE.spine, Math.max(0, 1 - t - p - c)], [BONE.chest, c * (1 - n)], [BONE.neck, c * n]]; };
/** Along the hanging arm from the shoulder, and across it, both in the plane of the two. */
export const along = (y: number, z: number): [number, number] => { const a = Math.abs(y) + REST.shoulder[1], b = z - REST.shoulder[2]; return [(a - b) * Math.SQRT1_2, (a + b) * Math.SQRT1_2]; };
export const armOf = (s: 0 | 1): Weights => (_x, y, z) => { const u = S((along(y, z)[0] + 1.6) / 4.4); return [[BONE.chest, 1 - u], [s ? BONE.upperL : BONE.upperR, u]]; };
export const onHead = rigid(BONE.head);
/** Cloth between collar and chin. */
export const neck: Weights = (_x, _y, z) => { const c = 1 - S((z - 57.5) / 3), t = S((z - 61.5) / 3.4); return [[BONE.chest, c], [BONE.neck, (1 - c) * (1 - t)], [BONE.head, (1 - c) * t]]; };
const turning = (r: number, f: (x: number, y: number, z: number) => [number, number]): Skin => Object.assign(f, { around: 2 * Math.PI * r });
/** Textures wrap around an upright axis. `up` moves the pattern, so that the left leg is not the right one. */
export const round = (cx: number, cy: number, r: number, k = 1, up = 0): Skin => turning(r * k, (x, y, z) => [Math.atan2(y - cy, x - cx) * r * k, z * k + up]);
/** Around the hanging arm. */
export const roundArm = (k = 1, up = 0): Skin => turning(2.6 * k, (x, y, z) => { const [s, t] = along(y, z); return [Math.atan2(t, x - REST.shoulder[0]) * 2.6 * k, s * k + up]; });
/** Over a cap or a helmet, laid on from above. */
export const dome = (cx: number, cy: number, cz: number, r: number): Skin => (x, y, z) => { const a = x - cx, b = y - cy, h = Math.hypot(a, b) || 1e-6, t = Math.atan2(h, z - cz) * r; return [(t * a) / h, (t * b) / h]; };
/** Straight from ahead, from the side, from above. */
export const ahead = (k = 1): Skin => (_x, y, z) => [y * k, z * k], aside = (k = 1): Skin => (x, _y, z) => [x * k, z * k], above = (k = 1): Skin => (x, y) => [x * k, y * k];

export const bump = (x: number, c: number, w: number): number => Math.exp(-(((x - c) / w) ** 2));
/** A rounded rectangle around the origin, negative inside. */
export const plaque = (a: number, b: number, w: number, h: number, r = 0.3): number => { const p = Math.abs(a) - w + r, q = Math.abs(b) - h + r; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0) - r; };
/** Something laid on a surface: so thick, inside a region. It goes down into what it lies on; nobody sees that, and a thick piece keeps its shape with few triangles. */
export const laid = (f: Field, t: number, region: Field, r = 0.12, sink = 0.75): Field => (x, y, z) => smax(smax(f(x, y, z) - t, -(f(x, y, z) + sink), 0.05), region(x, y, z), r);
/** How far ahead (`way` 1) or behind (-1) a surface lies at this place, seen from outside. */
export function front(f: Field, y: number, z: number, way: 1 | -1 = 1): number { let x = 14; for (let i = 0; i < 60 && x > 0; i++) { const d = f(x * way, y, z); if (d < 0.004) break; x -= d * 0.8; } return x * way; }
/** Draws lines of this width on a surface that looks ahead or back: letters, ornaments, seams. */
export function strokes(k: MeshKit, lines: readonly (readonly [number, number][])[], width: number, surface: (y: number, z: number) => number, way: 1 | -1, lift = 0.07): void {
  for (const l of lines) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i]!, [c, d] = l[i + 1]!, n = Math.hypot(c - a, d - b) || 1, ey = ((c - a) / n) * width * 0.45, ez = ((d - b) / n) * width * 0.45, ny = (-(d - b) / n) * width * 0.5, nz = ((c - a) / n) * width * 0.5, p = (y: number, z: number): V3 => v3(surface(y, z) + lift * way, y, z); const four = [p(a - ey - ny, b - ez - nz), p(a - ey + ny, b - ez + nz), p(c + ey + ny, d + ez + nz), p(c + ey - ny, d + ez - nz)]; k.poly(way > 0 ? four.reverse() : four, v3(way, 0, 0)); }
}
/** Horns of a ram, the oldest ornament of the steppe: two curls on one stem. `h` is their height, the middle is 0, 0. */
export function horns(h: number, fine = 9): [number, number][][] {
  const curl = (k: 1 | -1): [number, number][] => { const o: [number, number][] = [[0, -0.5 * h], [0, -0.02 * h]]; for (let i = 0; i <= fine; i++) { const t = i / fine, a = Math.PI - t * 4.9, r = 0.27 * h * (1 - 0.62 * t); o.push([k * (0.27 * h + Math.cos(a) * r), 0.1 * h + Math.sin(a) * r * 1.1]); } return o; };
  return [curl(1), curl(-1), [[-0.2 * h, -0.36 * h], [0, -0.5 * h], [0.2 * h, -0.36 * h]]];
}
export const join = (r: number, ...l: Field[]): Field => (x, y, z) => { let d = l[0]!(x, y, z); for (let i = 1; i < l.length; i++) d = smin(d, l[i]!(x, y, z), r); return d; };

/** Lays the texture on. Triangles over the end of a turn get corners of their own there. */
export function wrapped(m: SdfMesh, skin: Skin, tile: number): { mesh: SdfMesh; uv: number[] } {
  const turn = skin.around ? Math.max(1, Math.round(skin.around / tile)) * tile : 0, f = skin.around ? turn / skin.around : 1, { pos, nor } = m, uv: number[] = []; for (let i = 0; i < pos.length; i += 3) { const [u, v] = skin(pos[i]!, pos[i + 1]!, pos[i + 2]!); uv.push(u * f, v); }
  if (!turn) return { mesh: m, uv }; const idx = m.idx.slice(), twins = new Map<number, number>(), P = pos.slice(), N = nor.slice();
  for (let t = 0; t < idx.length; t += 3) { const most = Math.max(uv[idx[t]! * 2]!, uv[idx[t + 1]! * 2]!, uv[idx[t + 2]! * 2]!); for (let e = 0; e < 3; e++) { const i = idx[t + e]!; if (most - uv[i * 2]! <= turn / 2) continue; let n = twins.get(i); if (n === undefined) { n = P.length / 3; twins.set(i, n); for (let a = 0; a < 3; a++) { P.push(pos[i * 3 + a]!); N.push(nor[i * 3 + a]!); } uv.push(uv[i * 2]! + turn, uv[i * 2 + 1]!); } idx[t + e] = n; } }
  return { mesh: { pos: P, nor: N, idx }, uv };
}

/** `share` of the triangles: nearly all for eyes close by, about 0.4 for everyday, below 0.2 for people far away, who wear nothing small. */
export class Sculptor {
  readonly out: PersonPiece[] = []; part: Part = 'body'; readonly share: number; /** Hard edges are rounded. */ readonly close: boolean; readonly far: boolean;
  constructor(share: number) { this.share = share; this.close = share > 0.6; this.far = share < 0.2; }
  /** Folds of cloth, -1..1: sharp ridges between soft hollows. From afar there are none. */
  pleat(x: number, y: number, z: number): number { return this.far ? 0 : 1 - 2 * Math.abs(wobble(x, y, z)) ** 0.8; }
  soft(f: Field, min: N3, max: N3, step: number, target: number, c: Cloth, bones: Weights, skin: Skin): void {
    if (this.far && target < 400) return; const m = surfaceNets(f, min, max, step * (this.close ? 1 : this.far ? 1.8 : 1.35)); if (!m.idx.length) return;
    this.out.push({ ...wrapped(decimate(m, Math.max(24, target * this.share), undefined, this.close ? 0.25 : this.far ? -0.2 : 0.1), skin, material(c.mat).tile), mat: c.mat, tint: c.tint, wear: c.wear ?? 0, bones, part: this.part });
  }
  /** Both sides of the body: `f` gets 0 and -1 for the right one, 1 and 1 for the left one. */
  sides(f: (s: 0 | 1, k: 1 | -1) => void): void { f(0, -1); f(1, 1); }
  /** Boxes, buckles, letters. `small`: nobody far away sees them. */
  hard(bones: Weights, build: (k: MeshKit) => void, small = true): void {
    if (this.far && small) return; const k = new MeshKit(); build(k); const { pos, nor, uv, wear, which, idx } = k;
    k.coats.forEach((c, i) => {
      const to = new Map<number, number>(), mesh: SdfMesh = { pos: [], nor: [], idx: [] }, uvs: number[] = [], rub: number[] = [];
      for (let t = 0; t < idx.length; t += 3) { if (which[idx[t]!] !== i) continue; for (let e = 0; e < 3; e++) { const v = idx[t + e]!; let n = to.get(v); if (n === undefined) { n = mesh.pos.length / 3; to.set(v, n); mesh.pos.push(pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!); mesh.nor.push(nor[v * 3]!, nor[v * 3 + 1]!, nor[v * 3 + 2]!); uvs.push(uv[v * 2]!, uv[v * 2 + 1]!); rub.push(wear[v]! * 0.6); } mesh.idx.push(n); } }
      this.out.push({ mesh, mat: c.mat, tint: c.tint, wear: rub, uv: uvs, bones, part: this.part });
    });
  }
  /** Width of a rounded edge. */
  edge(b: number): number { return this.close ? b : 0; }
}
