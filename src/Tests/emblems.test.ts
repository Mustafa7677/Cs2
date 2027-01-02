import { describe, expect, it } from 'vitest';
import { GRADES, MEDALS, RANKS } from '../Game/career.ts';
import { medalMark, rankMark, RANK_PICTURES } from '../UI/emblems.ts';
import { SIGN_NAMES, inner } from '../UI/signs.ts';

const broken = /NaN|undefined|null|Infinity/;
describe('the signs of rank', () => {
  it('are as many as there are ranks, and none looks like another', () => { expect(RANK_PICTURES).toBe(RANKS.length); const all = [rankMark(null), ...RANKS.map((_, i) => rankMark(i))]; expect(new Set(all).size).toBe(RANKS.length + 1); for (const s of all) expect(s).not.toMatch(broken); });
  it('open and close every group', () => { for (const s of RANKS.map((_, i) => rankMark(i))) expect(s.match(/<g[ >]/g)?.length ?? 0).toBe(s.match(/<\/g>/g)?.length ?? 0); });
});
describe('the medals', () => {
  it('have a sign of their own each', () => { const all = MEDALS.map((m) => medalMark(m.id, 1)); expect(new Set(all).size).toBe(MEDALS.length); for (const s of all) expect(s).not.toMatch(broken); });
  it('look different in every grade', () => { for (const m of MEDALS) expect(new Set(Array.from({ length: GRADES + 1 }, (_, g) => medalMark(m.id, g))).size).toBe(GRADES + 1); });
});
describe('the small signs', () => { it('can be put into another picture', () => { for (const n of SIGN_NAMES) expect(inner(n)).toMatch(/^<path /); }); });
