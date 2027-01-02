import { describe, expect, it } from 'vitest';
import type { Fighter } from '../Game/fighter.ts';
import { winnersOf } from '../Game/honours.ts';

type Sums = Partial<Pick<Fighter, 'team' | 'kills' | 'heads' | 'deaths' | 'assists' | 'stars' | 'dealt'>>;
const who = (id: number, o: Sums = {}): Fighter => ({ id, team: 1, kills: 0, heads: 0, deaths: 0, assists: 0, stars: 0, dealt: 0, ...o }) as Fighter;
const game = (all: Fighter[], winner: Fighter | number | null): Parameters<typeof winnersOf>[0] => ({ all, winner, table: [...all].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths) });
/** Five with different strengths, and five who have lost. */
const ours = [who(1, { kills: 9, deaths: 8, assists: 2, dealt: 1100, heads: 2, stars: 1 }), who(2, { kills: 17, deaths: 7, assists: 3, dealt: 1900, heads: 6, stars: 4 }), who(3, { kills: 8, deaths: 9, assists: 7, dealt: 900, heads: 1 }), who(4, { kills: 7, deaths: 3, assists: 1, dealt: 800, heads: 1, stars: 1 }), who(5, { kills: 8, deaths: 9, assists: 2, dealt: 850, heads: 7, stars: 1 })], theirs = [6, 7, 8, 9, 10].map((id) => who(id, { team: 2, kills: 20, deaths: 10, dealt: 3000, stars: 2 }));

describe('who stands before everybody at the end of a match', () => {
  it('is the side that has won, the best of it first, whatever the others have done', () => { const l = winnersOf(game([...theirs, ...ours], 1), 5); expect(l.map((w) => w.f.id).sort()).toEqual([1, 2, 3, 4, 5]); expect(l[0]).toMatchObject({ f: ours[1], honour: 'best', n: 17 }); expect(winnersOf(game([...theirs, ...ours], 2), 5).every((w) => w.f.team === 2)).toBe(true); });
  it('are only as many as there is room for, and the best of them', () => { const l = winnersOf(game([...ours, ...theirs], 1), 3); expect(l).toHaveLength(3); expect(l[0]!.f.id).toBe(2); expect(l.map((w) => w.f.id)).toContain(1); expect(winnersOf(game([ours[0]!, theirs[0]!], 1), 5)).toHaveLength(1); });
  it('are each praised for something else, for what they have done better than the others', () => {
    const l = winnersOf(game(ours, 1), 5), of = (id: number): { honour: string | null; n: number } => { const w = l.find((x) => x.f.id === id)!; return { honour: w.honour, n: w.n }; }; expect(new Set(l.map((w) => w.honour)).size).toBe(5);
    expect(of(3)).toEqual({ honour: 'pillar', n: 7 }); expect(of(4)).toEqual({ honour: 'shield', n: 3 }); expect(of(5), 'seven of eight by the head').toEqual({ honour: 'eye', n: 7 }); expect(['eagle', 'torrent']).toContain(of(1).honour);
  });
  it('are not praised for what nobody has done', () => { const idle = [1, 2, 3, 4, 5].map((id) => who(id, id === 1 ? { kills: 3, dealt: 300 } : { deaths: 4 })), l = winnersOf(game(idle, 1), 5); expect(l[0]!.f.id).toBe(1); for (const w of l.slice(1)) { expect(['shield', null]).toContain(w.honour); } expect(l.filter((w) => w.honour === 'shield')).toHaveLength(1); });
  it('are the first three in their order where everybody plays alone', () => { const all = [who(1, { team: 0, kills: 4 }), who(2, { team: 0, kills: 12 }), who(3, { team: 0, kills: 15 }), who(4, { team: 0, kills: 7 }), who(5, { team: 0, kills: 1 })], l = winnersOf(game(all, all[2]!), 5); expect(l.map((w) => w.f.id)).toEqual([3, 2, 4]); expect(l.map((w) => w.honour)).toEqual(['first', 'second', 'third']); expect(l.map((w) => w.n)).toEqual([15, 12, 7]); });
  it('begin with whoever has won, even if somebody else has as many', () => { const all = [who(1, { team: 0, kills: 30, deaths: 2 }), who(2, { team: 0, kills: 30, deaths: 9 })]; expect(winnersOf(game(all, all[1]!), 5).map((w) => w.f.id)).toEqual([2, 1]); });
  it('have their captain in the middle when there is something to be handed over, and next to them whoever was the best', () => {
    const l = winnersOf(game([...theirs, ...ours], 1), 5, ours[2]); expect(l.map((w) => w.f.id).slice(0, 2)).toEqual([3, 2]); expect(l[0]).toMatchObject({ honour: 'captain', n: 8 }); expect(l[1]).toMatchObject({ honour: 'best', n: 17 }); expect(new Set(l.map((w) => w.f.id)).size).toBe(5); expect(new Set(l.map((w) => w.honour)).size).toBe(5);
    expect(winnersOf(game(ours, 1), 3, ours[3]).map((w) => w.f.id), 'also where there is little room').toEqual([4, 2, expect.any(Number)]); expect(winnersOf(game(ours, 1), 5, ours[1])[0], 'the best one is praised for that').toMatchObject({ f: ours[1], honour: 'best' }); expect(winnersOf(game([...theirs, ...ours], 2), 5, ours[2]).map((w) => w.f.team), 'nobody of those who have lost').toEqual([2, 2, 2, 2, 2]);
  });
  it('are nobody while nobody has won', () => { expect(winnersOf(game(ours, null), 5)).toEqual([]); });
  it('are the same on every page of a room', () => { const a = winnersOf(game(ours, 1), 5), b = winnersOf(game([...ours].reverse(), 1), 5); expect(b.map((w) => [w.f.id, w.honour])).toEqual(a.map((w) => [w.f.id, w.honour])); });
});
