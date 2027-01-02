import { describe, expect, it } from 'vitest';
import { OWN, TIERS, type Entrant } from '../Game/cup.ts';
import { TEAMS } from '../Game/teams.ts';
import { COLOURS, crestMark, CUP_METALS, gobletMark } from '../UI/crests.ts';

const ALL: readonly Entrant[] = [OWN, ...TEAMS.map((t) => t.id)], broken = /NaN|undefined|null|Infinity/;
const groups = (s: string): number => (s.match(/<g[ >]/g)?.length ?? 0) - (s.match(/<\/g>/g)?.length ?? 0), rgb = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

describe('the signs of the teams', () => {
  it('are one for each team, whole, and none like another', () => { const all = ALL.map(crestMark); expect(new Set(all).size).toBe(8); for (const s of all) { expect(s).not.toMatch(broken); expect(groups(s)).toBe(0); } });
  it('have colours that one can tell apart', () => { for (const a of ALL) for (const b of ALL) if (a < b) { const [x, y] = [rgb(COLOURS[a]), rgb(COLOURS[b])]; expect(Math.hypot(...x.map((v, i) => v - y[i]!)), `${a} ${b}`).toBeGreaterThan(45); } });
});
describe('the goblet of a cup', () => {
  it('is of another metal for each of them, and of stone as long as nobody has won it', () => { expect(CUP_METALS).toHaveLength(TIERS.length); const all = [...TIERS.keys()].flatMap((t) => [gobletMark(t, true), gobletMark(t, false)]); expect(new Set(all).size).toBe(TIERS.length + 1); for (const s of all) { expect(s).not.toMatch(broken); expect(groups(s)).toBe(0); } });
});
