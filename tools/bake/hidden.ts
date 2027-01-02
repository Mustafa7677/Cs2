/** Leaves out the triangles that nobody can ever see: the underside of straps, cloth behind plates, legs inside boots. */
import type { PersonPiece } from '../../src/Models/person.ts';
import { buildBvh, Tracer } from './bvh.ts';

/** Rays from each place on a triangle, how far they look, HU, and how narrow a gap is that nobody looks into. */
const RAYS = 24, REACH = 90, GAP = 1;
/** Two pieces move together when their bones agree this far; else one may come out from under the other. */
const APART = 0.6;
const DIRS = Array.from({ length: RAYS }, (_, i) => { const u = (i + 0.5) / RAYS, a = i * 2.399963, r = Math.sqrt(u); return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)] as const; });
/** Places on a triangle from which one looks around: its middle and near its corners. */
const SPOTS = [[1 / 3, 1 / 3, 1 / 3], [0.84, 0.08, 0.08], [0.08, 0.84, 0.08], [0.08, 0.08, 0.84]] as const;

/** Directions along which the walls of closed pieces are counted, none of them along an axis. */
const WAYS = [[0.267, 0.535, 0.802], [-0.811, 0.324, -0.487], [0.436, -0.873, -0.218]] as const;

/** `also`: pieces that cover others, but are not looked at themselves. */
export function withoutHidden(pieces: readonly PersonPiece[], also: readonly PersonPiece[] = []): PersonPiece[] {
  const all = [...pieces, ...also], n = all.reduce((a, p) => a + p.mesh.idx.length / 3, 0), src = new Float32Array(n * 9), of = new Int32Array(n); let at = 0;
  all.forEach(({ mesh: { pos, idx } }, k) => { for (let i = 0; i < idx.length; i++) { const v = idx[i]!; of[at / 9 | 0] = k; src[at++] = pos[v * 3]!; src[at++] = pos[v * 3 + 1]!; src[at++] = pos[v * 3 + 2]!; } });
  const b = buildBvh(src, n), ray = new Tracer(b.nodes, b.tris, new Uint8Array(n), new Int32Array(n).fill(-9)), owner = b.order;
  return pieces.flatMap((p, me) => {
    const { pos, idx } = p.mesh, keep: number[] = [];
    for (let t = 0; t < idx.length; t += 3) {
      const [A, B, C] = [0, 1, 2].map((e) => { const i = idx[t + e]! * 3; return [pos[i]!, pos[i + 1]!, pos[i + 2]!]; }) as [number[], number[], number[]], ux = B[0]! - A[0]!, uy = B[1]! - A[1]!, uz = B[2]! - A[2]!, vx = C[0]! - A[0]!, vy = C[1]! - A[1]!, vz = C[2]! - A[2]!;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) continue; nx /= l; ny /= l; nz /= l;
      const mid = [0, 1, 2].map((a) => (A[a]! + B[a]! + C[a]!) / 3) as [number, number, number], mine = new Map(p.bones(...mid)), together = new Map<number, boolean>([[me, true]]);
      const goes = (k: number): boolean => { let y = together.get(k); if (y === undefined) { const o = new Map(all[k]!.bones(...mid)); let d = 0; for (const i of new Set([...mine.keys(), ...o.keys()])) d += Math.abs((mine.get(i) ?? 0) - (o.get(i) ?? 0)); together.set(k, (y = d <= APART)); } return y; };
      const s = nz < 0 ? -1 : 1, a = -1 / (s + nz), c = nx * ny * a;
      // within a closed piece one comes out through one wall more than one goes in
      const inside = (x: number, y: number, z: number): boolean => { const votes = new Map<number, number>(); for (const [dx, dy, dz] of WAYS) { const walls = new Map<number, number>(); for (let o = 0; o < REACH;) { const hit = ray.trace(x + dx * o, y + dy * o, z + dz * o, dx, dy, dz, REACH); if (hit < 0) break; const k = of[owner[hit]!]!; walls.set(k, (walls.get(k) ?? 0) + (ray.back ? 1 : -1)); o += ray.t + 1e-3; } for (const [k, w] of walls) if (w > 0) votes.set(k, (votes.get(k) ?? 0) + 1); } for (const [k, v] of votes) if (v > 1 && k !== me && goes(k)) return true; return false; };
      const open = SPOTS.some(([p0, p1, p2]) => { const x = A[0]! * p0 + B[0]! * p1 + C[0]! * p2 + nx * 0.02, y = A[1]! * p0 + B[1]! * p1 + C[1]! * p2 + ny * 0.02, z = A[2]! * p0 + B[2]! * p1 + C[2]! * p2 + nz * 0.02;
        return !inside(x, y, z) && DIRS.some(([u, v, w]) => { const hit = ray.trace(x, y, z, u * (1 + s * nx * nx * a) + v * c + w * nx, u * s * c + v * (s + ny * ny * a) + w * ny, u * -s * nx + v * -ny + w * nz, REACH); return hit < 0 || (!ray.back && ray.t > GAP) || !goes(of[owner[hit]!]!); }); });
      if (open) keep.push(idx[t]!, idx[t + 1]!, idx[t + 2]!);
    }
    return keep.length ? [keep.length === idx.length ? p : only(p, keep)] : [];
  });
}
/** A piece with these triangles alone, and without corners that nobody uses. */
function only(p: PersonPiece, idx: readonly number[]): PersonPiece {
  const to = new Map<number, number>(), pos: number[] = [], nor: number[] = [], uv: number[] = [], wear: number[] = [], old = typeof p.wear === 'number' ? null : p.wear;
  const next = idx.map((i) => { let k = to.get(i); if (k === undefined) { k = to.size; to.set(i, k); for (let a = 0; a < 3; a++) { pos.push(p.mesh.pos[i * 3 + a]!); nor.push(p.mesh.nor[i * 3 + a]!); } uv.push(p.uv[i * 2]!, p.uv[i * 2 + 1]!); if (old) wear.push(old[i]!); } return k; });
  return { ...p, mesh: { pos, nor, idx: next }, uv, wear: old ? wear : p.wear };
}
