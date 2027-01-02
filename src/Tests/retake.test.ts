import { describe, expect, it } from 'vitest';
import { BOMB } from '../Config/index.ts';
import { planOf } from '../Bots/plan.ts';
import { Arena } from '../Game/arena.ts';
import type { Fighter } from '../Game/fighter.ts';
import { sceneOf, townPosts } from '../Game/retake.ts';
import { ATTACK, DEFEND, turn } from '../Game/siege.ts';
import { seatsOf, TERMS, termsOf } from '../Game/terms.ts';
import { blipsOf, breakOf, callOf, plateOf, pointersOf } from '../UI/siegeMath.ts';
import { boardOf, columnsOf } from '../UI/boardMath.ts';
import { firstWord } from '../UI/hudMath.ts';
import { B } from '../Input/buttons.ts';
import { loadMap, MAP_IDS } from '../Maps/registry.ts';
import { MASK } from '../Physics/surfaces.ts';
import { dist, v3, type V3 } from '../Physics/vec.ts';
import { weapon } from '../Weapons/defs.ts';
import { Room } from './hall.ts';
import { navOf } from './helpers.ts';
import { Pilot } from './pilot.ts';

const at = (r: readonly number[]): V3 => v3(r[0], r[1], r[2]), eye = (p: V3): V3 => v3(p.x, p.y, p.z + 60), SITES = ['A', 'B'] as const;
const play = (seed = 3, town = 'sarai', side = 1, rules: object = {}): Pilot => new Pilot({ kind: 'retake', bots: 6, goal: 8, ...rules }, seed, town, side);
/** The next round begins. */
const on = (p: Pilot): Pilot => { const n = p.s.round; for (let i = 0; i < 130 && p.s.round === n; i++) p.wait(0.5); return p; };
const guns = (f: Fighter): string[] => f.arms.items.filter((i) => i.w.slot <= 2).map((i) => i.w.id);

describe('a round that begins with a bomb that ticks', () => {
  it('is fought by three who keep it and four who come, without money, and is soon over', () => { expect(termsOf({ kind: 'retake' })).toMatchObject({ goal: 8, overtimes: 0, seats: 7, laid: true, ready: 4, shown: 6, half: 8, open: 0, start: 0, most: 0, last: 0 }); expect(TERMS.match).toMatchObject({ laid: false, shown: BOMB.shown, half: BOMB.half }); expect([ATTACK, DEFEND].map((t) => seatsOf({ kind: 'retake' }, t))).toEqual([3, 4]); });
  it.each(MAP_IDS)('has its places in %s: free, apart, and out of sight of each other', (id) => {
    const map = loadMap(id), { world: w } = new Arena(map), n = navOf(id), free = (p: V3): boolean => !w.overlaps(v3(p.x, p.y, p.z + 36.05), 16, 16, 36, MASK.PLAYER), floor = (p: V3): number => p.z - (w.sweep(v3(p.x, p.y, p.z + 36.05), v3(p.x, p.y, p.z - 160), 16, 16, 36, MASK.PLAYER).end.z - 36);
    for (const s of SITES) {
      const o = townPosts(id)![s], box = map.sites.find((x) => x.id === s)!; expect(o.bombs.length, s).toBeGreaterThan(1); expect(o.holds.length, s).toBeGreaterThan(3); expect(o.ways.length, s).toBeGreaterThan(1);
      for (const b of o.bombs) { const p = at(b); expect(p.x > box.x0 && p.x < box.x1 && p.y > box.y0 && p.y < box.y1, `${s}: bomb on the site`).toBe(true); expect(n.find(p), s).toBeTruthy(); }
      const comers = o.ways.flat(); for (const l of [o.holds, comers]) l.forEach((r, i) => { const p = at(r); expect(free(p), `${s}: room at ${r.join()}`).toBe(true); expect(floor(p), `${s}: floor under ${r.join()}`).toBeLessThan(5); for (const q of l.slice(0, i)) expect(dist(p, at(q)), `${s}: ${r.join()} beside ${q.join()}`).toBeGreaterThan(50); });
      for (const r of comers) { for (const h of o.holds) expect(w.visible(eye(at(r)), eye(at(h))), `${s}: ${r.join()} sees ${h.join()}`).toBe(false); const way = n.path(at(r), at(o.bombs[0]!)); expect(way, `${s}: a way from ${r.join()}`).toBeTruthy(); let sum = 0, a = at(r); for (const q of way!) { sum += Math.hypot(q.x - a.x, q.y - a.y); a = v3(q.x, q.y, q.z); } expect(sum, `${s}: ${r.join()}`).toBeGreaterThan(450); expect(sum / 215, `${s}: seconds from ${r.join()}`).toBeLessThan(12); }
    }
  });
  it('is the same on every page, goes to both sites in turn, and never begins twice in the same way', () => {
    const l = townPosts('sarai')!, seen = new Set<string>(); for (let match = 1; match < 4; match++) for (let round = 1; round <= 15; round++) { const a = sceneOf(l, 'sarai', match, round), b = sceneOf(l, 'sarai', match, round); expect(a).toEqual(b); seen.add(JSON.stringify([a.bomb, a.holds.slice(0, 3), a.comers.slice(0, 4)])); if (round % 2 === 0) expect(a.site).not.toBe(sceneOf(l, 'sarai', match, round - 1).site); expect(a.comers.length).toBeGreaterThan(4); } expect(seen.size).toBeGreaterThan(43);
    const games = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => JSON.stringify(play(seed).s.scene))); expect(games.size, 'another game begins in another way').toBeGreaterThan(5); const p = play(4), { match } = p.s; expect(match).toBe(play(4).s.match); p.m.restart(); expect(p.s.match, 'and the next match in this game goes on from there').toBe(match + 1);
  });
});

describe('a match about taking a site back', () => {
  it('puts everybody into their places around the bomb', () => {
    const p = play(), { s, m } = p, c = s.scene!; expect([s.stage, s.round]).toEqual(['ready', 1]); expect([p.side(ATTACK).length, p.side(DEFEND).length]).toEqual([3, 4]); expect(s.bomb).toMatchObject({ by: null, set: true, site: c.site }); expect(dist(s.bomb.p, at(c.bomb))).toBeLessThan(1);
    for (const f of m.all) expect((f.team === ATTACK ? c.holds : c.comers).some((r) => dist(at(r), f.player.pos) < 3), `${f.name} ${f.team}`).toBe(true); for (const f of m.all) for (const o of m.all) if (o !== f) expect(dist(f.player.pos, o.player.pos)).toBeGreaterThan(50);
  });
  it('lets the bomb tick as soon as everybody may move, and tells nobody that it has been planted', () => { const p = play(); p.wait(3.9); expect(p.s.stage).toBe('ready'); p.wait(0.2); expect(p.s.stage).toBe('ticking'); expect(p.s.left).toBeGreaterThan(BOMB.fuse - 0.5); expect(p.bomb('planted')).toHaveLength(0); expect(p.bomb('taken')).toHaveLength(0); p.wait(2); expect(p.bomb('beep').length).toBeGreaterThan(1); });
  it('is won by whoever keeps the bomb until it goes off', () => { const p = play(); p.wait(4.1).wait(BOMB.fuse + 0.2); expect(p.s).toMatchObject({ stage: 'over', cause: 'blown', winner: ATTACK, wins: [1, 0] }); expect(p.s.left).toBeLessThan(6.1); });
  it('is won by whoever defuses it, also after the others have fallen', () => {
    const p = play(3, 'sarai', 2), { s, m } = p, b = s.bomb.p; p.wait(4.1).fell(...p.side(ATTACK)).wait(0.2); expect(s.stage, 'it still ticks').toBe('ticking'); expect(m.me.tools).toBe(true); p.put(m.me, v3(b.x + 24, b.y, b.z)).wait(0.2).wait(BOMB.tools + 0.2, B.USE); expect(s).toMatchObject({ stage: 'over', cause: 'defused', winner: DEFEND, wins: [0, 1] }); expect(s.best).toMatchObject({ who: m.me.id, feat: 'defused' });
  });
  it('is won by whoever keeps it when nobody is left to come', () => { const p = play(); p.wait(4.1).fell(...p.side(DEFEND)).wait(0.2); expect(p.s).toMatchObject({ stage: 'over', cause: 'fallen', winner: ATTACK }); });
  it('hands out pistols in the first round of a half, then the guns that one likes, and never any money; helmets only to the three, who are fewer', () => {
    const p = play(), { m, s } = p; for (const f of m.all) { expect(guns(f).map((id) => weapon(id).slot), f.name).toEqual([2]); expect([f.armor, f.helmet, f.tools, f.money]).toEqual([100, f.team === ATTACK, f.team === DEFEND, 0]); expect(f.arms.items.some((i) => i.w.grenade)).toBe(true); } expect(s.sells(m.me)).toBe(false); expect(guns(m.me)).toEqual(['tulki']);
    p.wait(4.1).fell(...p.side(DEFEND)); on(p); expect(s.round).toBe(2); for (const f of m.all) { expect(guns(f).map((id) => weapon(id).slot), f.name).toEqual([1, 2]); expect([f.armor, f.helmet, f.tools, f.money]).toEqual([100, f.team === ATTACK, f.team === DEFEND, 0]); } expect(guns(m.me)).toEqual(['qasqyr', 'tulki']); expect(p.of('paid')).toHaveLength(0);
    for (const t of [ATTACK, DEFEND]) expect(p.side(t).filter((f) => f !== m.me && weapon(guns(f)[0]!).class === 'sniper').length).toBeLessThan(2);
  });
  it('gives another gun from the next round on when the player has chosen one', () => { const p = play(), { m } = p; expect(m.issued).toBe(false); p.wait(4.1); m.give('sunqar'); m.give('susar'); expect(guns(m.me)).toEqual(['tulki']); p.fell(...p.side(DEFEND)); on(p); expect(guns(m.me)).toEqual(['sunqar', 'susar']); });
  it('lets everybody change sides after seven rounds, and there are always more who come', () => {
    const p = play(), { s, m } = p; for (let i = 0; i < 7; i++) { p.wait(4.1).fell(...p.side(i % 2 ? ATTACK : DEFEND)); if (i % 2) p.wait(BOMB.fuse); if (i < 6) on(p); } expect(s.round).toBe(7); on(p); expect(s.round).toBe(8); expect(m.me.team).toBe(DEFEND); expect([p.side(ATTACK).length, p.side(DEFEND).length]).toEqual([3, 4]); expect(guns(m.me)).toEqual(['tulki']); expect(s.part.last).toBe(15);
  });
  it('lets the bots look where they will go, or from where the others come, before they may move', () => {
    const off = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180); for (const [seed, town] of [[5, 'syganaq'], [9, 'sarai'], [2, 'otyrar']] as const) { const p = play(seed, town), { m, s } = p; m.asleep = false; p.wait(3.9); expect(s.stage).toBe('ready'); for (const f of m.people) { const a = f.player.pos, to = f.team === ATTACK ? s.scene!.gates.map((g) => planOf(m).outlook(a, at(g))!.yaw) : [navOf(town).path(a, s.bomb.p)!.find((q) => Math.hypot(q.x - a.x, q.y - a.y) > 150)!].map((q) => (Math.atan2(q.y - a.y, q.x - a.x) * 180) / Math.PI); expect(Math.min(...to.map((y) => off(f.yaw, y))), `${town} ${f.name} ${f.team}`).toBeLessThan(f.team === ATTACK ? 12 : 100); } }
  });
  it('finds the bots of the attackers where they were put, looking along a way, until they have waited long enough', () => {
    const p = play(5, 'syganaq', 2), { m } = p; m.asleep = false; for (const f of p.side(DEFEND)) m.brains.delete(f); const keep = p.side(ATTACK), was = keep.map((f) => ({ ...f.player.pos })), { gates } = p.s.scene!; const there = keep.map(() => 0); p.wait(4.1); for (let k = 0; k < 12; k++) { p.wait(0.5); keep.forEach((f, i) => { expect(dist(f.player.pos, was[i]!), f.name).toBeLessThan(40); if (Math.min(...gates.map((g) => Math.abs(((f.yaw - planOf(m).outlook(was[i]!, at(g))!.yaw + 540) % 360) - 180))) < 25) there[i]!++; }); } for (const n of there) expect(n, 'now and then they look elsewhere too').toBeGreaterThan(6);
    p.wait(22); expect(keep.some((f, i) => dist(f.player.pos, was[i]!) > 60), 'then they look for other places').toBe(true);
  });
  it('is played to its end by bots, and both sides win rounds', () => { const p = play(11, 'sarai', 2); p.m.asleep = false; for (let i = 0; i < 6; i++) { p.wait(4.1).fell(p.m.me); on(p); } const won = [ATTACK, DEFEND].map((t) => p.s.past.filter((x) => x.side === t).length); expect(won[0]! + won[1]!).toBe(6); expect(Math.min(...won)).toBeGreaterThan(0); });
});

describe('what the display tells about it', () => {
  it('which site it is, and what each side does there', () => {
    const p = play(), { s, m } = p, { site } = s.scene!; expect(callOf('ready', s, m, false)).toMatchObject({ head: 'holdSite', line: 'holdTask', site, team: ATTACK, note: 'pistolRound' }); turn(m.me); expect(callOf('ready', s, m, false)).toMatchObject({ head: 'takeSite', line: 'takeTask', site, team: DEFEND }); s.round = 3; expect(callOf('ready', s, m, false).note).toBeNull();
    expect(callOf('ready', s, m, true).note, 'the sides have changed').toBe('nowDefend'); s.wins = [7, 3]; expect(callOf('ready', s, m, true).note, 'that counts more').toBe('matchPoint');
  });
  it('where the bomb is, to everybody and from the beginning', () => {
    const p = play(3, 'sarai', 2), { s, m } = p, hot = (): (string | undefined)[] => blipsOf(m, s, m.me, false).filter((q) => q.kind === 'site' && q.hot).map((q) => q.word); for (let i = 0; i < 2; i++) { expect(pointersOf(m, s, m.me, false).map((q) => [q.kind, q.id])).toEqual([['bomb', s.bomb.site]]); expect(hot()).toEqual([s.bomb.site]); expect(blipsOf(m, s, m.me, false).some((q) => q.kind === 'bomb')).toBe(true); if (!i) { expect(plateOf(m, s)).toMatchObject({ word: 'round', of: 1, time: '0:04', site: null }); p.wait(4.2); } } expect(plateOf(m, s)).toMatchObject({ word: 'bombAt', of: s.bomb.site });
  });
  it('nothing about money, because there is none', () => { const p = play(), b = boardOf(p.m)!; expect(columnsOf(b).money).toBe(false); expect(b.cells).toHaveLength(15); expect(b.cells.findIndex((c) => c.turn)).toBe(7); expect(columnsOf(boardOf(new Pilot({ bots: 9 }).m)!).money).toBe(true); p.s.round = 7; p.s.stage = 'half'; p.s.left = 8; expect(breakOf(p.s, p.m)).toMatchObject({ head: 'sidesChange', sum: 0 }); });
  it('that one may choose another gun, but not how to buy one', () => { expect(firstWord(false, { siege: {}, issued: false }, new Set())).toBe('retakeHint'); expect(firstWord(false, { siege: {}, issued: true }, new Set())).toBe('siegeHint'); });
});

describe('the same in a room', () => {
  const room = (): { r: Room; a: ReturnType<Room['add']>; b: ReturnType<Room['add']> } => { const r = new Room(), a = r.add('a', 'Айша', { mode: 'bomb', kind: 'retake', bots: 5, level: 0, goal: 8 }), b = r.add('b', 'Болат'); r.wait(0.6); return { r, a, b }; };
  it('shows both pages the same scene, with everybody in their place', () => {
    const { r, a, b } = room(); a.m.side = 1; a.m.enter(); b.m.side = 2; r.wait(0.3); b.m.enter(); r.wait(0.5); a.m.restart(); r.wait(0.6); const [x, y] = [a.m.siege!, b.m.siege!]; expect([x.stage, y.stage]).toEqual(['ready', 'ready']); expect(y.scene).toEqual(x.scene); expect(dist(x.bomb.p, y.bomb.p)).toBeLessThan(1); expect([x.bomb.set, y.bomb.set]).toEqual([true, true]);
    for (const q of [a, b]) { const f = q.m.me, l = f.team === ATTACK ? x.scene!.holds : x.scene!.comers; expect(f.dead).toBe(0); expect(l.some((o) => dist(at(o), f.player.pos) < 3), q.m.me.name).toBe(true); } const seen = a.m.people.find((f) => f.id === b.m.me.id)!; expect(dist(seen.player.pos, b.m.me.player.pos)).toBeLessThan(40); expect([a, b].flatMap((q) => q.log).filter((e) => e.type === 'bomb' && e.what === 'planted')).toHaveLength(0);
    r.wait(4); expect([x.stage, y.stage]).toEqual(['ticking', 'ticking']); expect(Math.abs(x.left - y.left)).toBeLessThan(0.4);
  });
  it('goes on like that: the other site, everybody in a new place, with their own gun and new armor', () => {
    const { r, a, b } = room(); a.m.side = 1; a.m.enter(); b.m.side = 2; r.wait(0.3); b.m.enter(); r.wait(0.5); a.m.restart(); b.m.give('burkit'); r.wait(5); const [x, y] = [a.m.siege!, b.m.siege!], first = x.scene!.site; for (const n of [2, 3]) {
      x.left = Math.min(x.left, 0.05); r.wait(0.3); expect([x.stage, y.stage, x.wins.join(), y.wins.join()], `after round ${n - 1}`).toEqual(['over', 'over', `${n - 1},0`, `${n - 1},0`]); r.wait(x.left + 0.5); expect([x.round, y.round, x.stage, y.stage], `round ${n}`).toEqual([n, n, 'ready', 'ready']); expect(y.scene).toEqual(x.scene); if (n === 2) expect(x.scene!.site).not.toBe(first); expect(dist(x.bomb.p, y.bomb.p)).toBeLessThan(1);
      for (const q of [a, b]) { const f = q.m.me, l = f.team === ATTACK ? x.scene!.holds : x.scene!.comers; expect([f.dead, f.hp, f.armor], f.name).toEqual([0, 100, 100]); expect(Math.min(...l.map((o) => dist(at(o), f.player.pos))), `${f.name} in round ${n}`).toBeLessThan(3); } expect([a, b].map((q) => q.m.me.arms.items[0]!.w.id), 'the guns they like').toEqual(['qasqyr', 'burkit']); const seen = a.m.people.find((f) => f.id === b.m.me.id)!; expect(dist(seen.player.pos, b.m.me.player.pos)).toBeLessThan(40); r.wait(4.2); expect([x.stage, y.stage]).toEqual(['ticking', 'ticking']);
    }
  });
});
