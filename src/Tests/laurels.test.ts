import { describe, expect, it } from 'vitest';
import { levelOf, newCareer, PLACING, RANKS, type Result } from '../Game/career.ts';
import { gainOf } from '../UI/careerMath.ts';
import { Teller } from '../UI/laurelMath.ts';
import { setLanguage } from '../UI/text.ts';

const STEP = 1 / 30;
const run = (t: Teller<string>, seconds: number, free = true): (string | null)[] => { const seen: (string | null)[] = []; for (let s = 0; s < seconds; s += STEP) if (t.frame(STEP, free)) seen.push(t.now); return seen; };

describe('news while one plays', () => {
  it('stand there one after another, each long enough to be read, with a moment between them', () => {
    const l = ['a', 'b'], t = new Teller(() => l.shift() ?? null); expect(run(t, 0.1)).toEqual(['a']); expect(run(t, 2.4), 'still there').toEqual([]); expect(run(t, 3)).toEqual([null, 'b']); expect(run(t, 6)).toEqual([null]); expect(t.now).toBeNull();
  });
  it('wait as long as something else is called out there', () => { const l = ['a'], t = new Teller(() => l.shift() ?? null); expect(run(t, 5, false)).toEqual([]); expect(l).toHaveLength(1); expect(run(t, 0.1)).toEqual(['a']); });
  it('give way at once, and come back if nobody can have read them', () => {
    const l = ['a', 'b'], t = new Teller(() => l.shift() ?? null); run(t, 0.4); expect(run(t, 4, false)).toEqual([null]); expect(run(t, 0.1), 'the same once more').toEqual(['a']); run(t, 2.5); expect(run(t, 1, false)).toEqual([null]); expect(run(t, 1), 'read by now').toEqual(['b']);
  });
  it('can be taken away all at once', () => { const l = ['a', 'b', 'c'], t = new Teller(() => l.shift() ?? null); run(t, 0.4); expect(t.rest()).toEqual(['a', 'b', 'c']); expect(t.now).toBeNull(); const u = new Teller(() => l.shift() ?? null); l.push('d'); run(u, 2.5); expect(u.rest(), 'what has been read is not told again').toEqual([]); });
});

describe('what a match has brought', () => {
  const r = (x: Partial<Result>): Result => ({ won: true, xp: 200, before: 0, rating: null, ...x });
  it('fills the bar from where it was', () => { setLanguage('en'); const c = newCareer(), g = gainOf(r({ xp: 90, before: 60 }), c); expect(g).toMatchObject({ level: 'Level 1', from: 60 / 300, to: 150 / 300, xp: '+90 XP', rank: null }); });
  it('begins at nothing with a new level', () => { const g = gainOf(r({ xp: 500, before: 200 }), newCareer()), l = levelOf(700); expect(l.level).toBeGreaterThan(1); expect(g).toMatchObject({ level: `Level ${l.level}`, from: 0, to: l.into / l.of }); });
  it('counts the matches up to the first rank', () => { const c = newCareer(); c.placed = 2; expect(gainOf(r({ rating: 40 }), c).rank).toEqual({ index: null, name: 'No rank yet', change: `2 / ${PLACING}`, up: true }); });
  it('tells how much the rank has gone up or down', () => { const c = newCareer(); c.placed = PLACING; c.rating = RANKS[3]!.from + 5; const name = gainOf(r({ rating: 24 }), c).rank!; expect(name).toMatchObject({ index: 3, change: '+24', up: true }); expect(gainOf(r({ rating: -17, won: false }), c).rank).toMatchObject({ index: 3, change: '−17', up: false }); });
});
