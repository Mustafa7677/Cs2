import { describe, expect, it } from 'vitest';
import { drillOf, DRILLS } from '../Game/drill.ts';
import { discModel, lureModel, poleModel, SHOULDER, wingModel } from '../Models/mark.ts';
import type { MeshKit } from '../Models/meshKit.ts';

/** Corners of everything that is drawn. */
function box(k: MeshKit): { lo: number[]; hi: number[] } { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], p = k.pos; for (let i = 0; i < p.length; i += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a]!, p[i + a]!); hi[a] = Math.max(hi[a]!, p[i + a]!); } return { lo, hi }; }

describe('what comes up in the exercises for the aim', () => {
  const sizes = [...new Set(DRILLS.map(drillOf).filter((d) => d.what === 'disc').map((d) => d.r))];
  it('is as large as what a bullet can hit, no more and no less', () => { for (const r of sizes) { const { lo, hi } = box(discModel(r)); for (const a of [1, 2]) { expect(hi[a]!).toBeCloseTo(r, 0); expect(lo[a]!).toBeCloseTo(-r, 0); } expect(hi[0]! - lo[0]!).toBeLessThan(r * 0.5); } });
  it('stands on a pole that reaches the ground and does not look out above it', () => { for (const r of sizes) for (const h of [34, 92]) { const { lo, hi } = box(poleModel(h, r)); expect(lo[2]!).toBeCloseTo(-h, 1); expect(hi[2]!).toBeLessThan(r); expect(hi[0]!).toBeGreaterThan(-r * 0.06 - 8); } });
  it('is a lure whose wings are as wide as what a bullet can hit, left and right alike', () => {
    const { r } = drillOf('lure'), body = box(lureModel()), left = box(wingModel(1)), right = box(wingModel(-1)), span = left.hi[1]! + SHOULDER.y; expect(span).toBeGreaterThan(r * 1.1); expect(span).toBeLessThan(r * 2); for (const a of [0, 2]) { expect(right.lo[a]!).toBeCloseTo(left.lo[a]!, 3); expect(right.hi[a]!).toBeCloseTo(left.hi[a]!, 3); } expect(right.lo[1]!).toBeCloseTo(-left.hi[1]!, 3); expect(Math.max(...body.hi.map(Math.abs), ...body.lo.map(Math.abs))).toBeLessThan(r * 2);
  });
});
