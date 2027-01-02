import { describe, expect, it } from 'vitest';
import { botWears, dressable, FINISHES } from '../Game/finery.ts';
import { Match } from '../Game/match.ts';
import { Practice } from '../Game/practice.ts';
import { ATTACK, DEFEND } from '../Game/siege.ts';
import { B } from '../Input/buttons.ts';
import { loadMap } from '../Maps/registry.ts';
import { covered, FINISH_LOOKS } from '../Models/finishes.ts';
import { weaponModel } from '../Models/weapons/index.ts';
import { v3 } from '../Physics/vec.ts';
import { carried, dress, inHand, insert, newArms, type ArmsState } from '../Weapons/arms.ts';
import { weapon, WEAPONS } from '../Weapons/defs.ts';
import { Pilot } from './pilot.ts';
import { Room } from './hall.ts';

/** A pencil that draws nothing, but remembers the colours that it was given. */
const pencil = (): { g: CanvasRenderingContext2D; used: Set<unknown> } => { const used = new Set<unknown>(); return { used, g: new Proxy({}, { get: () => () => {}, set: (_, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') used.add(v); return true; } }) as CanvasRenderingContext2D }; };
const skins = (a: ArmsState): Record<string, string | null | undefined> => Object.fromEntries(a.items.map((i) => [i.w.id, i.skin]));
const ids = WEAPONS.map((w) => w.id).filter(dressable), COMMAND = { buttons: 0, pressed: 0, yaw: 90, pitch: 0, select: null };
const OPEN = v3(-350, -1300, 0);

describe('the ornaments of weapons', () => {
  it('have a drawing for every one that can be earned, and no other', () => { expect(Object.keys(FINISH_LOOKS).sort()).toEqual(FINISHES.map((f) => f.id).sort()); });
  it.each(Object.entries(FINISH_LOOKS))('%s is drawn with its own colours only, and needs all of them', (_, f) => {
    const p = pencil(), inks = Object.fromEntries(Object.entries(f.inks).map(([k, [ink]]) => [k, `${k}: ${ink}`])); f.draw(p.g, inks); p.used.delete('transparent'); expect([...p.used].sort()).toEqual(Object.values(inks).sort());
    expect(f.size).toBeGreaterThan(3); expect(f.size).toBeLessThan(20); expect(f.rough).toBeGreaterThan(0.05); expect(f.rough).toBeLessThan(0.95); for (const [ink, metal] of Object.values(f.inks)) { expect(ink).toMatch(/^(#[0-9a-f]{6}|rgba\()/); if (metal !== null) { expect(metal).toBeGreaterThanOrEqual(0); expect(metal).toBeLessThanOrEqual(1); } }
  });
  it.each(ids)('covers a good part of %s, but leaves bare steel somewhere', (id) => {
    const on = covered(id); let all = 0, dressed = 0; for (const [name, { kit: k }] of weaponModel(id, 0).parts) { if (['shell', 'flame', 'round'].includes(name)) continue; for (let t = 0; t < k.idx.length; t += 3) { const [a, b, c] = [k.idx[t]! * 3, k.idx[t + 1]! * 3, k.idx[t + 2]! * 3], p = k.pos, u = v3(p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!), w = v3(p[c]! - p[a]!, p[c + 1]! - p[a + 1]!, p[c + 2]! - p[a + 2]!), s = Math.hypot(u.y * w.z - u.z * w.y, u.z * w.x - u.x * w.z, u.x * w.y - u.y * w.x); all += s; if (on.includes(k.coats[k.which[k.idx[t]!]!]!.mat)) dressed += s; } }
    expect(dressed / all).toBeGreaterThan(0.38); expect(dressed / all).toBeLessThan(0.97);
  });
});

describe('who wears what', () => {
  it('gives a weapon the finish of whoever gets it first, and only once', () => {
    const a = newArms(['qasqyr', 'tulki', 'qanjar', 'he'].map(weapon)), wears = { qasqyr: 'dala', qanjar: 'ot' }; dress(a, wears); expect(skins(a)).toEqual({ qasqyr: 'dala', tulki: null, qanjar: 'ot', he: null }); insert(a, { ...carried(weapon('tulki')), skin: 'barys' }); insert(a, { ...carried(weapon('qasqyr')), skin: null }); dress(a, wears); expect(skins(a), 'what somebody has found stays as it is').toEqual({ qasqyr: null, tulki: 'barys', qanjar: 'ot', he: null });
  });
  it('changes what one has at once when one chooses something else, but not what one has found', () => { const a = newArms(['qasqyr', 'tulki', 'qanjar'].map(weapon)), was = { qasqyr: 'dala', tulki: 'ot' }; dress(a, was); insert(a, { ...carried(weapon('tulki')), skin: 'barys' }); dress(a, { qasqyr: 'kilem', tulki: 'kumis', qanjar: 'kumis' }, was); expect(skins(a)).toEqual({ qasqyr: 'kilem', tulki: 'barys', qanjar: 'kumis' }); });
  it('lets some bots wear one on all their guns, always the same', () => {
    const all = Array.from({ length: 600 }, (_, i) => botWears(1000 + i * 7919)), some = all.filter((w) => Object.keys(w).length); expect(some.length / all.length).toBeGreaterThan(0.25); expect(some.length / all.length).toBeLessThan(0.6); expect(botWears(1000)).toEqual(all[0]); const seen = new Set<string>(); for (const w of some) { const l = new Set(Object.values(w)); expect(l.size).toBe(1); for (const f of l) seen.add(f); expect(Object.keys(w).sort()).toEqual([...ids].sort()); } expect(seen.size).toBeGreaterThan(6); for (const f of seen) expect(FINISHES.some((x) => x.id === f)).toBe(true);
  });

  it('dresses the player and the bots of a match from the beginning, and after every purchase', () => {
    const p = new Pilot({ bots: 9, goal: 13 }), { me } = p.m; p.m.wears = { tulki: 'dala', qasqyr: 'ot', qanjar: 'kumis' }; expect(skins(me.arms)).toEqual({ tulki: 'dala', qanjar: 'kumis' }); me.money = 9000; expect(p.m.buy(me, 'qasqyr')).toBe(true); p.tick(); expect(me.arms.items.find((i) => i.w.id === 'qasqyr')!.skin).toBe('ot');
    for (const f of p.m.people) { expect(f.wears).toEqual(botWears(f.id)); for (const i of f.arms.items) expect(i.skin).toBe(f.wears[i.w.id] ?? null); }
  });
  it('leaves it on the weapon when it is laid down and taken by somebody else', () => {
    const p = new Pilot({ bots: 9, goal: 13 }).go(), { me } = p.m, mate = p.side(ATTACK).find((f) => f !== me)!; p.m.wears = { qasqyr: 'ot' }; mate.wears = { qasqyr: 'dala' }; p.s.bomb.by = mate; insert(me.arms, carried(weapon('qasqyr')), true); p.put(me, OPEN).put(mate, v3(-350, -900, 0)).wait(1.5); p.yaw = 90; p.tick(B.DROP).tick(); const t = p.m.loot.things[0]!; expect(t.skin).toBe('ot'); p.wait(0.3); p.put(mate, t.p).wait(0.6); expect(mate.arms.items.find((i) => i.w.id === 'qasqyr')!.skin).toBe('ot');
  });
  it('shows the one of the giver on a gun that somebody has bought for a mate', () => { const p = new Pilot({ bots: 9, goal: 13 }), { me } = p.m, mate = p.side(ATTACK).find((f) => f !== me)!; p.m.wears = { qasqyr: 'kilem' }; me.money = 9000; p.wait(0.5); p.put(mate, v3(me.player.pos.x + 90, me.player.pos.y, me.player.pos.z)); expect(p.m.gift(me, mate, 'qasqyr')).toBe(true); expect(p.m.loot.things.find((t) => t.w?.id === 'qasqyr')!.skin).toBe('kilem'); });
  it('keeps it through the rounds, and gives the own one again to what one has anew', () => {
    const p = new Pilot({ bots: 9, goal: 13 }).go(), { me } = p.m; p.m.wears = { tulki: 'dala', sunqar: 'ot' }; insert(me.arms, { ...carried(weapon('sunqar')), skin: 'barys' }, true); p.fell(...p.side(DEFEND)).wait(12); expect(p.s.round).toBe(2); expect(skins(me.arms)).toMatchObject({ tulki: 'dala', sunqar: 'barys' });
  });
  it('dresses the weapons of the practice and of the other modes as well', () => {
    const s = new Practice(loadMap('sarai'), ['qasqyr', 'tulki', 'qanjar']); s.wears = { qasqyr: 'dala', sunqar: 'ot' }; expect(inHand(s.arms).skin).toBe('dala'); s.give('sunqar'); s.tick(COMMAND); expect(inHand(s.arms).skin).toBe('ot'); s.restart(); s.tick(COMMAND); expect(inHand(s.arms).skin).toBe('ot');
    const m = new Match(loadMap('sarai'), ['qasqyr', 'tulki', 'qanjar'], { mode: 'race', bots: 1, level: 1, goal: 1 }); m.wears = Object.fromEntries(ids.map((id) => [id, 'aspan'])); m.tick(COMMAND); expect(inHand(m.arms).skin).toBe('aspan'); m.me.kills = 3; m.tick(COMMAND); expect(inHand(m.arms).skin).toBe('aspan');
  });

  it('is seen by friends in a room, in the hands and on the ground', () => {
    const r = new Room(), a = r.add('aaa', 'Алия', { mode: 'bomb', bots: 8, goal: 4 }), b = r.add('bbb', 'Болат'); a.m.wears = { tulki: 'ot', qasqyr: 'dala' }; a.m.enter(); r.wait(0.6); b.m.enter(); r.wait(0.6); const she = b.who('Алия'); expect(inHand(a.m.me.arms).w.id).toBe('tulki'); expect(inHand(she.arms).skin).toBe('ot');
    for (const f of a.m.people) if (a.m.bot(f)) expect(inHand(b.m.all.find((o) => o.id === f.id)!.arms).skin, f.name).toBe(inHand(f.arms).skin);
    insert(a.m.me.arms, { ...carried(weapon('qasqyr')), skin: 'kumis' }, true); r.wait(0.4); expect(inHand(she.arms).w.id).toBe('qasqyr'); expect(inHand(she.arms).skin).toBe('kumis'); a.keys = B.DROP; a.m.siege!.bomb.by = null; r.wait(0.1); a.keys = 0; r.wait(0.1); const there = b.m.loot.things.find((t) => t.w?.id === 'qasqyr'); expect(there?.skin).toBe('kumis');
  });
});
