import { describe, expect, it } from 'vitest';
import { LEVELS } from '../Bots/brain.ts';
import { purseOf } from '../Bots/buyer.ts';
import { planOf as agree, type Style } from '../Bots/plan.ts';
import { BOMB } from '../Config/index.ts';
import type { Fighter } from '../Game/fighter.ts';
import { kitOf } from '../Game/kit.ts';
import { Match } from '../Game/match.ts';
import { castOf, type Cast } from '../Game/names.ts';
import { basket, pocketsOf } from '../Game/shop.ts';
import { ATTACK, DEFEND } from '../Game/siege.ts';
import { TEAMS, teamOf, type TeamId } from '../Game/teams.ts';
import { Rng } from '../Engine/random.ts';
import { loadMap } from '../Maps/registry.ts';
import { weapon } from '../Weapons/defs.ts';
import { navOf } from './helpers.ts';

const cast = (id: TeamId): Cast => { const t = teamOf(id); return { mates: castOf({ mode: 'bomb', bots: 9, level: 2, goal: 5 }, new Rng(4)).mates, rivals: [...t.players], clash: { tier: 2, stage: 1, rival: id, star: t.star, manner: t.manner } }; };
/** A match of a cup against this team. The player stands on `side`, and nobody moves. */
const against = (id: TeamId | null, side = DEFEND, seed = 3, level = 2): Match => { const m = new Match(loadMap('sarai'), kitOf('qasqyr', 'tulki'), { mode: 'bomb', bots: 9, level, goal: 5 }, seed, navOf('sarai'), 'Мен', side, id ? cast(id) : null); m.asleep = true; return m; };
const STILL = { buttons: 0, pressed: 0, yaw: 0, pitch: 0, select: null }, team = (m: Match, t: number): Fighter[] => m.all.filter((f) => f.team === t), rivals = (m: Match): Fighter[] => m.people.filter((f) => f.team !== m.me.team), gun = (f: Fighter): string | null => f.arms.items.find((x) => x.w.slot === 1)?.w.id ?? null;
/** Everybody has so much and nothing else, in a round that is not the first one. */
const rich = (m: Match, money: number): Match => { const s = m.siege!; m.tick(STILL); /* the match has begun with everybody there */ s.wins = [1, 1]; s.round = 3; for (const f of m.all) { f.money = money; f.arms.items = f.arms.items.filter((x) => x.w.slot !== 1); f.arms.active = 0; f.armor = 0; f.helmet = false; } return m; };
/** How often they choose each way of attacking, when they have everything. */
function styles(id: TeamId | null, side = DEFEND): Record<Style, number> { const m = rich(against(id, side), 9000), a = agree(m).att, n: Record<Style, number> = { spread: 0, rush: 0, storm: 0, split: 0, feint: 0 }; for (let i = 0; i < 300; i++) { a.begin(); n[a.style] += 1 / 300; } return n; }

describe('the rivals in a match of a cup', () => {
  it('attack in the way that their team likes', () => {
    const any = styles(null), wolves = styles('wolves'), horses = styles('horses'), rams = styles('rams'), snakes = styles('snakes'); expect(any.rush).toBeLessThan(0.3); expect(wolves.rush).toBeGreaterThan(0.45); expect(horses.spread).toBeGreaterThan(any.spread + 0.15); expect(rams.storm).toBeGreaterThan(0.5); expect(snakes.split + snakes.feint).toBeGreaterThan(0.6);
    for (const t of TEAMS) expect(Math.max(...Object.values(styles(t.id))), `${t.id} can still surprise`).toBeLessThan(0.85);
  });
  it('have that manner on whichever side they are, and the own side does not', () => {
    const m = against('wolves', ATTACK), { manner } = teamOf('wolves'); expect(m.manner(DEFEND)).toBe(manner); expect(m.manner(ATTACK)).toBeNull(); for (const f of m.all) m.swap(f); expect(m.manner(ATTACK)).toBe(manner); expect(m.manner(DEFEND)).toBeNull(); const own = styles('wolves', ATTACK), any = styles(null, ATTACK); expect(Math.abs(own.rush - any.rush)).toBeLessThan(0.12); expect(against(null).manner(ATTACK)).toBeNull();
  });
  it('have one among them who is a step better', () => {
    for (const level of [0, 2, 3]) { const m = against('eagles', DEFEND, 5, level), { star } = teamOf('eagles'), best = rivals(m).find((f) => f.name === star)!; expect(best).toBeDefined(); for (const f of m.people) { const n = Math.min(3, level + Number(f === best)); expect(m.levelOf(f), f.name).toBe(n); expect(m.brains.get(f)!.skill, f.name).toBe(LEVELS[n]); } }
    const m = against(null); for (const f of m.people) expect(m.levelOf(f)).toBe(2);
  });
  it('have the long rifle as often as it is their way', () => {
    const often = (id: TeamId | null): number => { let n = 0; for (let seed = 1; seed <= 40; seed++) if (purseOf(rich(against(id, DEFEND, seed), 9000), ATTACK).sniper) n++; return n / 40; }; expect(often('eagles')).toBe(1); expect(often('rams')).toBeLessThan(0.3); expect(often('wolves')).toBeLessThan(0.35); expect(often(null)).toBeGreaterThan(0.6);
  });
  it('try it with little money when they are bold, and wait when they are patient', () => {
    const often = (id: TeamId): number => { let n = 0; for (let seed = 1; seed <= 60; seed++) { const m = rich(against(id, DEFEND, seed), 2300); m.siege!.losses = [1, 1]; if (purseOf(m, ATTACK).plan === 'force') n++; } return n / 60; }; expect(often('falcons')).toBeGreaterThan(often('leopards') + 0.25);
  });
  it('carry the guns that they like, now and then', () => {
    const bought = (id: TeamId | null, side: number): string[] => { const l: string[] = []; for (let seed = 1; seed <= 14; seed++) { const m = rich(against(id, side, seed), 8000); m.asleep = false; for (let i = 0; i < BOMB.ready * 64 - 10; i++) m.tick(STILL); l.push(...team(m, 3 - side).filter((f) => f !== m.me).map((f) => gun(f) ?? '')); } return l; };
    for (const side of [ATTACK, DEFEND]) { const likes = teamOf('rams').manner.wishes, share = (l: string[]): number => l.filter((g) => likes.includes(g)).length / l.length, rams = bought('rams', side), any = bought(null, side); expect(rams).not.toContain(''); expect(share(rams), `side ${3 - side}`).toBeGreaterThan(0.18); expect(share(rams)).toBeLessThan(0.65); expect(share(any)).toBeLessThan(0.1); expect(rams.filter((g) => weapon(g).class === 'rifle').length / rams.length).toBeGreaterThan(0.3); }
  });
});

describe('a gun that somebody would rather have', () => {
  const p = (t: number, money: number): ReturnType<typeof pocketsOf> => { const m = rich(against(null, t), money); return pocketsOf(m.me); };
  it('is bought before the usual rifle, and what is needed beside it as well', () => { const l = basket(p(DEFEND, 8000), 'full', { wish: 'nar' }); expect(l[0]).toBe('nar'); expect(l).toContain('helmet'); expect(l).not.toContain('sunqar'); expect(basket(p(DEFEND, 8000), 'full')[0]).toBe('sunqar'); });
  it('is left where there is not enough money for a vest beside it, in a round of saving, and where it is not sold to this side', () => { const { price } = weapon('nar'); expect(basket(p(DEFEND, price + 300), 'force', { wish: 'nar' })).not.toContain('nar'); expect(basket(p(DEFEND, 8000), 'eco', { wish: 'nar' })).not.toContain('nar'); const l = basket(p(DEFEND, 8000), 'full', { wish: 'ara' }); expect(l).not.toContain('ara'); expect(l[0]).toBe('sunqar'); });
  it('gives way to the long rifle', () => { expect(basket(p(DEFEND, 9000), 'full', { wish: 'nar', sniper: true })[0]).toBe('naizagai'); });
});
