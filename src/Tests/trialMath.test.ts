import { afterEach, describe, expect, it } from 'vitest';
import { newCareer, Trials, type Prize } from '../Game/career.ts';
import { drillOf, DRILLS, stepsOf, type Outcome } from '../Game/drill.ts';
import { SIGN_NAMES } from '../UI/signs.ts';
import { points, setLanguage } from '../UI/text.ts';
import { factsOf, plateOf, ruleOf, sheetOf, tilesOf, TRIAL_SIGNS, type Running } from '../UI/trialMath.ts';

afterEach(() => setLanguage('kk'));
const run = (o: Partial<Running> = {}): Running => ({ id: 'zhamby', state: 'run', left: 12.3, points: 0, shots: 0, hits: 0, round: 0, average: 0, ...o }), prize = (o: Partial<Prize> = {}): Prize => ({ id: 'zhamby', points: 300, before: 0, grade: 1, was: 0, xp: 50, ...o }), out = (o: Partial<Outcome> = {}): Outcome => ({ id: 'zhamby', points: 300, facts: [{ key: 'hits', n: 21 }, { key: 'accuracy', n: 84.4 }, { key: 'average', n: 612.4 }], ...o });

describe('the words about the exercises', () => {
  it('have every number in its place, in all languages', () => { for (const l of ['kk', 'ru', 'en'] as const) { setLanguage(l); for (const id of DRILLS) expect(ruleOf(id), `${l} ${id}`).not.toMatch(/[{}]|undefined|NaN/); } setLanguage('kk'); expect(ruleOf('zhamby')).toContain(` ${drillOf('zhamby').miss} ұпай`); expect(ruleOf('heads')).toContain(` ${drillOf('heads').body} ұпай`); expect(ruleOf('three')).toContain(`${drillOf('three').most} ұпайға`); });
  it('have a sign of their own each', () => { expect(new Set(Object.values(TRIAL_SIGNS)).size).toBe(DRILLS.length); for (const id of DRILLS) expect(SIGN_NAMES).toContain(TRIAL_SIGNS[id]); });
  it('say how many points there are as one would say it', () => { expect(points(5)).toBe('ұпай'); setLanguage('ru'); expect([0, 1, 2, 5, 11, 14, 21, 22, 111, 1240].map(points)).toEqual(['очков', 'очко', 'очка', 'очков', 'очков', 'очков', 'очко', 'очка', 'очков', 'очков']); setLanguage('en'); expect([0, 1, 2].map(points)).toEqual(['points', 'point', 'points']); });
});

describe('the plate while an exercise goes on', () => {
  it('has the seconds that are left, rounded up, and how many bullets have hit', () => { const p = plateOf(run({ left: 12.3, shots: 8, hits: 6, points: 118 }), false); expect(p).toMatchObject({ points: '118', left: '13', right: '75\u00a0%', hurry: false }); expect(p.share).toBeCloseTo(12.3 / 30); expect(plateOf(run(), false).right).toBe('–'); });
  it('warns in the last seconds', () => { expect(plateOf(run({ left: 4.9 }), false).hurry).toBe(true); expect(plateOf(run({ left: 0 }), false)).toMatchObject({ left: '0', share: 0 }); expect(plateOf(run({ id: 'blink', left: null, round: 9 }), false).hurry).toBe(false); });
  it('counts the signals where there is no clock, and tells how long the player needs for them', () => { expect(plateOf(run({ id: 'blink', left: null, round: 3, average: 287.6 }), false)).toMatchObject({ left: '4 / 10', right: '288 мс' }); expect(plateOf(run({ id: 'blink', left: null, round: 0 }), false)).toMatchObject({ left: '1 / 10', right: '–', share: 1 }); expect(plateOf(run({ id: 'blink', left: null, round: 10 }), false)).toMatchObject({ left: '10 / 10', share: 0 }); });
  it('counts the scarecrows where each has a magazine of its own', () => { expect(plateOf(run({ id: 'volley', round: 1, left: 30 }), false)).toMatchObject({ left: '30', right: '2 / 4' }); });
  it('lights the grades one after another, earlier for a finger', () => { const [a, b, c] = drillOf('zhamby').grades as [number, number, number]; expect([0, a - 1, a, b, c].map((n) => plateOf(run({ points: n }), false).grade)).toEqual([0, 0, 1, 2, 3]); expect(plateOf(run({ points: a / 2 }), true).grade).toBe(1); });
});

describe('the sheet when it is over', () => {
  it('names the facts and gives them their units', () => { expect(factsOf(out())).toEqual([['Тигені', '21'], ['Дәлдік', '84\u00a0%'], ['Орташа уақыт', '612 мс']]); expect(factsOf(out({ facts: [{ key: 'average', n: 0 }] }))[0]![1]).toBe('–'); setLanguage('en'); expect(factsOf(out())[2]![1]).toBe('612 ms'); });
  it('tells the first result from a new best, and from one that is not', () => {
    expect(sheetOf(prize(), out(), false)).toMatchObject({ fresh: true, record: 'Алғашқы нәтиже', grade: 1, points: '300' }); expect(sheetOf(prize({ before: 260 }), out(), false)).toMatchObject({ fresh: true, record: 'Жаңа рекорд: +40' }); expect(sheetOf(prize({ before: 300 }), out(), false)).toMatchObject({ fresh: false, record: 'Рекорд: 300' }); expect(sheetOf(prize({ points: 0, grade: 0, xp: 0 }), out({ points: 0 }), false)).toMatchObject({ fresh: false, record: '', xp: '' });
  });
  it('says how many points were missing for the next grade that the player does not have yet', () => {
    const s = (o: Partial<Prize>, finger = false): string => sheetOf(prize(o), out(), finger).next, [, silver, gold] = stepsOf('zhamby', false); expect(s({ points: 300, grade: 1 })).toBe(`Күміс: тағы ${silver! - 300} ұпай`); expect(s({ points: 300, grade: 1, was: 2 })).toBe(`Алтын: тағы ${gold! - 300} ұпай`); expect(s({ points: 900, grade: 3 })).toBe('Алтыны сізде'); expect(s({ points: 10, grade: 0, was: 0 }, true)).toBe(`Қола: тағы ${stepsOf('zhamby', true)[0]! - 10} ұпай`); setLanguage('ru'); expect(s({ points: 429, grade: 1 })).toBe('Серебро: ещё 21 очко');
  });
  it('shows what it has brought', () => { expect(sheetOf(prize({ xp: 50 }), out(), false).xp).toBe('+50 тәжірибе'); expect(sheetOf(prize({ id: 'volley' }), out({ rounds: [1, 0.5, 0.2, 0] }), false).shares).toEqual([1, 0.5, 0.2, 0]); expect(sheetOf(prize(), out(), false).shares).toEqual([]); });
});

describe('the exercises to choose from', () => {
  it('stand there with what the player has reached in each, by the hand with which they play', () => { const c = newCareer(), b = new Trials(c, () => '2027-01-02'); b.score({ id: 'lure', points: drillOf('lure').grades[1]! }, false); const t = tilesOf(c, false); expect(t.map((x) => x.id)).toEqual(DRILLS); expect(t.find((x) => x.id === 'lure')).toMatchObject({ name: 'Шырға', best: drillOf('lure').grades[1], grade: 2 }); expect(t.find((x) => x.id === 'zhamby')).toMatchObject({ best: 0, grade: 0 }); expect(tilesOf(c, true).find((x) => x.id === 'lure')!.best).toBe(0); });
});
