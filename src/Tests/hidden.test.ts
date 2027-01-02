/** Triangles that nobody can ever see are not worth drawing: what lies under straps, inside boots, behind plates. */
import { describe, expect, it } from 'vitest';
import { withoutHidden } from '../../tools/bake/hidden.ts';
import { rigid, type PersonPiece } from '../Models/people/sculptor.ts';

/** A closed box, each side split into `n` x `n` squares. */
function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, bone = 1, n = 3): PersonPiece {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], uv: number[] = [], wear: number[] = [], lo = [x0, y0, z0], hi = [x1, y1, z1];
  for (let a = 0; a < 3; a++) for (const way of [1, -1]) {
    const b = (a + 1) % 3, c = (a + 2) % 3, from = pos.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const p = [0, 0, 0], q = [0, 0, 0]; p[a] = way > 0 ? hi[a]! : lo[a]!; p[b] = lo[b]! + ((hi[b]! - lo[b]!) * i) / n; p[c] = lo[c]! + ((hi[c]! - lo[c]!) * j) / n; q[a] = way; pos.push(...p); nor.push(...q); uv.push(pos.length, i * 10 + j); wear.push(pos.length / 1000); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const s = from + i * (n + 1) + j, t = s + n + 1; idx.push(...(way > 0 ? [s, t, t + 1, s, t + 1, s + 1] : [s, t + 1, t, s, s + 1, t + 1])); }
  }
  return { mesh: { pos, nor, idx }, mat: 'cloth', tint: [1, 1, 1], wear, uv, bones: rigid(bone), part: 'body' };
}
const tris = (p: PersonPiece | undefined): number => (p ? p.mesh.idx.length / 3 : 0);

describe('triangles that nobody can see', () => {
  it('go when a closed piece lies wholly inside another one, and the outer one stays as it is', () => { const outer = box(-5, -5, -5, 5, 5, 5), inner = box(-2, -2, -2, 2, 2, 2), out = withoutHidden([outer, inner]); expect(out.length).toBe(1); expect(out[0]!.mesh.idx).toEqual(outer.mesh.idx); });
  it('stay when the inner piece moves with another bone: it may come out', () => { const out = withoutHidden([box(-5, -5, -5, 5, 5, 5), box(-2, -2, -2, 2, 2, 2, 7)]); expect(out.length).toBe(2); expect(tris(out[1])).toBe(tris(box(0, 0, 0, 1, 1, 1))); });
  it('go under a strap that lies on cloth, while the strap is seen from outside', () => {
    const cloth = box(-6, -6, -1, 6, 6, 0, 1, 12), strap = box(-1.9, -5, -0.2, 1.9, 5, 0.2, 1, 9), out = withoutHidden([cloth, strap]); expect(tris(out[0])).toBeLessThan(tris(cloth) - 20); const top = out[1]!; let up = 0, down = 0;
    for (let t = 0; t < top.mesh.idx.length; t += 3) { const n = top.mesh.nor[top.mesh.idx[t]! * 3 + 2]!; if (n > 0.5) up++; if (n < -0.5) down++; } expect(up).toBe(9 * 9 * 2); expect(down).toBe(0);
  });
  it('take their corners with them, and the others keep place, direction, pattern and wear', () => {
    const cloth = box(-6, -6, -1, 6, 6, 0, 1, 12), strap = box(-1.9, -5, -0.2, 1.9, 5, 0.2, 1, 9), out = withoutHidden([cloth, strap]), before = new Map<string, string>(); const key = (p: PersonPiece, i: number): string => [...p.mesh.pos.slice(i * 3, i * 3 + 3), ...p.mesh.nor.slice(i * 3, i * 3 + 3)].join(), rest = (p: PersonPiece, i: number): string => [...p.uv.slice(i * 2, i * 2 + 2), (p.wear as number[])[i]].join();
    for (const p of [cloth, strap]) for (let i = 0; i < p.mesh.pos.length / 3; i++) before.set(key(p, i), rest(p, i)); for (const p of out) { const n = p.mesh.pos.length / 3; expect(p.mesh.nor.length).toBe(n * 3); expect(p.uv.length).toBe(n * 2); expect((p.wear as number[]).length).toBe(n); expect(new Set(p.mesh.idx).size).toBe(n); for (let i = 0; i < n; i++) expect(before.get(key(p, i))).toBe(rest(p, i)); }
  });
  it('are also those that lie under a piece that is not looked at itself', () => { const inner = box(-2, -2, -2, 2, 2, 2), outer = box(-5, -5, -5, 5, 5, 5); expect(withoutHidden([inner], [outer]).length).toBe(0); expect(withoutHidden([inner]).length).toBe(1); });
});
