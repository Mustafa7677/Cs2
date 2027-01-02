/** How dark it is between the folds, under the straps and behind the pouches: baked once into the colour of every corner. */
import type { PersonPiece } from '../../src/Models/person.ts';
import { buildBvh, Tracer } from './bvh.ts';

/** Rays from each corner, how far they look, HU, and how dark the deepest corner gets. */
const RAYS = 64, REACH = 7, DEEPEST = 0.22;
/** Directions spread evenly over the half sphere, more of them along the normal. */
const DIRS = Array.from({ length: RAYS }, (_, i) => { const u = (i + 0.5) / RAYS, a = i * 2.399963, r = Math.sqrt(u); return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)] as const; });

/** Light that reaches each corner of a mesh past these pieces, DEEPEST..1. Corners in the open get exactly 1. */
export function shadeOf(pieces: readonly PersonPiece[]): (m: { pos: number[]; nor: number[] }) => Float32Array {
  const n = pieces.reduce((a, p) => a + p.mesh.idx.length / 3, 0), src = new Float32Array(n * 9); let at = 0;
  for (const { mesh: { pos, idx } } of pieces) for (const i of idx) { src[at++] = pos[i * 3]!; src[at++] = pos[i * 3 + 1]!; src[at++] = pos[i * 3 + 2]!; }
  const b = buildBvh(src, n), t = new Tracer(b.nodes, b.tris, new Uint8Array(n), new Int32Array(n).fill(-9));
  return ({ pos, nor }) => {
    const out = new Float32Array(pos.length / 3);
    for (let i = 0; i < out.length; i++) {
      const x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!, nx = nor[i * 3]!, ny = nor[i * 3 + 1]!, nz = nor[i * 3 + 2]!, s = nz < 0 ? -1 : 1, a = -1 / (s + nz), c = nx * ny * a; let dark = 0;
      for (const [u, v, w] of DIRS) { const dx = u * (1 + s * nx * nx * a) + v * c + w * nx, dy = u * s * c + v * (s + ny * ny * a) + w * ny, dz = u * -s * nx + v * -ny + w * nz; if (t.trace(x + nx * 0.09, y + ny * 0.09, z + nz * 0.09, dx, dy, dz, REACH) >= 0) dark += (1 - t.t / REACH) ** 1.5; }
      const open = Math.max(0, Math.min(1, 1.13 - (dark / RAYS) * 1.5)); out[i] = DEEPEST + (1 - DEEPEST) * open;
    }
    return out;
  };
}
