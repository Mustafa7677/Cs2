/** The sculpted people as they lie in their file: three distances, three heads for each side, and a skeleton that fits the one that is hit. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { ARM_L, ARM_R, BONE, FIGURE_BONES } from '../Animation/figure.ts';
import { headsOf, skinFromFile, unpackModel, type ModelFile, type PartRange, type SkinMeshData } from '../Models/modelFile.ts';
import { material } from '../Materials/library.ts';
import { DETAIL, detailOf, HEADS, headOf } from '../Models/detail.ts';
import type { Look } from '../Models/wear.ts';

const raw = ['people', 'people-near'].map((n) => readFileSync(new URL(`../../public/models/${n}.bin`, import.meta.url))), [most, near] = raw.map((r) => unpackModel(new Uint8Array(gunzipSync(r)))) as [ModelFile, ModelFile], file: ModelFile = { meta: { ...most.meta, ...near.meta }, arrays: { ...most.arrays, ...near.arrays } }, LOOKS: readonly Look[] = ['att', 'def'];
const meta = (k: string): { lo: number[]; hi: number[]; mats: string[]; parts: Record<string, PartRange> } => file.meta[k] as never, mesh = (k: string): SkinMeshData => skinFromFile(meta(k), file.arrays, k);
const CLOTH = ['camo', 'cloth', 'molle', 'fabric'];
/** Corners that one part uses. */
const corners = (k: string, part: string): number[] => { const [from, n] = meta(k).parts[part]!; return [...new Set(mesh(k).idx.slice(from, from + n))]; };
/** Triangles that the graphics card gets for one person. */
const drawn = (k: string, head: number): number => headsOf(mesh(k), meta(k).parts)[head]!.length / 3;

describe('the sculpted people', () => {
  it('are a body, two arms and three heads, one after the other without a gap', () => {
    for (const l of LOOKS) for (const { name } of DETAIL) { const p = meta(l + name).parts; let at = 0; expect(Object.keys(p)).toEqual(['body', 'armR', 'armL', 'head0', 'head1', 'head2']); for (const [from, n] of Object.values(p)) { expect(from).toBe(at); expect(n).toBeGreaterThan(0); at += n; } expect(at).toBe(mesh(l + name).idx.length); }
  });
  it('are drawn with one head each, and never with the triangles of another one', () => {
    const k = 'attNear', p = meta(k).parts, lists = headsOf(mesh(k), p); expect(lists.length).toBe(HEADS); const all = mesh(k).idx;
    lists.forEach((l, i) => { expect(l.length).toBe(p.body![1] + p.armR![1] + p.armL![1] + p[`head${i}`]![1]); expect([...l.slice(-3)]).toEqual([...all.slice(p[`head${i}`]![0] + p[`head${i}`]![1] - 3, p[`head${i}`]![0] + p[`head${i}`]![1])]); });
  });
  it('cost the graphics card less the farther away they are', () => {
    for (const l of LOOKS) for (let h = 0; h < HEADS; h++) { const [near, mid, far] = DETAIL.map((d) => drawn(l + d.name, h)) as [number, number, number], why = `${l} ${h}: ${near} ${mid} ${far}`; expect(near, why).toBeLessThan(27_000); expect(near, why).toBeGreaterThan(14_000); expect(mid, why).toBeLessThan(12_500); expect(far, why).toBeLessThan(4_200); }
  });
  it('are no great load for a phone: what only strong devices draw lies in a file of its own', () => { expect(Object.keys(near.meta).sort()).toEqual(['attNear', 'defNear']); expect(Object.keys(most.meta).sort()).toEqual(['attFar', 'attMid', 'defFar', 'defMid']); expect(raw[0]!.length / 1024).toBeLessThan(750); expect(raw[1]!.length / 1024).toBeLessThan(1000); });
  it('wear cloth whose pattern closes behind them, without a smear where the turn ends', () => {
    for (const l of LOOKS) { const k = `${l}Near`, d = mesh(k), { armR, armL } = meta(k).parts, tile = new Map(d.mats.map((m, i) => [i, material(m).tile])); let long = 0; for (let t = 0; t < d.idx.length; t += 3) { if ((t >= armR![0] && t < armL![0] + armL![1]) || !CLOTH.includes(d.mats[d.tm[d.idx[t]! * 4 + 3]!]!)) continue; const [a, b, c] = [d.idx[t]!, d.idx[t + 1]!, d.idx[t + 2]!], at = (i: number, j: number): number => Math.hypot(...[0, 1, 2].map((q) => d.pos[i * 3 + q]! - d.pos[j * 3 + q]!)), on = (i: number, j: number): number => Math.hypot(d.uv[i * 2]! - d.uv[j * 2]!, d.uv[i * 2 + 1]! - d.uv[j * 2 + 1]!); if (Math.max(on(a, b) - at(a, b) * 6, on(b, c) - at(b, c) * 6, on(a, c) - at(a, c) * 6) > tile.get(d.tm[a * 4 + 3]!)! / 2) long++; } expect(long, l).toBeLessThan(d.idx.length / 3 / 500); }
  });
  it('stand on the ground and are no taller than what can be hit', () => {
    for (const l of LOOKS) for (const { name } of DETAIL) { const k = l + name, { pos } = mesh(k), z = (part: string): number[] => corners(k, part).map((i) => pos[i * 3 + 2]!); const body = z('body'); expect(Math.min(...body), k).toBeGreaterThan(-0.3); expect(Math.min(...body), k).toBeLessThan(0.8); for (let h = 0; h < HEADS; h++) { const t = Math.max(...z(`head${h}`)); expect(t, `${k} ${h}`).toBeGreaterThan(72); expect(t, `${k} ${h}`).toBeLessThan(76.8); } }
  });
  it('hang on bones that there are, each corner with its whole weight', () => {
    for (const l of LOOKS) for (const { name } of DETAIL) { const d = mesh(l + name); let worst = 0, high = 0; for (let i = 0; i < d.weight.length; i += 4) { worst = Math.max(worst, Math.abs(255 - d.weight[i]! - d.weight[i + 1]! - d.weight[i + 2]! - d.weight[i + 3]!)); for (let j = 0; j < 4; j++) if (d.weight[i + j]) high = Math.max(high, d.bone[i + j]!); } expect(worst, l + name).toBe(0); expect(high, l + name).toBeLessThan(FIGURE_BONES); }
  });
  it('have a head that turns with the head, and hands that are not the other one', () => {
    for (const l of LOOKS) { const k = `${l}Near`, d = mesh(k), mostly = (part: string): Map<number, number> => { const m = new Map<number, number>(); for (const i of corners(k, part)) { const b = d.bone[i * 4]!; m.set(b, (m.get(b) ?? 0) + 1); } return m; };
      for (let h = 0; h < HEADS; h++) { const m = mostly(`head${h}`), n = corners(k, `head${h}`).length; expect((m.get(BONE.head) ?? 0) / n, `${l} head ${h}`).toBeGreaterThan(0.6); }
      for (const b of mostly('armR').keys()) expect(b >= ARM_R && b < ARM_L).toBe(true); for (const b of mostly('armL').keys()) expect(b).toBeGreaterThanOrEqual(ARM_L); }
  });
  it('are darker under straps and in folds, and nowhere black', () => {
    for (const l of LOOKS) { const { tm } = mesh(`${l}Near`), seen = new Map<string, Set<number>>(); for (let i = 0; i < tm.length; i += 4) { const m = Math.max(tm[i]!, tm[i + 1]!, tm[i + 2]!); let s = seen.get(`${tm[i + 3]}`); if (!s) seen.set(`${tm[i + 3]}`, (s = new Set())); s.add(m); } expect([...seen.values()].filter((s) => s.size > 12).length, l).toBeGreaterThan(6); }
  });
});

describe('how finely somebody is drawn', () => {
  it('depends on how large they are to be seen', () => { expect(detailOf(100, 74, 1)).toBe('Near'); expect(detailOf(500, 74, 1)).toBe('Mid'); expect(detailOf(1500, 74, 1)).toBe('Far'); });
  it('is finer again through a telescope, for there they are large', () => { expect(detailOf(1500, 20, 1)).not.toBe('Far'); expect(detailOf(900, 15, 1)).toBe('Near'); });
  it('is less on a weaker graphics card', () => { expect(detailOf(200, 74, 0.5)).toBe('Mid'); expect(detailOf(600, 74, 0.5)).toBe('Far'); });
  it('never gets finer by walking away', () => { const order = DETAIL.map((d) => d.name as string); for (const fov of [15, 34, 74, 90]) for (const lod of [0.4, 1, 1.4]) { let last = 0; for (let d = 0; d < 4000; d += 20) { const n = order.indexOf(detailOf(d, fov, lod)); expect(n).toBeGreaterThanOrEqual(last); last = n; } } });
});

describe('the head that somebody gets', () => {
  it('is always the same one for the same person', () => { for (const id of [0, 1, 7, 255, 1000]) { expect(headOf(id)).toBe(headOf(id)); expect(headOf(id)).toBeGreaterThanOrEqual(0); expect(headOf(id)).toBeLessThan(HEADS); expect(Number.isInteger(headOf(id))).toBe(true); } expect(headOf(-4)).toBeGreaterThanOrEqual(0); });
  it('differs within a team: five people who came one after the other have all three', () => { for (let from = 0; from < 9; from++) expect(new Set([0, 1, 2, 3, 4].map((i) => headOf(from + i))).size).toBe(HEADS); });
});
