import { describe, expect, it } from 'vitest';
import { Bracket } from '../Client/bracket.ts';
import { BOMB } from '../Config/index.ts';
import { careerOf, FINISHES, Ledger, levelOf, newCareer } from '../Game/career.ts';
import { castFor, CUP_TOWNS, OWN, rivalOf, rulesFor, sideFor, STAGES, stageOf, stateOf, TIERS } from '../Game/cup.ts';
import { kitOf } from '../Game/kit.ts';
import { Match } from '../Game/match.ts';
import type { GameEvent } from '../Game/session.ts';
import { loadMap } from '../Maps/registry.ts';

/** What the browser of one player keeps. */
class Box { store = new Map<string, string>(); shut = false; getItem(k: string): string | null { if (this.shut) throw new Error('not allowed'); return this.store.get(k) ?? null; } setItem(k: string, v: string): void { if (this.shut) throw new Error('not allowed'); this.store.set(k, v); } removeItem(k: string): void { if (this.shut) throw new Error('not allowed'); this.store.delete(k); } }
const page = (b: Box): Bracket => new Bracket(() => b), REST = { buttons: 0, pressed: 0, yaw: 0, pitch: 0, select: null };
/** The next match of the cup, as the page begins it. */
const next = (b: Bracket, seed = 3): Match => { const c = b.cup!, m = new Match(loadMap('sarai'), kitOf('qasqyr', 'tulki'), rulesFor(c)!, seed, null, 'Мен', sideFor(c), castFor(c)); return m; };
/** It ends with these rounds for the player and for the others. */
const ends = (m: Match, ours: number, theirs: number): Match => { const s = m.siege!, { team } = m.me; s.wins = team === 1 ? [ours, theirs] : [theirs, ours]; m.finish(ours > theirs ? team : 3 - team); return m; };

describe('the cup that the player is in', () => {
  it('is there again on the next visit, and only one at a time', () => { const b = new Box(), a = page(b); expect(a.cup).toBeNull(); a.begin(1, 77); expect(a.cup).toMatchObject({ tier: 1, seed: 77, scores: [] }); expect(page(b).cup).toEqual(a.cup); a.begin(2, 5); expect(page(b).cup).toMatchObject({ tier: 2, seed: 5 }); a.drop(); expect([a.cup, page(b).cup]).toEqual([null, null]); });
  it('is not there where something broken is stored', () => { for (const junk of ['', '{', '7', 'null', '[]', '{"v":1}']) { const b = new Box(); b.store.set('qamal.cup', junk); expect(page(b).cup, junk).toBeNull(); } });
  it('lasts until the page is closed where nothing may be stored', () => { const b = new Box(); b.shut = true; const a = page(b); a.begin(0, 9); expect(a.cup).not.toBeNull(); expect(a.on(ends(next(a), 5, 1))).toBe(true); expect(stageOf(a.cup!)).toBe(1); a.drop(); expect(a.cup).toBeNull(); });
  it('takes down how a match of it has ended, on whichever side the player was then', () => {
    const b = new Box(), a = page(b); a.begin(1, 4); for (const [stage, [x, y]] of ([[5, 3], [5, 0], [8, 7]] as const).entries()) { const c = a.cup!, at = c.draw.indexOf(OWN) >> (stage + 1), m = next(a, stage + 2); if (stage === 1) for (const f of m.all) m.swap(f); a.on(ends(m, x, y)); expect(stageOf(c)).toBe(stage + 1); expect([...c.scores[stage]![at]!].sort()).toEqual([y, x].sort()); expect(stateOf(c)).toBe(stage < 2 ? 'open' : 'won'); expect(page(b).cup).toEqual(c); }
    a.begin(0, 8); a.on(ends(next(a), 1, 5)); expect(stateOf(a.cup!)).toBe('lost'); expect(stateOf(page(b).cup!)).toBe('lost');
  });
  it('is not changed by any other match, by one that is not over, or by the same one twice', () => {
    const b = new Box(), a = page(b); a.begin(1, 4); const m = next(a), was = structuredClone(a.cup); a.on(m); expect(a.cup, 'goes on').toEqual(was); a.on(ends(new Match(loadMap('sarai'), kitOf('qasqyr', 'tulki'), rulesFor(a.cup!)!, 3), 5, 0)); expect(a.cup, 'has nothing to do with it').toEqual(was);
    ends(m, 5, 2); a.on(m); const now = structuredClone(a.cup); a.on(m); expect(a.cup).toEqual(now); a.begin(2, 11); const fresh = structuredClone(a.cup); a.on(m); expect(a.cup, 'belongs to another cup').toEqual(fresh); a.drop(); a.on(m); expect(a.cup).toBeNull();
  });
});

describe('a match of a cup', () => {
  const cup = (tier = 1): Bracket => { const b = page(new Box()); b.begin(tier, 6); return b; }, run = (m: Match, sec: number): GameEvent[] => { const log: GameEvent[] = []; m.emit = (e) => log.push(e); for (let i = 0; i < sec * 64; i++) m.tick(REST); return log; };
  it('has the two teams in it, with the side that the rival has left', () => { const b = cup(), m = next(b), r = rivalOf(b.cup!)!; expect(m.clash).toMatchObject({ rival: r.id, tier: 1, stage: 0 }); expect(m.people.filter((f) => f.team !== m.me.team).map((f) => f.name).sort()).toEqual([...r.players].sort()); expect(m.me.team).toBe(3 - r.begins); expect(m.warm).toBe(true); expect(CUP_TOWNS).toContain('sarai'); });
  it('is not followed by another one: the tree of the cup takes over', () => {
    const m = ends(next(cup()), 5, 2); m.asleep = true; expect(m.closed).toBe(false); let log = run(m, BOMB.result - 1); expect(m.closed).toBe(false); log = [...log, ...run(m, 2)]; expect(m.closed).toBe(true); expect(m.phase).toBe('end'); expect(log.filter((e) => e.type === 'restart')).toHaveLength(0); run(m, 1); expect([m.closed, m.phase, m.left]).toEqual([true, 'end', 0]);
    const other = new Match(loadMap('sarai'), kitOf('qasqyr', 'tulki'), { mode: 'bomb', bots: 9, level: 1, goal: 5 }, 3); other.asleep = true; ends(other, 5, 2); const l = run(other, BOMB.result + 1); expect(other.closed).toBe(false); expect(other.phase).toBe('play'); expect(l.filter((e) => e.type === 'restart')).toHaveLength(1);
  });
  it('can be left sooner', () => { const m = ends(next(cup()), 5, 2); m.asleep = true; run(m, 3); m.me.ready = true; run(m, 1.2); expect(m.closed).toBe(true); });
});

describe('a cup that has been won', () => {
  const final = (tier: number, won: boolean, c = newCareer()): { c: ReturnType<typeof newCareer>; l: Ledger } => { const b = page(new Box()); b.begin(tier, 6); for (let i = 1; i < STAGES; i++) b.on(ends(next(b), 5, 1)); const m = next(b), l = new Ledger(c, m, () => '2027-01-02'); m.siege!.stage = 'hunt'; ends(m, won ? 7 : 2, won ? 3 : 7); l.on({ type: 'round', phase: 'end' }); return { c, l }; };
  it('is counted in the career and brings experience of its own, the harder one more', () => {
    const xp = TIERS.map((t, i) => { const { c, l } = final(i, true); expect(c.cups).toEqual(TIERS.map((_, k) => Number(k === i))); expect(l.news).toContainEqual({ kind: 'cup', tier: i }); expect(l.result).toMatchObject({ won: true, xp: c.xp }); expect(c.xp).toBeGreaterThan(t.xp); return c.xp; }); expect(xp).toEqual([...xp].sort((a, b) => a - b)); expect(levelOf(xp[2]!).level).toBeGreaterThan(2);
  });
  it('is not given for a lost final, nor for a match before it', () => { const { c, l } = final(2, false); expect(c.cups).toEqual([0, 0, 0]); expect(l.news.some((n) => n.kind === 'cup')).toBe(false); const b = page(new Box()); b.begin(2, 6); const k = newCareer(), m = next(b), q = new Ledger(k, m, () => '2027-01-02'); ends(m, 5, 0); q.on({ type: 'round', phase: 'end' }); expect(k.cups).toEqual([0, 0, 0]); expect(k.xp).toBeLessThan(TIERS[2]!.xp); });
  it('opens its ornament, and the one of a lesser cup with it, once', () => { const of = (tier: number): string => FINISHES.find((f) => f.need.cup === tier)!.id, told = (l: Ledger): string[] => l.news.flatMap((n) => (n.kind === 'finish' && [1, 2].some((t) => of(t) === n.id) ? [n.id] : [])); expect(told(final(0, true).l)).toEqual([]); const silver = final(1, true); expect(told(silver.l)).toEqual([of(1)]); expect(told(final(1, true, silver.c).l)).toEqual([]); expect(told(final(2, true, silver.c).l)).toEqual([of(2)]); expect(told(final(2, true).l)).toEqual([of(1), of(2)]); expect(told(final(2, false).l)).toEqual([]); });
  it('stays in the career that is stored, and older careers begin with none', () => { const { c } = final(1, true); expect(careerOf(JSON.parse(JSON.stringify(c))).cups).toEqual([0, 1, 0]); const old = { ...newCareer() } as Partial<ReturnType<typeof newCareer>>; delete old.cups; expect(careerOf(old).cups).toEqual([0, 0, 0]); for (const junk of ['x', [1], [-1, 2, 'a'], { 0: 4 }]) expect(careerOf({ ...newCareer(), cups: junk }).cups.every((n) => Number.isInteger(n) && n >= 0)).toBe(true); });
});
