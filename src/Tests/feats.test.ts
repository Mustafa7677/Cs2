import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../Game/session.ts';
import { cuesOf, RISE } from '../Audio/cues.ts';
import { Row, type Ground } from '../Game/row.ts';
import { featMark, featWord } from '../UI/featMath.ts';
import { LANGUAGES, type Language } from '../Client/settings.ts';
import { say, setLanguage } from '../UI/text.ts';

const me = { id: 1, team: 1 }, foes = [2, 3, 4, 5, 6].map((id) => ({ id, team: 2 })), mate = { id: 7, team: 1 };
const bomb = { me, all: [me, mate, ...foes], siege: {}, warm: false } as unknown as Ground, teams = { me, all: [me, mate, ...foes], siege: null, warm: false } as unknown as Ground, alone = { me: { id: 1, team: 0 }, all: [], siege: null, warm: false } as unknown as Ground;
const fell = (who: object, by: object = me, head = false): GameEvent => ({ type: 'kill', who, by, w: null, head, dir: null, aid: null, how: 0 }) as unknown as GameEvent, stage = (s: string): GameEvent => ({ type: 'siege', stage: s, ours: null }) as GameEvent;

describe('how many have fallen in a row', () => {
  it('counts all of a round with the bomb, and says when it was the whole side', () => {
    const r = new Row(); r.on(stage('ready'), bomb, 0); const l = foes.map((f, i) => r.on(fell(f, me, i === 2), bomb, 20 * i)); expect(l.map((x) => x!.n)).toEqual([1, 2, 3, 4, 5]); expect(l.map((x) => x!.head)).toEqual([false, false, true, false, false]); expect(l.map((x) => x!.all)).toEqual([false, false, false, false, true]);
    r.on({ type: 'died', w: null }, bomb, 101); expect(r.n, 'a fire may still bring somebody down').toBe(5); r.on(stage('over'), bomb, 102); expect(r.n).toBe(5); r.on(stage('ready'), bomb, 110); expect(r.n).toBe(0);
  });
  it('counts neither what others do nor somebody of the own side', () => { const r = new Row(); expect(r.on(fell(foes[0]!, mate), bomb, 0)).toBeNull(); expect(r.on(fell(mate), bomb, 0)).toBeNull(); expect(r.on(fell(me), bomb, 0)).toBeNull(); expect(r.on({ type: 'spawn' }, bomb, 0)).toBeNull(); expect(r.n).toBe(0); });
  it('counts elsewhere only whoever falls soon after the last one, in one life', () => {
    const r = new Row(), n = (t: number): number => r.on(fell(foes[0]!), teams, t)!.n; expect([n(0), n(3), n(6)]).toEqual([1, 2, 3]); expect(n(20)).toBe(1); expect(n(21)).toBe(2); r.on({ type: 'died', w: null }, teams, 22); expect(n(23)).toBe(1); expect(r.on(fell(foes[1]!), teams, 23.1)!.all).toBe(false); expect(r.on(fell({ id: 9, team: 0 }, alone.me), alone, 40)!.n, 'everybody against everybody').toBe(1); r.on({ type: 'restart', anew: true }, teams, 41); expect(r.n).toBe(0);
  });
  it('is counted before the first round like anywhere else', () => { const r = new Row(), warm = { ...bomb, warm: true } as Ground; expect(r.on(fell(foes[0]!), warm, 0)!.n).toBe(1); expect(r.on(fell(foes[1]!), warm, 30)).toEqual({ n: 1, head: false, all: false }); });
});

describe('what is shown for it', () => {
  it('is an ornament that grows with every one of them', () => {
    const marks = [1, 2, 3, 4, 5, 9].map((n) => featMark(n, false)), parts = marks.map((m) => m.split('data-part').length - 1); for (let i = 1; i < 5; i++) expect(parts[i]!).toBeGreaterThan(parts[i - 1]!); expect(marks[5]).toBe(marks[4]); for (const m of marks) expect(m).not.toMatch(/NaN|undefined/);
    expect(featMark(1, true), 'a head is another sign').not.toBe(featMark(1, false)); const fresh = (n: number): number => featMark(n, false).split('class="fresh"').length - 1; for (const n of [1, 2, 3, 4, 5]) expect(fresh(n), `what is new at ${n}`).toBeGreaterThan(0);
  });
  it('has a word from the second one on, in every language', () => { for (const k of Object.keys(LANGUAGES) as Language[]) { setLanguage(k); const l = [1, 2, 3, 4, 5, 6, 12].map((n) => featWord({ n, head: false, all: false })); expect(l[0]).toBe(''); expect(new Set(l).size, k).toBe(7); expect(l[6], k).toContain('12'); expect(featWord({ n: 5, head: false, all: true })).not.toBe(l[4]); } setLanguage('kk'); expect(say('feat2')).toBe('Екеу!'); });
  it('sounds higher every time', () => { const rate = (nth: number, killed = true): number => cuesOf({ type: 'hit', id: 2, group: 'head', damage: 99, killed, p: { x: 0, y: 0, z: 0 } }, { x: 0, y: 0, z: 0 }, nth)[0]!.rate ?? 1; expect(RISE[0]).toBe(1); for (let i = 1; i < RISE.length; i++) expect(rate(i + 1)).toBeGreaterThan(rate(i)); expect(rate(12)).toBe(RISE.at(-1)); expect(rate(12)).toBeLessThan(2); expect(rate(0)).toBe(1); expect(rate(4, false), 'only a fall').toBe(1); });
});
