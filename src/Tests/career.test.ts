import { describe, expect, it } from 'vitest';
import { BOTS, careerOf, dayOf, FINISHES, finishesOf, GRADES, Ledger, levelOf, MEDALS, medalsOf, newCareer, PLACING, RANKS, rankOf, swing, TASKS, tasksOf, today, wearOf, type Career, type News } from '../Game/career.ts';
import { BOMB } from '../Config/index.ts';
import type { Fighter } from '../Game/fighter.ts';
import { kitOf } from '../Game/kit.ts';
import { Match, type Rules } from '../Game/match.ts';
import { HOW, type GameEvent } from '../Game/session.ts';
import { loadMap } from '../Maps/registry.ts';
import { v3 } from '../Physics/vec.ts';
import { weapon, WEAPONS } from '../Weapons/defs.ts';
import { Room } from './hall.ts';
import { Pilot } from './pilot.ts';

const DAY = '2027-01-01';
const start = (rules: Partial<Rules> = {}, c: Career = newCareer()): { m: Match; c: Career; l: Ledger; fall: (o?: Partial<Extract<GameEvent, { type: 'kill' }>>) => void } => {
  const m = new Match(loadMap('sarai'), kitOf('qasqyr', 'tulki'), { mode: 'free', bots: 3, level: 2, goal: 20, ...rules }, 3), l = new Ledger(c, m, () => DAY);
  return { m, c, l, fall: (o = {}) => l.on({ type: 'kill', who: m.people.find((f) => !m.me.team || f.team !== m.me.team)!, by: m.me, w: weapon('qasqyr'), head: false, dir: v3(), aid: null, how: 0, ...o }) };
};
/** A round with the bomb: how it ends for the player. */
const round = (x: { m: Match; l: Ledger }, ours: boolean): void => { const s = x.m.siege!; s.stage = 'over'; s.winner = ours ? x.m.me.team : 3 - x.m.me.team; x.l.on({ type: 'siege', stage: 'over', ours }); s.stage = 'hunt'; x.l.on({ type: 'siege', stage: 'hunt', ours: null }); };
const finish = (x: { m: Match; l: Ledger }, won: boolean): void => { const { m } = x; m.phase = 'end'; m.winner = m.me.team ? (won ? m.me.team : 3 - m.me.team) : won ? m.me : m.people[0]!; x.l.on({ type: 'round', phase: 'end' }); };

describe('experience and level', () => {
  it('begin with nothing, on the first level', () => { expect(levelOf(0)).toMatchObject({ level: 1, into: 0 }); expect(newCareer().xp).toBe(0); });
  it('ask for more from level to level, but never for very much more', () => {
    let xp = 0, was = 0; for (let n = 1; n < 40; n++) { const l = levelOf(xp); expect(l).toMatchObject({ level: n, into: 0 }); expect(l.of).toBeGreaterThanOrEqual(was); expect(l.of).toBeLessThan(was * 1.5 || Infinity); was = l.of; expect(levelOf(xp + l.of - 1).level).toBe(n); xp += l.of; }
  });
  it('are given for bringing down enemies, more for the head, and more against stronger bots', () => {
    const gain = (rules: Partial<Rules>, head: boolean): number => { const x = start(rules); x.fall({ head }); return x.c.xp; };
    expect(gain({}, false)).toBeGreaterThan(0); expect(gain({}, true)).toBeGreaterThan(gain({}, false)); expect(gain({ level: 3 }, false)).toBeGreaterThan(gain({ level: 0 }, false)); expect(gain({ mode: 'bomb', bots: 9 }, false)).toBeGreaterThan(gain({}, false));
  });
  it('are given for people as for bots of middling strength', () => { const a = start({ level: 0 }), b = start({ level: 2 }); a.m.bot = () => false; a.fall(); b.fall(); expect(a.c.xp).toBe(b.c.xp); });
  it('are not given for a mate, for oneself, or for what others do', () => {
    const x = start({ mode: 'teams', bots: 5 }), mate = x.m.people.find((f) => f.team === x.m.me.team)!, foe = x.m.people.find((f) => f.team !== x.m.me.team)!;
    x.fall({ who: mate }); x.fall({ who: x.m.me, by: x.m.me }); x.fall({ by: mate }); x.fall({ who: x.m.me, by: foe }); expect(x.c.xp).toBe(0); expect(x.c.tally.kills).toBe(0); expect(x.c.tally.deaths).toBe(2);
  });
  it('are not given while everybody warms up', () => { const x = start({ mode: 'bomb', bots: 9, warm: true }); expect(x.m.warm).toBe(true); x.fall(); x.fall({ who: x.m.me, by: null }); expect(x.c.xp).toBe(0); expect(x.c.tally).toEqual(newCareer().tally); });
  it('tell about a new level once', () => { const c = newCareer(); c.xp = levelOf(0).of - 1; const x = start({}, c); x.fall(); x.fall(); expect(x.l.news.filter((n) => n.kind === 'level')).toEqual([{ kind: 'level', n: 2 }]); });
});

describe('what has been done', () => {
  it('is counted by weapon, by kind of weapon and by the way', () => {
    const x = start(); x.fall({ head: true }); x.fall({ w: weapon('tulki') }); x.fall({ w: weapon('he') }); x.fall({ w: weapon('qanjar') }); x.fall({ w: weapon('jebe'), how: HOW.WALL | HOW.BARE });
    expect(x.c.tally).toMatchObject({ kills: 5, heads: 1, rifle: 1, pistol: 1, blast: 1, blade: 1, sniper: 1, walls: 1 }); expect(x.c.guns).toMatchObject({ qasqyr: 1, tulki: 1, he: 1, qanjar: 1, jebe: 1 }); expect(x.c.streak).toBe(5); expect(x.c.most).toBe(5);
  });
  it('remembers the longest row without a fall of the own', () => { const x = start(); x.fall(); x.fall(); x.fall({ who: x.m.me, by: x.m.people[0]! }); x.fall(); expect(x.c.streak).toBe(2); expect(x.c.most).toBe(3); });
  it('counts help, and how many shots have hit', () => {
    const x = start(), shot: GameEvent = { type: 'shot', w: weapon('qasqyr'), flights: [], tracer: false }, hit: GameEvent = { type: 'hit', id: 1, group: 'chest', damage: 20, killed: false, p: v3() };
    x.fall({ by: x.m.people[1]!, aid: x.m.me }); for (const e of [shot, hit, hit, shot, shot, hit, { ...hit, mate: true }]) x.l.on(e); expect(x.c.tally).toMatchObject({ assists: 1, shots: 3, hits: 2 });
  });
  it('counts rounds with the bomb, and who was best in them', () => {
    const x = start({ mode: 'bomb', bots: 9 }); x.m.siege!.best = { who: x.m.me.id, feat: 'falls', n: 3 }; round(x, true); x.m.siege!.best = { who: x.m.people[0]!.id, feat: 'falls', n: 2 }; round(x, false);
    x.l.on({ type: 'bomb', what: 'planted', who: x.m.me, p: v3(), site: 'A' }); x.l.on({ type: 'bomb', what: 'defused', who: x.m.me, p: v3(), site: 'A' }); x.l.on({ type: 'bomb', what: 'planted', who: x.m.people[0]!, p: v3(), site: 'A' });
    expect(x.c.tally).toMatchObject({ rounds: 2, roundsWon: 1, stars: 1, plants: 1, defusals: 1 });
  });
  it('sees when one alone has brought down all five, and when the last one has won a round', () => {
    const x = start({ mode: 'bomb', bots: 9 }); for (let i = 0; i < 5; i++) x.fall(); round(x, true); expect(x.c.tally.aces).toBe(1); for (let i = 0; i < 4; i++) x.fall(); round(x, true); x.fall(); round(x, true); expect(x.c.tally.aces).toBe(1); expect(x.c.tally.clutches).toBe(0);
    for (const f of x.m.people) f.dead = f.team === x.m.me.team ? Infinity : 0; x.l.on({ type: 'last', who: 'me' }); round(x, true); expect(x.c.tally.clutches).toBe(1); x.l.on({ type: 'last', who: 'me' }); round(x, false); round(x, true); expect(x.c.tally.clutches).toBe(1);
  });
  it('counts a match when it is over, where it was won, and a race that was won', () => {
    const a = start(); finish(a, true); expect(a.c.tally).toMatchObject({ matches: 1, wins: 1, races: 0 }); expect(a.c.towns).toEqual({ sarai: 1 }); const b = start({ mode: 'race', goal: 5 }, a.c); finish(b, true); expect(a.c.tally).toMatchObject({ matches: 2, wins: 2, races: 1 }); const d = start({}, a.c); finish(d, false); expect(a.c.tally).toMatchObject({ matches: 3, wins: 2 });
  });
  it('begins the count of a match anew when the next one begins', () => { const x = start(); x.m.time = 300; x.fall(); x.fall(); finish(x, true); expect(x.c.tally.seconds).toBe(300); x.m.phase = 'play'; x.l.on({ type: 'restart', anew: true }); x.fall(); expect(x.c.most).toBe(2); expect(x.l.result).toBeNull(); x.m.time = 400; finish(x, false); expect(x.c.tally.seconds).toBe(400); });
});

describe('a match with the bomb that is really played', () => {
  /** Lets the player bring down everybody on the other side. */
  const sweep = (p: Pilot): void => { const { me } = p.m; for (const f of p.side(3 - me.team)) p.m.hurt(f, 500, me, 'head', weapon('qasqyr'), v3(1, 0, 0)); };
  it('is counted from its first round to its last', () => {
    const p = new Pilot({ bots: 9, goal: 3 }), c = newCareer(), l = new Ledger(c, p.m, () => DAY), { emit } = p.m, told: News[] = []; p.m.emit = (e) => { emit(e); l.on(e); told.push(...l.news.splice(0)); }; for (let i = 0; i < 8 && p.m.phase === 'play'; i++) { p.go(); sweep(p); if (p.m.phase === 'play') p.wait(BOMB.shown + 0.2); }
    expect(p.m.phase).toBe('end'); expect(c.tally).toMatchObject({ matches: 1, wins: 1, rounds: 3, roundsWon: 3, kills: 15, heads: 15, aces: 3 }); expect(c.most).toBe(15); expect(c.streak).toBe(15); expect(l.result).toMatchObject({ won: true, before: 0, xp: c.xp }); expect(c.placed).toBe(1); expect(told.filter((n) => n.kind === 'medal' && n.id === 'ace')).toHaveLength(1);
    p.wait(BOMB.result + 1); expect(p.m.phase).toBe('play'); expect(l.result, 'the next one has begun').toBeNull(); p.go(); sweep(p); expect(c.most, 'five in the new one are not more than fifteen').toBe(15); expect(c.tally.kills).toBe(20); expect(c.tally.matches).toBe(1);
  });
  it('is counted on the page of a friend as well, and not while they still stand outside', () => {
    const r = new Room(), a = r.add('aaa', 'Алия', { mode: 'bomb', bots: 2, goal: 2 }), b = r.add('bbb', 'Болат'), cs = [a, b].map((q) => { const c = newCareer(), l = new Ledger(c, q.m, () => DAY), { emit } = q.m; q.m.emit = (e) => { emit(e); l.on(e); }; return { c, l }; }), sweep = (): void => { for (const f of a.m.all) if (f.team !== a.m.me.team && f.dead <= 0) a.m.hurt(f, 500, a.m.me, 'chest', weapon('qasqyr'), v3(1, 0, 0)); };
    a.m.enter(); r.wait(0.5); a.m.me.ready = true; r.wait(BOMB.prompt + 1); r.wait(BOMB.ready + 0.3); sweep(); r.wait(0.5); expect(cs[0]!.c.tally.rounds).toBe(1); expect(cs[1]!.c.tally.rounds, 'is not in yet').toBe(0);
    b.m.side = a.m.me.team; b.m.enter(); for (let i = 0; i < 400 && a.m.phase === 'play'; i++) { r.wait(0.5); if (a.m.siege!.stage === 'hunt') sweep(); } r.wait(1); expect([a.m.phase, b.m.phase]).toEqual(['end', 'end']); const [x, y] = cs; expect(x!.c.tally.matches).toBe(1); expect(y!.c.tally.matches).toBe(1); expect(y!.c.tally.rounds).toBeGreaterThan(0); expect(y!.l.result?.xp).toBe(y!.c.xp);
  }, 30000);
});

describe('the rank', () => {
  it('is known only after some matches with the bomb', () => {
    const c = newCareer(); expect(rankOf(c)).toBeNull(); for (let i = 0; i < PLACING; i++) { expect(rankOf(c)).toBeNull(); const x = start({ mode: 'bomb', bots: 9, goal: 6 }, c); finish(x, i > 0); } expect(rankOf(c)).not.toBeNull(); expect(c.placed).toBe(PLACING);
  });
  it('does not change in other modes, nor in the light match, nor where a site is taken back', () => { const c = newCareer(), was = c.rating; finish(start({}, c), true); finish(start({ mode: 'teams' }, c), false); finish(start({ mode: 'bomb', kind: 'light', bots: 9, goal: 8 }, c), true); finish(start({ mode: 'bomb', kind: 'retake', bots: 6, goal: 8 }, c), true); expect(c.rating).toBe(was); expect(c.placed).toBe(0); });
  it('rises with a win and falls with a loss, more when nobody expected it', () => {
    expect(swing(1000, 1350, true, 13)).toBeGreaterThan(0); expect(swing(1000, 1350, false, 13)).toBeLessThan(0); expect(swing(1000, 2000, true, 13)).toBeGreaterThan(swing(1000, 450, true, 13)); expect(swing(1000, 450, false, 13)).toBeLessThan(swing(1000, 2000, false, 13)); expect(swing(1000, 1350, true, 13)).toBeGreaterThan(swing(1000, 1350, true, 6));
  });
  it('cannot be won for ever against weak bots', () => { let r = 400; for (let i = 0; i < 400; i++) r += swing(r, BOTS[0]!, i % 10 !== 9, 6); expect(r).toBeLessThan(1100); let p = 400; for (let i = 0; i < 400; i++) p += swing(p, BOTS[3]!, i % 10 !== 9, 6); expect(p).toBeGreaterThan(2000); });
  it('takes people for equals, whatever the bots of the room are like', () => { const c = newCareer(); c.placed = PLACING; c.rating = 1000; const x = start({ mode: 'bomb', bots: 9, goal: 6, level: 0 }, c); x.m.bot = () => false; finish(x, true); expect(x.l.result!.rating).toBe(swing(1000, 1000, true, 6)); });
  it('takes a match that is left behind for a lost one, but only when some rounds were played and the others are ahead', () => {
    const c = newCareer(); c.placed = PLACING; c.rating = 1000; const play = (ours: number, theirs: number, o: Partial<Rules> = {}): number => { c.rating = 1000; const x = start({ mode: 'bomb', bots: 9, goal: 6, ...o }, c), { siege, me } = x.m; if (siege) { siege.wins[me.team - 1] = ours; siege.wins[2 - me.team] = theirs; } expect(x.l.risk).toBe(ours + theirs >= 3 && theirs > ours && !!siege && !o.kind); x.l.leave(); x.l.leave(); return c.rating - 1000; };
    expect(play(1, 1)).toBe(0); expect(play(0, 2)).toBe(0); expect(play(3, 1)).toBe(0); expect(play(1, 3)).toBe(swing(1000, BOTS[2]!, false, 6)); expect(play(1, 3, { kind: 'light' })).toBe(0); expect(play(0, 0, { mode: 'free' })).toBe(0); const x = start({ mode: 'bomb', bots: 9, goal: 6 }, c); x.m.siege!.wins[2 - x.m.me.team] = 6; finish(x, false); const was = c.rating; expect(x.l.risk).toBe(false); x.l.leave(); expect(c.rating).toBe(was);
  });
  it('has names in order, from the recruit to the legend', () => { const c = newCareer(); c.placed = PLACING; let was = -1; for (const r of RANKS) { c.rating = r.from; const n = rankOf(c)!; expect(n.index).toBe(was + 1); was = n.index; } c.rating = -50; expect(rankOf(c)!.index).toBe(0); expect(RANKS.length).toBeGreaterThanOrEqual(10); });
  it('tells how far it is to the next one', () => { const c = newCareer(); c.placed = PLACING; c.rating = RANKS[3]!.from + 10; const r = rankOf(c)!; expect(r.index).toBe(3); expect(r.into).toBe(10); expect(r.of).toBe(RANKS[4]!.from - RANKS[3]!.from); c.rating = RANKS.at(-1)!.from + 500; expect(rankOf(c)!.of).toBe(0); });
  it('is told with the result of the match', () => { const c = newCareer(); c.placed = PLACING; c.rating = 1000; const x = start({ mode: 'bomb', bots: 9, goal: 6 }, c); x.fall(); finish(x, true); expect(x.l.result).toMatchObject({ won: true }); expect(x.l.result!.rating).toBe(c.rating - 1000); expect(x.l.result!.xp).toBe(c.xp); });
});

describe('tasks of the day', () => {
  it('are three different ones, the same all day long, and others tomorrow', () => {
    const ids = (d: string): string[] => tasksOf(d).map((t) => t.id); expect(new Set(ids(DAY)).size).toBe(3); expect(ids(DAY)).toEqual(ids(DAY)); for (let n = 0, d = Date.UTC(2027, 0, 1); n < 60; n++, d += 86_400_000) { const a = ids(dayOf(new Date(d))), b = ids(dayOf(new Date(d + 86_400_000))); for (const i of a) expect(b, `${i} on two days`).not.toContain(i); }
  });
  it('use every task sooner or later', () => { const seen = new Set<string>(); for (let n = 0, d = Date.UTC(2027, 0, 1); n < 120; n++, d += 86_400_000) for (const t of tasksOf(dayOf(new Date(d)))) seen.add(t.id); expect([...seen].sort()).toEqual(TASKS.map((t) => t.id).sort()); });
  it('bring experience once, and something more when all three are done', () => {
    const c = newCareer(); today(c, DAY); const x = start({}, c), before = c.xp; for (const t of c.tasks) { expect(t.have).toBe(0); c.tally[t.deed] += 0; } const [a] = c.tasks; a!.have = a!.of - 1; a!.deed = 'kills'; x.fall(); const one = c.xp - before; expect(a!.have).toBe(a!.of); expect(x.l.news).toContainEqual({ kind: 'task', id: a!.id }); x.fall(); expect(a!.have).toBe(a!.of); expect(c.tally.tasks).toBe(1);
    const plain = start(); plain.fall(); expect(one).toBeGreaterThan(plain.c.xp); for (const t of c.tasks.slice(1)) { t.deed = 'kills'; t.have = t.of - 1; } const was = c.xp; x.fall(); expect(c.tally.tasks).toBe(3); expect(c.xp - was).toBeGreaterThan(2 * (one - plain.c.xp)); expect(x.l.news).toContainEqual({ kind: 'day' });
  });
  it('begin anew on the next day', () => { const c = newCareer(); today(c, DAY); c.tasks[0]!.have = 1; today(c, DAY); expect(c.tasks[0]!.have).toBe(1); today(c, '2027-01-02'); expect(c.day).toBe('2027-01-02'); expect(c.tasks.every((t) => t.have === 0)).toBe(true); });
  it('count the day of whoever plays, not that of Greenwich', () => { const d = new Date(2027, 2, 5, 0, 30); expect(dayOf(d)).toBe('2027-03-05'); });
});

describe('medals', () => {
  it('have three grades that are ever harder to reach', () => { expect(MEDALS.length).toBeGreaterThanOrEqual(12); expect(new Set(MEDALS.map((m) => m.id)).size).toBe(MEDALS.length); for (const m of MEDALS) { expect(m.steps.length, m.id).toBe(GRADES); m.steps.reduce((a, b) => { expect(b, m.id).toBeGreaterThan(a); return b; }, 0); } });
  it('are told when they are reached', () => { const m = MEDALS.find((x) => x.deed === 'kills')!, c = newCareer(); c.tally.kills = m.steps[0]! - 1; const x = start({}, c); expect(medalsOf(c).find((y) => y.id === m.id)).toMatchObject({ grade: 0, have: m.steps[0]! - 1, next: m.steps[0] }); x.fall(); x.fall(); expect(x.l.news.filter((n: News) => n.kind === 'medal' && n.id === m.id)).toEqual([{ kind: 'medal', id: m.id, grade: 1 }]); expect(medalsOf(c).find((y) => y.id === m.id)).toMatchObject({ grade: 1, next: m.steps[1] }); });
});

describe('finishes of the weapons', () => {
  const open = (c: Career, gun = 'qasqyr'): string[] => finishesOf(c, gun).filter((f) => f.open).map((f) => f.id);
  it('are all closed for a beginner, and each of them can be opened', () => {
    expect(open(newCareer())).toEqual([]); const c = newCareer(); c.xp = 1e7; c.placed = PLACING; c.rating = 9000; c.tally.tasks = 9999; c.guns.qasqyr = 9999; c.cups = [0, 0, 1]; expect(open(c).sort()).toEqual(FINISHES.map((f) => f.id).sort());
  });
  it('open one after another with the level', () => { const c = newCareer(); let n = 0; for (const xp of [1000, 5000, 20_000, 60_000]) { c.xp = xp; const now = open(c).length; expect(now).toBeGreaterThan(n); n = now; } });
  it('open with falls by one weapon only for that weapon', () => { const c = newCareer(); c.guns.qasqyr = 9999; const a = open(c), b = open(c, 'sunqar'); expect(a.length).toBe(1); expect(b).toEqual([]); });
  it('open with a cup of silver or of gold, and with every cup above it', () => { const of = (tier: number): string => FINISHES.find((f) => f.need.cup === tier)!.id, c = newCareer(); c.cups = [3, 0, 0]; expect(open(c), 'bronze opens nothing').toEqual([]); c.cups = [0, 1, 0]; expect(open(c)).toEqual([of(1)]); c.cups = [0, 0, 1]; expect(open(c)).toEqual([of(1), of(2)]); expect(finishesOf(newCareer(), 'qasqyr').find((f) => f.id === of(2))).toMatchObject({ open: false, have: 0, of: 1 }); });
  it('are worn only when they are open, and only by weapons that have a finish', () => { const c = newCareer(), id = FINISHES[0]!.id; c.wears.qasqyr = id; expect(wearOf(c, 'qasqyr')).toBeNull(); c.xp = 1e7; expect(wearOf(c, 'qasqyr')).toBe(id); c.wears.he = id; expect(wearOf(c, 'he')).toBeNull(); expect(wearOf(c, 'sunqar')).toBeNull(); });
  it('are told when falls by one weapon open one for it', () => { const f = FINISHES.find((x) => x.need.gun)!, c = newCareer(); c.guns.qasqyr = f.need.gun! - 2; const x = start({}, c), told = (): News[] => x.l.news.splice(0).filter((n) => n.kind === 'finish' && n.gun !== null); x.fall(); expect(told()).toEqual([]); x.fall({ w: weapon('tulki') }); expect(told()).toEqual([]); x.fall(); expect(told()).toEqual([{ kind: 'finish', id: f.id, gun: 'qasqyr' }]); x.fall(); expect(told()).toEqual([]); c.guns.he = f.need.gun! - 1; x.fall({ w: weapon('he') }); expect(told(), 'a grenade wears nothing').toEqual([]); });
  it('are told when a level opens one', () => { const need = FINISHES.find((f) => f.need.level)!, c = newCareer(); while (levelOf(c.xp).level < need.need.level! - 1) c.xp += 10; c.xp += levelOf(c.xp).of - levelOf(c.xp).into - 1; const x = start({}, c); x.fall(); expect(x.l.news).toContainEqual({ kind: 'finish', id: need.id, gun: null }); });
});

describe('a career that was stored', () => {
  it('comes back as it was', () => { const x = start(); x.fall({ head: true }); today(x.c, DAY); x.c.wears.qasqyr = FINISHES[0]!.id; expect(careerOf(JSON.parse(JSON.stringify(x.c)))).toEqual(x.c); });
  it('is mended where it makes no sense', () => {
    for (const bad of [null, 5, 'x', [], {}, { xp: -4, rating: 'high', tally: 3, guns: [], tasks: 'no', wears: null }]) expect(careerOf(bad)).toEqual(newCareer());
    const c = careerOf({ xp: 120.7, placed: 2, tally: { kills: 7, heads: NaN, nonsense: 4 }, guns: { qasqyr: 3, sword: 5 }, wears: { qasqyr: 'nothing', sunqar: FINISHES[1]!.id }, towns: { sarai: 2, paris: 1 } }); expect(c).toMatchObject({ xp: 120, placed: 2, guns: { qasqyr: 3 }, towns: { sarai: 2 } }); expect(c.tally.kills).toBe(7); expect(c.tally.heads).toBe(0); expect('nonsense' in c.tally).toBe(false); expect(c.wears).toEqual({ sunqar: FINISHES[1]!.id });
  });
});

describe('the names in a career', () => {
  const all: [string, { kk: string; ru: string; en: string }][] = [...RANKS.map((r, i) => [`rank ${i}`, r.name] as [string, typeof r.name]), ...MEDALS.flatMap((m) => [[m.id, m.name], [`${m.id} line`, m.line]] as [string, typeof m.name][]), ...TASKS.map((t) => [t.id, t.line] as [string, typeof t.line]), ...FINISHES.map((f) => [f.id, f.name] as [string, typeof f.name])];
  it('exist in all three languages, in the right letters, with the same places for numbers', () => {
    const places = (s: string): string => [...s.matchAll(/\{([^}]*)\}/g)].map((x) => x[1]!).sort().join(); for (const [k, t] of all) { for (const l of ['kk', 'ru', 'en'] as const) { expect(t[l]?.trim().length, `${k}.${l}`).toBeGreaterThan(0); expect(places(t[l]), `${k}.${l}`).toBe(places(t.kk)); } expect(t.en, k).not.toMatch(/[Ѐ-ӿ]/); expect(t.ru, k).not.toMatch(/[әғқңөұүһі]/i); expect(t.kk, k).not.toMatch(/[a-z]/i); }
    for (const t of TASKS) expect(t.line.kk, t.id).toContain('{0}'); for (const m of MEDALS) expect(m.line.kk, m.id).toContain('{0}');
  });
  it('belong to weapons and deeds that there are', () => { const c = newCareer(); for (const x of [...MEDALS, ...TASKS]) if (x.deed) expect(x.deed in c.tally, x.id).toBe(true); expect(WEAPONS.length).toBeGreaterThan(0); });
});
