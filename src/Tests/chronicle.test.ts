import { describe, expect, it } from 'vitest';
import { Chronicle } from '../Client/chronicle.ts';
import { FINISHES, levelOf, newCareer, PLACING, type Career } from '../Game/career.ts';
import { kitOf } from '../Game/kit.ts';
import { Match, type Rules } from '../Game/match.ts';
import { Practice } from '../Game/practice.ts';
import type { GameEvent } from '../Game/session.ts';
import { loadMap } from '../Maps/registry.ts';
import { v3 } from '../Physics/vec.ts';
import { weapon } from '../Weapons/defs.ts';

/** What the browser of one player keeps; several pages may look into it. */
class Box { store = new Map<string, string>(); shut = false; getItem(k: string): string | null { if (this.shut) throw new Error('not allowed'); return this.store.get(k) ?? null; } setItem(k: string, v: string): void { if (this.shut) throw new Error('not allowed'); this.store.set(k, v); } get career(): Career | null { const t = this.store.get('qamal.career'); return t ? (JSON.parse(t) as Career) : null; } }
const clock = { now: new Date(2027, 0, 1, 20, 0) }, page = (b: Box): Chronicle => new Chronicle(() => b, () => clock.now);
const match = (rules: Partial<Rules> = {}): Match => new Match(loadMap('sarai'), kitOf('qasqyr', 'tulki'), { mode: 'free', bots: 3, level: 2, goal: 20, ...rules }, 3);
const fall = (c: Chronicle, m: Match, n = 1): void => { for (let i = 0; i < n; i++) c.on({ type: 'kill', who: m.people.find((f) => !m.me.team || f.team !== m.me.team)!, by: m.me, w: weapon('qasqyr'), head: false, dir: v3(), aid: null, how: 0 }); };
const end = (c: Chronicle, m: Match, won = true): void => { m.phase = 'end'; m.winner = m.me.team ? (won ? m.me.team : 3 - m.me.team) : won ? m.me : m.people[0]!; c.on({ type: 'round', phase: 'end' }); };
const OVER: GameEvent = { type: 'siege', stage: 'over', ours: true };
/** A match with the bomb in which the others are far ahead. */
const behind = (): Match => { const m = match({ mode: 'bomb', bots: 9, goal: 6 }); m.siege!.wins[2 - m.me.team] = 4; return m; };

describe('the career of whoever plays here', () => {
  it('is stored when a match is over, and is there again on the next visit', () => { const b = new Box(), c = page(b), m = match(); c.begin(m); fall(c, m, 3); end(c, m); expect(c.result).toMatchObject({ won: true }); const again = page(b); expect(again.career).toEqual(c.career); expect(again.career.tally).toMatchObject({ kills: 3, matches: 1 }); });
  it('is stored after every round with the bomb, so that nothing is lost when the page is closed', () => { const b = new Box(), c = page(b), m = match({ mode: 'bomb', bots: 9 }); c.begin(m); fall(c, m, 2); expect(b.career?.tally.kills ?? 0).toBe(0); c.on(OVER); expect(b.career!.tally).toMatchObject({ kills: 2, rounds: 1 }); fall(c, m); c.save(); expect(b.career!.tally.kills).toBe(3); });
  it('does not count what is done in the practice', () => { const c = page(new Box()), s = new Practice(loadMap('sarai'), ['qasqyr']); c.begin(s); c.on({ type: 'shot', w: weapon('qasqyr'), flights: [], tracer: false }); expect(c.career.tally.shots).toBe(0); expect(c.result).toBeNull(); expect(c.risk).toBe(false); expect(c.next()).toBeNull(); });
  it('begins with nothing where something broken is stored', () => { for (const junk of ['', '{', '7', 'null', '[]']) { const b = new Box(); b.store.set('qamal.career', junk); const c = page(b); expect(c.career).toEqual({ ...newCareer(), day: '2027-01-01', tasks: c.career.tasks }); expect(c.career.tasks).toHaveLength(3); } });
  it('lasts at least until the page is closed where nothing may be stored', () => { const b = new Box(); b.shut = true; const c = page(b), m = match(); c.begin(m); fall(c, m, 4); end(c, m); c.begin(match()); expect(c.career.tally.kills).toBe(4); c.look(); expect(c.career.tally.kills).toBe(4); });
  it('takes up what another page has added meanwhile, but not in the middle of a match', () => {
    const b = new Box(), one = page(b), two = page(b), m = match(), n = match(); one.begin(m); fall(one, m, 5); end(one, m); two.begin(n); expect(two.career.tally.kills).toBe(5); fall(two, n); one.look(); two.look(); expect(two.career.tally.kills, 'the own match goes on').toBe(6); end(two, n); one.look(); expect(one.career.tally.kills).toBe(6);
  });
  it('gives new tasks on a new day, also when somebody only looks', () => { const c = page(new Box()), was = c.career.tasks.map((t) => t.id); clock.now = new Date(2027, 0, 2, 9, 0); c.look(); expect(c.career.day).toBe('2027-01-02'); expect(c.career.tasks.map((t) => t.id)).not.toEqual(was); clock.now = new Date(2027, 0, 1, 20, 0); });

  it('takes a match for lost when the player goes away from it while the others are ahead', () => {
    const b = new Box(), c = page(b); c.career.placed = PLACING; c.career.rating = 1000; c.save(true); const m = behind(); c.begin(m); expect(c.risk).toBe(true); c.leave(); expect(c.career.rating).toBeLessThan(1000); expect(b.career!.rating).toBe(c.career.rating); expect(c.risk).toBe(false); const now = c.career.rating; c.leave(); c.begin(new Practice(loadMap('sarai'), ['qasqyr'])); expect(c.career.rating, 'only once').toBe(now);
  });
  it('does not blame the player when the room goes to another town, or the picture stops and everything is loaded anew', () => { const b = new Box(), c = page(b); c.career.placed = PLACING; c.career.rating = 1000; c.save(true); const m = behind(); c.begin(m); fall(c, m); c.begin(new Practice(loadMap('sarai'), ['qasqyr'])); expect(c.career.rating).toBe(1000); expect(b.career!.tally.kills, 'but what was done counts').toBe(1); expect(c.risk).toBe(false); });
  it('does the same when it is begun anew instead', () => { const c = page(new Box()); c.career.placed = PLACING; c.career.rating = 1000; c.save(true); const m = behind(); c.begin(m); c.leave(); c.on({ type: 'restart', anew: true }); const now = c.career.rating; expect(now).toBeLessThan(1000); m.siege!.wins = [0, 0]; fall(c, m); expect(c.career.tally.kills, 'the new one counts').toBe(1); c.leave(); expect(c.career.rating).toBe(now); });

  it('tells what is new one after another, and knows whether somebody has looked at it', () => {
    const b = new Box(), c = page(b); c.career.xp = levelOf(0).of - 1; c.save(true); expect(c.career.fresh).toBe(false); const m = match(); c.begin(m); fall(c, m); const told = []; for (let n = c.next(); n; n = c.next()) told.push(n); expect(told.map((n) => n.kind)).toEqual(['level', 'finish']); expect(c.next()).toBeNull(); expect(c.career.fresh).toBe(true); c.save(); expect(page(b).career.fresh).toBe(true); c.look(); expect(c.career.fresh).toBe(false); expect(page(b).career.fresh).toBe(false);
  });
  it('dresses weapons with what is open only', () => {
    const b = new Box(), c = page(b); expect(c.wears).toEqual({}); c.wear('qasqyr', FINISHES[0]!.id); expect(c.wears, 'not earned yet').toEqual({}); c.career.xp = 1e7; c.save(true); c.wear('qasqyr', FINISHES[0]!.id); c.wear('tulki', FINISHES[1]!.id); expect(c.wears).toEqual({ qasqyr: FINISHES[0]!.id, tulki: FINISHES[1]!.id }); expect(page(b).wears).toEqual(c.wears); c.wear('tulki', null); expect(c.wears).toEqual({ qasqyr: FINISHES[0]!.id }); c.wear('he', FINISHES[0]!.id); expect(Object.keys(c.wears)).toEqual(['qasqyr']);
  });
  it('can put one on all weapons that may wear it', () => { const c = page(new Box()); c.career.xp = 1e7; const gun = FINISHES.find((f) => f.need.gun)!; c.wearAll(FINISHES[2]!.id); expect(new Set(Object.values(c.wears))).toEqual(new Set([FINISHES[2]!.id])); expect(Object.keys(c.wears).length).toBeGreaterThan(20); c.career.guns.qasqyr = gun.need.gun!; c.save(true); c.wearAll(gun.id); expect(Object.entries(c.wears).filter(([, f]) => f === gun.id).map(([w]) => w), 'the others keep theirs').toEqual(['qasqyr']); c.wearAll(null); expect(c.wears).toEqual({}); });
});
