/**
 * The two sides, sculpted: raiders in a rust-red jacket with a chest rig, and the special unit of the town in blue with a
 * plate carrier. One body for each side and three heads to go with it; the forearms and hands come from hand.ts, in the
 * space of the hand.
 */
import { ARM_L, ARM_R } from '../Animation/figure.ts';
import { armWeights, sculptArm } from './hand.ts';
import { dress } from './people/body.ts';
import { head } from './people/heads.ts';
import { Sculptor, type Part, type PersonPiece } from './people/sculptor.ts';
import type { Look } from './wear.ts';

export type { Look, Part, PersonPiece };

/** `share`: part of the triangles, for people farther away. */
export function sculptPerson(look: Look, share = 1): PersonPiece[] {
  const s = new Sculptor(share); dress(s, look);
  for (const n of [0, 1, 2] as const) { s.part = `head${n}`; head(s, look, n); }
  for (const side of ['r', 'l'] as const) for (const p of sculptArm(look, side, 1, 0.2 * share)) {
    const o = side === 'l' ? ARM_L : ARM_R, k = side === 'l' ? -1 : 1, m = p.mesh; if (side === 'l') { for (let i = 1; i < m.pos.length; i += 3) { m.pos[i]! *= -1; m.nor[i]! *= -1; } for (let i = 0; i < m.idx.length; i += 3) { const t = m.idx[i + 1]!; m.idx[i + 1] = m.idx[i + 2]!; m.idx[i + 2] = t; } }
    const uv: number[] = []; for (let i = 0; i < m.pos.length; i += 3) { const x = m.pos[i]!, y = m.pos[i + 1]!, z = m.pos[i + 2]!; uv.push(x * p.uv, (x < 0.2 ? Math.atan2(y * k, z) * 1.6 : Math.abs(m.nor[i + 2]!) > 0.55 ? y : z + (m.nor[i + 1]! * k > 0 ? 3 : -3)) * p.uv); }
    s.out.push({ mesh: m, mat: p.mat, tint: p.tint, wear: p.wear, uv, part: side === 'l' ? 'armL' : 'armR', bones: (x, y, z) => armWeights(x, y * k, z).map(([b, w]) => [b + o, w]) });
  }
  return s.out;
}
