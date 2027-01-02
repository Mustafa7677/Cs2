import { describe, expect, it } from 'vitest';
import { BOT_NAMES } from '../Game/names.ts';
import { ATTACK, DEFEND } from '../Game/siege.ts';
import { targetOf } from '../Game/format.ts';
import { isWeapon, weapon } from '../Weapons/defs.ts';
import { castFor, championOf, CUP_TOWNS, cupOf, GOALS, newCup, OWN, pairsOf, play, refusedOf, rivalOf, rulesFor, sideFor, STAGES, stageOf, stateOf, TIERS, type Cup } from '../Game/cup.ts';
import { TEAMS, teamOf } from '../Game/teams.ts';

const SEEDS = Array.from({ length: 60 }, (_, i) => i * 977 + 5), win = (c: Cup): Cup => { play(c, GOALS[stageOf(c)]!, 1); return c; }, lose = (c: Cup): Cup => { play(c, 2, GOALS[stageOf(c)]!); return c; };
/** Could a match have ended like this? */
const legal = ([a, b]: readonly [number, number], goal: number): boolean => { const most = Math.max(a, b), least = Math.min(a, b); return most > least && most === targetOf(most + least, goal) && least < targetOf(most + least, goal); };

describe('the teams of a cup', () => {
  it('are seven, each with five people whom one can tell apart, one of them the best', () => {
    expect(TEAMS).toHaveLength(7); expect(new Set(TEAMS.map((t) => t.id)).size).toBe(7); const all = TEAMS.flatMap((t) => t.players); expect(all).toHaveLength(35); expect(new Set(all).size).toBe(35); for (const t of TEAMS) { expect(t.players, t.id).toContain(t.star); for (const n of t.players) { expect([...n].length, n).toBeLessThan(12); expect(BOT_NAMES, n).not.toContain(n); } }
  });
  it('are not all equally strong', () => { expect(TEAMS.map((t) => t.strength).sort()).toEqual([1, 2, 3, 4, 5, 6, 7]); });
  it('have a name, a line about how they play and a manner of their own', () => {
    for (const t of TEAMS) { for (const x of [t.name, t.line]) for (const l of ['kk', 'ru', 'en'] as const) expect(x[l].length, `${t.id} ${l}`).toBeGreaterThan(5); expect(t.line.en).toMatch(/\.$/); expect(CUP_TOWNS, t.id).toContain(t.town); for (const id of t.manner.wishes) { expect(isWeapon(id), id).toBe(true); expect(weapon(id).slot).toBe(1); } }
    expect(new Set(TEAMS.map((t) => JSON.stringify(t.manner))).size).toBe(7); for (const k of ['kk', 'ru', 'en'] as const) { expect(new Set(TEAMS.map((t) => t.name[k])).size).toBe(7); expect(new Set(TEAMS.map((t) => t.line[k])).size).toBe(7); }
  });
  it('speak each language with its own letters', () => { for (const { name, line } of TEAMS) for (const x of [name, line]) { expect(x.en).not.toMatch(/\p{Script=Cyrillic}/u); expect(x.ru).not.toMatch(/[әғқңөұүһіӘҒҚҢӨҰҮҺІ]/); expect(x.ru + x.kk).not.toMatch(/[A-Za-z]/); } });
});

describe('a cup', () => {
  it('begins with eight teams in four pairs, and the player has one of them', () => {
    for (const s of SEEDS) { const c = newCup(1, s); expect(c.draw).toHaveLength(8); expect(new Set(c.draw).size).toBe(8); expect(c.draw.filter((p) => p === OWN)).toHaveLength(1); expect(pairsOf(c, 0)).toHaveLength(4); expect(pairsOf(c, 1)).toEqual([[null, null], [null, null]]); expect([stageOf(c), stateOf(c), championOf(c)]).toEqual([0, 'open', null]); }
    expect(newCup(1, 7)).toEqual(newCup(1, 7)); expect(new Set(SEEDS.map((s) => newCup(0, s).draw.join())).size).toBeGreaterThan(40); expect(new Set(SEEDS.map((s) => newCup(0, s).draw.indexOf(OWN))).size, 'the player may stand anywhere in the tree').toBeGreaterThan(5);
  });

  it('is not hardest at its beginning: the weak ones come first and the two strongest wait in the other half', () => {
    for (const s of SEEDS) { const c = newCup(1, s), at = c.draw.indexOf(OWN), half = Math.floor(at / 4); expect(rivalOf(c)!.strength).toBeLessThan(4); for (const t of TEAMS.filter((x) => x.strength > 5)) expect(Math.floor(c.draw.indexOf(t.id) / 4), t.id).toBe(1 - half); const [a, b] = TEAMS.filter((x) => x.strength > 5).map((t) => Math.floor(c.draw.indexOf(t.id) / 2)); expect(a).not.toBe(b); }
  });

  it('goes on with whoever has won, and the others play as well', () => {
    for (const s of SEEDS) {
      const c = win(newCup(1, s)); expect([stageOf(c), stateOf(c)]).toEqual([1, 'open']); expect(c.scores[0]).toHaveLength(4); const pairs = pairsOf(c, 0), next = pairsOf(c, 1).flat(); expect(next).not.toContain(null); expect(next).toContain(OWN); pairs.forEach((p, i) => { const [x, y] = c.scores[0]![i]!; expect(legal([x, y], GOALS[0]!), `${x}:${y}`).toBe(true); expect(next[i]).toBe(p[x > y ? 0 : 1]); const own = p.indexOf(OWN); if (own >= 0) expect([x, y][own]).toBe(GOALS[0]); });
      const r = rivalOf(c)!; expect(next).toContain(r.id); expect(r.id).not.toBe(pairs.find((p) => p.includes(OWN))!.find((x) => x !== OWN));
    }
  });

  it('is won by whoever wins three matches', () => { const c = win(win(win(newCup(2, 3)))); expect([stageOf(c), stateOf(c), championOf(c), rivalOf(c)]).toEqual([STAGES, 'won', OWN, null]); expect(c.scores.map((l) => l.length)).toEqual([4, 2, 1]); });

  it('is over for whoever loses one, and is played to its end by the others', () => {
    for (const s of SEEDS) for (const after of [0, 1, 2]) { const c = newCup(1, s); for (let i = 0; i < after; i++) win(c); lose(c); expect(stateOf(c)).toBe('lost'); expect(rivalOf(c)).toBeNull(); expect(c.scores.map((l) => l.length)).toEqual([4, 2, 1]); const champion = championOf(c)!; expect(champion).not.toBe(OWN); expect(pairsOf(c, 2)[0]).toContain(champion); c.scores.forEach((l, i) => l.forEach((x) => expect(legal(x, GOALS[i]!), `${i} ${x.join(':')}`).toBe(true))); }
    const c = lose(newCup(0, 4)), was = JSON.stringify(c); play(c, 5, 0); expect(JSON.stringify(c), 'nothing is played after it').toBe(was);
  });

  it('is most often won by the strong ones among the others, but not always', () => { const n: Record<string, number> = {}; for (let s = 0; s < 400; s++) { const w = championOf(lose(newCup(1, s * 31 + 1)))!; n[w] = (n[w] ?? 0) + 1; } const by = TEAMS.map((t) => n[t.id] ?? 0), of = (k: number): number => by[TEAMS.findIndex((t) => t.strength === k)]!; expect(of(7)).toBeGreaterThan(80); expect(of(7) + of(6)).toBeGreaterThan(180); expect(of(7)).toBeLessThan(260); expect(of(1) + of(2) + of(3)).toBeGreaterThan(4); });

  it('takes a result however it has come about, also after more time', () => { const c = newCup(1, 9); play(c, 8, 6); expect([stageOf(c), stateOf(c)]).toEqual([1, 'open']); play(c, 6, 8); expect(stateOf(c)).toBe('lost'); });

  it('lets the rival cross out two towns, never the one that they like, and choose on which side they begin', () => {
    for (const s of SEEDS) { const c = newCup(1, s); for (let i = 0; i < STAGES; i++) { const no = refusedOf(c), r = rivalOf(c)!; expect(no).toHaveLength(2); expect(new Set(no).size).toBe(2); for (const t of no) expect(CUP_TOWNS).toContain(t); expect(no).not.toContain(r.town); expect(refusedOf(c)).toEqual(no); expect(sideFor(c)).toBe(r.begins === ATTACK ? DEFEND : ATTACK); win(c); } }
    expect(CUP_TOWNS).toHaveLength(5); expect(CUP_TOWNS).not.toContain('tortbaq'); const c = newCup(1, 3); expect(new Set([0, 1, 2].map(() => { const k = refusedOf(c).join(); win(c); return k; })).size).toBeGreaterThan(1);
  });

  it('brings the people of both teams, the same ones of the own team every time', () => {
    for (const s of SEEDS.slice(0, 20)) { const c = newCup(1, s), a = castFor(c)!, r = rivalOf(c)!; expect(a.mates).toHaveLength(4); expect([...a.rivals].sort()).toEqual([...r.players].sort()); expect(new Set([...a.mates, ...a.rivals]).size).toBe(9); expect(a.clash).toMatchObject({ stage: 0, tier: 1, star: r.star, manner: r.manner, rival: r.id }); win(c); const b = castFor(c)!; expect(b.mates).toEqual(a.mates); expect(b.rivals).not.toEqual(a.rivals); expect(b.clash!.stage).toBe(1); }
    expect(castFor(lose(newCup(1, 1)))).toBeNull();
  });

  it('is played as a match with the bomb, and grows harder from match to match', () => {
    for (const tier of TIERS.keys()) { const c = newCup(tier, 2), seen: number[] = []; for (let i = 0; i < STAGES; i++) { const r = rulesFor(c)!; expect(r).toMatchObject({ mode: 'bomb', bots: 9, goal: GOALS[i], warm: true }); expect(r.kind).toBeUndefined(); seen.push(r.level); win(c); } expect(seen).toEqual(TIERS[tier]!.levels); expect(seen[2]).toBeGreaterThanOrEqual(seen[0]!); expect(rulesFor(c)).toBeNull(); }
    expect(TIERS.map((t) => t.levels[2])).toEqual([1, 2, 3]); expect(TIERS.map((t) => t.xp)).toEqual([...TIERS.map((t) => t.xp)].sort((a, b) => a - b)); expect(rulesFor(newCup(0, 1), true)!.friendly).toBe(true); expect(rulesFor(newCup(0, 1))!.friendly).toBeUndefined();
  });

  it('can be read again from what was stored, and nothing else can', () => {
    const c = win(newCup(2, 77)); expect(cupOf(JSON.parse(JSON.stringify(c)))).toEqual(c); const over = lose(win(newCup(0, 5))); expect(cupOf(JSON.parse(JSON.stringify(over)))).toEqual(over);
    for (const bad of [null, 5, 'x', {}, { ...c, v: 2 }, { ...c, tier: 9 }, { ...c, draw: c.draw.slice(1) }, { ...c, draw: c.draw.map(() => OWN) }, { ...c, draw: [...c.draw.slice(0, 7), 'nobody'] }, { ...c, scores: [[[5, 5]]] }, { ...c, scores: [[[5, 2], [5, 2], [5, 2]]] }, { ...c, scores: 'x' }, { ...c, seed: 'x' }, { ...c, scores: [...c.scores, ...c.scores] }]) expect(cupOf(bad), JSON.stringify(bad)?.slice(0, 90)).toBeNull();
  });

  it('knows a team by its name', () => { for (const t of TEAMS) expect(teamOf(t.id)).toBe(t); });
});
