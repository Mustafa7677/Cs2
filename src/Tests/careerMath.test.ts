import { describe, expect, it } from 'vitest';
import { careerOf, FINISHES, levelOf, MEDALS, newCareer, PLACING, RANKS, TASKS, today, type Career, type News } from '../Game/career.ts';
import { cupsWon, ladderOf, lineOf, needOf, statsOf, taskLines, toldOf } from '../UI/careerMath.ts';
import { setLanguage } from '../UI/text.ts';
import { weapon } from '../Weapons/defs.ts';

const some = (o: Partial<Career> = {}): Career => { const c = { ...newCareer(), ...o }; today(c, '2027-01-01'); return c; };
describe('the words about a career', () => {
  it('tell how many matches are missing until there is a rank', () => { setLanguage('kk'); const l = ladderOf(some({ placed: 1 })); expect(l.index).toBeNull(); expect(l.note).toContain(String(PLACING - 1)); expect(l.share).toBeCloseTo(1 / PLACING); });
  it('tell the rank and the next one', () => { setLanguage('en'); const l = ladderOf(some({ placed: 9, rating: 800 })); expect(l).toMatchObject({ index: 3, name: RANKS[3]!.name.en }); expect(l.note).toContain(RANKS[4]!.name.en); expect(l.share).toBeCloseTo(0.5); });
  it('know the end of the ladder', () => { setLanguage('ru'); const l = ladderOf(some({ placed: 9, rating: 9999 })); expect(l.index).toBe(RANKS.length - 1); expect(l.share).toBe(1); expect(l.note).toBe('Высшее звание'); });
  it('write the tasks of the day with their numbers', () => { setLanguage('en'); const c = some(), at = c.tasks.findIndex((x) => x.of > 3), one = c.tasks[at]!; one.have = 3; const l = taskLines(c); expect(l).toHaveLength(3); for (const [i, x] of l.entries()) { expect(x.text).not.toContain('{0}'); expect(x.text).toContain(String(c.tasks[i]!.of)); } expect(l[at]!.have).toBe(`3/${one.of}`); expect(l[at]!.done).toBe(false); one.have = one.of; expect(taskLines(c)[at]).toMatchObject({ done: true, share: 1 }); });
  it('have a line for every task and medal', () => { for (const lang of ['kk', 'ru', 'en'] as const) { setLanguage(lang); for (const x of [...TASKS, ...MEDALS]) { const s = lineOf(x.line, 7); expect(s).toContain('7'); expect(s).not.toContain('{'); } } });
  it('sum up what somebody has done', () => {
    setLanguage('en'); const c = careerOf({ v: 1, streak: 9, most: 21, guns: { qasqyr: 60, tulki: 40, he: 3 }, tally: { kills: 103, deaths: 50, heads: 25, shots: 400, hits: 100, matches: 10, wins: 6, seconds: 7500 } }), l = new Map(statsOf(c).map(([k, v]) => [k, v]));
    expect(l.get('fallsFor')).toBe('2.06'); expect(l.get('accuracy')).toBe('25%'); expect(l.get('heads')).toBe('24%'); expect(l.get('matchesWon')).toBe('6 / 10'); expect(l.get('timePlayed')).toBe('2 h 5 min'); expect(l.get('favourite')).toBe(weapon('qasqyr').name); expect(l.get('longest')).toBe('9'); expect(l.get('mostFalls')).toBe('21');
  });
  it('say nothing that is not known yet', () => { setLanguage('en'); const l = new Map(statsOf(newCareer()).map(([k, v]) => [k, v])); expect(l.get('accuracy')).toBe('–'); expect(l.get('fallsFor')).toBe('–'); expect(l.get('favourite')).toBe('–'); expect(l.get('timePlayed')).toBe('0 min'); });
  it('say how many cups of each metal have been won', () => { const c = newCareer(); c.cups = [2, 0, 1]; for (const lang of ['kk', 'ru', 'en'] as const) { setLanguage(lang); const l = cupsWon(c); expect(l.map((x) => [x.tier, x.n])).toEqual([[0, 2], [1, 0], [2, 1]]); expect(new Set(l.map((x) => x.line)).size).toBe(3); for (const x of l) { expect(x.line).toContain(String(x.n)); expect(x.line.length).toBeGreaterThan(8); } } setLanguage('kk'); expect(cupsWon(c)[0]!.line).toBe('Қола кубок: 2'); });
  it('say which cup has to be won for a finish', () => { const words = new Set<string>(); for (const lang of ['kk', 'ru', 'en'] as const) { setLanguage(lang); for (const tier of [1, 2]) words.add(needOf({ cup: tier })); } setLanguage('kk'); expect(words.size).toBe(6); expect(needOf({ cup: 1 })).toContain('Күміс кубок'); expect(needOf({ cup: 2 })).toContain('Алтын кубок'); });
  it('say what opens each finish', () => { for (const lang of ['kk', 'ru', 'en'] as const) { setLanguage(lang); for (const f of FINISHES) { const s = needOf(f.need); expect(s).not.toContain('{'); expect(s.length).toBeGreaterThan(8); const n = f.need.level ?? f.need.tasks ?? f.need.gun; if (n) expect(s).toContain(String(n)); } } });
  it('announce everything that can be new', () => {
    setLanguage('kk'); const all: News[] = [{ kind: 'level', n: 5 }, { kind: 'task', id: TASKS[0]!.id }, { kind: 'day' }, { kind: 'medal', id: MEDALS[0]!.id, grade: 2 }, { kind: 'finish', id: FINISHES[0]!.id, gun: null }, { kind: 'finish', id: FINISHES.find((f) => f.need.gun)!.id, gun: 'qasqyr' }, { kind: 'rank', index: 3, up: true }, { kind: 'rank', index: 2, up: false }];
    const told = all.map(toldOf); for (const x of told) { expect(x.head.length).toBeGreaterThan(3); expect(`${x.head}${x.line}`).not.toMatch(/\{|undefined/); } expect(told[0]!.line).toContain('5'); expect(told[5]!.line).toContain(weapon('qasqyr').name); expect(told[6]!.head).not.toBe(told[7]!.head); expect(levelOf(0).level).toBe(1);
  });
});
