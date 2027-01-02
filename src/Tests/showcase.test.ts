import { describe, expect, it } from 'vitest';
import { boundsOf, placeFor } from '../Client/showcase.ts';
import { dressable, FINISHES } from '../Game/career.ts';
import { DEG } from '../Physics/vec.ts';
import { BENCH } from '../UI/finishPage.ts';
import { WEAPONS } from '../Weapons/defs.ts';

describe('a weapon by itself before the camera', () => {
  const half = Math.tan(15 * DEG), places = [[2.59, { x: 0.33, y: 0.15, w: 0.38, h: 0.8 }], [1.78, { x: 0.3, y: 0.1, w: 0.44, h: 0.85 }], [0.5, { x: 0.03, y: 0.08, w: 0.94, h: 0.26 }]] as const;
  it.each(places)('stands within its place on a screen %s times as wide as high, and fills most of it', (aspect, s) => {
    for (const id of BENCH) {
      const b = boundsOf(id), p = placeFor(b, s, aspect), x = 0.5 - p.left / (2 * half * aspect * p.far), y = 0.5 - p.up / (2 * half * p.far), wide = b.long / (half * aspect * p.far), high = b.high / (half * p.far); expect(x).toBeCloseTo(s.x + s.w / 2, 6); expect(y).toBeCloseTo(s.y + s.h / 2, 6); expect(wide, id).toBeLessThan(s.w); expect(high, id).toBeLessThan(s.h); expect(Math.max(wide / s.w, high / s.h), id).toBeGreaterThan(0.4);
      // turned about, its near end comes closer and must not reach the lens or leave the picture
      expect(p.far - b.long, id).toBeGreaterThan(8); expect(b.long * 0.72 / (half * aspect * (p.far - b.long * 0.7)), id).toBeLessThan(s.w * 1.25);
    }
  });
  it('can be every weapon that may wear an ornament', () => { expect(new Set(BENCH)).toEqual(new Set(WEAPONS.map((w) => w.id).filter((id) => dressable(id) && BENCH.includes(id)))); for (const w of WEAPONS) if (dressable(w.id) && w.slot <= 3) expect(BENCH, w.id).toContain(w.id); expect(FINISHES.length).toBeGreaterThan(8); });
});
