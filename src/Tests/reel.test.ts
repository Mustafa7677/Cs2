import { describe, expect, it } from 'vitest';
import type { Fighter } from '../Game/fighter.ts';
import { HOW } from '../Game/session.ts';
import { ATTACK, DEFEND } from '../Game/siege.ts';
import { B } from '../Input/buttons.ts';
import { v3 } from '../Physics/vec.ts';
import { AT, BEFORE, lasting, MOST, ROW, type Clip } from '../Replay/reel.ts';
import { weapon } from '../Weapons/defs.ts';
import { Take } from './take.ts';

const from = (c: Clip): number => c.cuts[0]!.from, heroOf = (c: Clip): number => c.cast[c.hero]!.id;

describe('the best moment of a match', () => {
  it('is nothing as long as nobody has brought down anybody, and only the last seconds are remembered', () => { const t = new Take().go().wait(12); expect(t.r.best()).toBeNull(); expect(t.r.held).toBeGreaterThan(2); expect(t.r.held).toBeLessThan(5); });

  it('begins shortly before somebody falls and ends shortly after it', () => {
    const t = new Take().go().wait(3), at = t.m.time; t.fall(t.foes()[0]!, t.m.me).wait(4); const c = t.best;
    expect(heroOf(c)).toBe(t.m.me.id); expect(c.cuts.length).toBe(1); expect(c.falls.map((f) => f.t)).toEqual([at]); expect(from(c)).toBeCloseTo(at - BEFORE, 1); expect(c.cuts[0]!.to).toBeGreaterThan(at + 0.5); expect(c.cuts[0]!.to).toBeLessThan(at + 1.5); expect(c.cuts[0]!.falls).toEqual([at]);
    const f = c.cuts[0]!.frames; expect(f[0]!.t).toBeLessThanOrEqual(from(c) + 0.05); expect(f.at(-1)!.t).toBeGreaterThan(c.cuts[0]!.to - 0.05); expect(f.length).toBeGreaterThan((c.cuts[0]!.to - from(c)) * 60); expect(c.cast.length).toBe(10);
  });

  it('knows where everybody was, where they looked and what they held', () => {
    const t = new Take().go(), { me } = t.m, foe = t.foes()[1]!; t.wait(2); foe.yaw = -35; t.p.yaw = 60; t.p.pitch = 8; t.wait(0.5); const at = t.m.time, was = { ...foe.player.pos }; t.fall(foe, me).wait(2); const c = t.best, f = c.cuts[0]!.frames.find((x) => Math.abs(x.t - at) < 1e-6) ?? c.cuts[0]!.frames.filter((x) => x.t < at).at(-1)!;
    const row = (id: number): Float32Array => { for (let i = 0; i < f.d.length; i += ROW) if (c.cast[f.d[i + AT.who]!]!.id === id) return f.d.subarray(i, i + ROW); throw new Error('not there'); };
    const a = row(foe.id), b = row(me.id); expect(a[AT.x]).toBeCloseTo(was.x, 1); expect(a[AT.y]).toBeCloseTo(was.y, 1); expect(a[AT.z]).toBeCloseTo(was.z, 1); expect(a[AT.yaw]).toBeCloseTo(-35, 1); expect(b[AT.yaw]).toBeCloseTo(60, 1); expect(b[AT.pitch]).toBeCloseTo(8, 1); expect(b[AT.gun]).toBe(weapon(me.arms.items[me.arms.active]!.w.id).n);
  });

  it('shows two who fall soon after one another in one go, and others apart', () => {
    const near = new Take().go().wait(3); near.fall(near.foes()[0]!, near.m.me).wait(1.2).fall(near.foes()[1]!, near.m.me).wait(3); expect(near.best.cuts.length).toBe(1); expect(near.best.cuts[0]!.falls.length).toBe(2);
    const far = new Take().go().wait(3); far.fall(far.foes()[0]!, far.m.me).wait(12).fall(far.foes()[1]!, far.m.me).wait(3); expect(far.best.cuts.length).toBe(2); expect(far.best.falls.length).toBe(2);
  });

  it('is that of the round in which somebody has done most, whenever that was', () => {
    for (const early of [true, false]) {
      const t = new Take({ bots: 9, goal: 6 }).go().wait(3), [a, b] = [t.p.side(ATTACK).find((f) => f !== t.m.me)!, t.p.side(DEFEND)[0]!], many = (): void => { for (const f of t.p.side(ATTACK).slice(0, 4)) t.fall(f, b).wait(1); }, one = (): void => { t.fall(t.p.side(DEFEND)[1]!, a).wait(1); };
      if (early) { many(); t.next(DEFEND); one(); t.next(ATTACK); } else { one(); t.next(ATTACK); many(); t.next(DEFEND); } const c = t.best; expect(heroOf(c)).toBe(b.id); expect(c.falls.length).toBe(4);
    }
  });

  it('does not count who falls before the match, after a round or by the hand of their own side', () => {
    const t = new Take({ bots: 9, warm: true } as never); if (t.m.warm) { t.wait(3).fall(t.foes()[0]!, t.m.me).wait(2); expect(t.r.best()).toBeNull(); }
    const o = new Take().go().wait(3), me = o.m.me; for (const f of o.foes()) if (f !== o.foes()[0]) o.p.fell(f); o.p.fell(o.foes()[0]!); o.wait(0.5); expect(o.m.siege!.done).toBe(true); o.p.side(ATTACK)[1]!.safe = 0; o.m.hurt(o.p.side(ATTACK)[1]!, 500, me, 'chest', weapon('qasqyr'), v3(1, 0, 0)); o.wait(2); expect(o.r.best()).toBeNull();
  });

  it('prefers hits on the head, hard shots, and whoever stands alone against others', () => {
    const one = (act: (t: Take, f: Fighter, by: Fighter) => void): number => { const t = new Take().go().wait(3); act(t, t.foes()[0]!, t.m.me); t.wait(2); return t.best.score; }, plain = one((t, f, by) => t.fall(f, by));
    expect(one((t, f, by) => t.fall(f, by, true))).toBeGreaterThan(plain);
    expect(one((t, f, by) => { f.safe = 0; t.m.emit({ type: 'kill', who: f, by, w: weapon('burkit'), head: false, dir: v3(1, 0, 0), aid: null, how: HOW.BARE }); })).toBeGreaterThan(plain);
    expect(one((t, f, by) => { t.p.fell(...t.p.side(ATTACK).filter((x) => x !== by)); t.fall(f, by); })).toBeGreaterThan(plain);
    // somebody of flesh and blood is worth more than a bot that has done the same
    const bot = new Take().go().wait(3), b = bot.p.side(ATTACK).find((f) => f.kind === 'bot')!; bot.fall(bot.foes()[0]!, b).wait(2); expect(plain).toBeGreaterThan(bot.best.score);
  });

  it('never takes too long, however many have fallen', () => {
    const t = new Take().go().wait(3); for (const f of t.foes()) t.fall(f, t.m.me).wait(6); const c = t.best; expect(c.falls.length).toBe(5); expect(lasting(c.cuts)).toBeLessThanOrEqual(MOST + 0.01); expect(lasting(c.cuts)).toBeGreaterThan(MOST * 0.7); expect(c.cuts.flatMap((x) => x.falls).length).toBe(5);
    for (const x of c.cuts) { expect(x.frames[0]!.t).toBeLessThanOrEqual(x.from + 0.05); expect(x.frames.at(-1)!.t).toBeGreaterThanOrEqual(x.to - 0.05); for (const f of x.falls) { expect(f).toBeGreaterThan(x.from + 0.5); expect(f).toBeLessThan(x.to); } }
  });

  it('without rounds is made of what follows one another soon, in one life', () => {
    const t = new Take({ mode: 'free', bots: 7, goal: 30 } as never).wait(3), me = t.m.me, [a, b, c, d] = t.m.people as [Fighter, Fighter, Fighter, Fighter]; t.fall(a, me).wait(2).fall(b, me).wait(15).fall(c, me).wait(3); expect(t.best.falls.map((f) => f.who)).toEqual([a.id, b.id]);
    t.fall(me, d).wait(5); t.fall(t.m.people[4]!, me).wait(1).fall(t.m.people[5]!, me).wait(1).fall(t.m.people[6]!, me).wait(2); expect(t.best.falls.length).toBe(3);
  });

  it('stops when whoever did it falls themselves', () => { const t = new Take().go().wait(3), me = t.m.me, at = t.m.time; t.fall(t.foes()[0]!, me).wait(0.4); t.fall(me, t.foes()[1]!).wait(3); const c = t.best; expect(heroOf(c)).toBe(me.id); expect(c.cuts[0]!.to).toBeLessThan(at + 0.45); expect(c.cuts[0]!.to).toBeGreaterThan(at + 0.3); });

  it('keeps what everybody did with their hands and every shot', () => {
    const t = new Take().go().wait(3), { me } = t.m, foe = t.foes()[0]!; t.wait(0.5, B.FIRE).fall(foe, me).wait(2); const e = t.best.cuts[0]!.events; expect(e.filter((x) => x.who === me.id && x.e.type === 'shot').length).toBeGreaterThan(0); expect(e.filter((x) => x.who === me.id && x.e.type === 'fire').length).toBeGreaterThan(0); expect(e.filter((x) => x.e.type === 'kill').length).toBe(1);
    for (const x of e) { expect(x.t).toBeGreaterThanOrEqual(from(t.best) - 1e-6); expect(x.t).toBeLessThanOrEqual(t.best.cuts[0]!.to + 1e-6); } expect(e.map((x) => x.t)).toEqual(e.map((x) => x.t).sort((a, b) => a - b));
  });

  it('remembers the smoke that hung in the air', () => {
    const t = new Take().go().wait(1), { me } = t.m, p = me.player.pos; t.m.air.toss(weapon('smoke'), { pos: v3(p.x, p.y, p.z + 60), vel: v3(0, 200, 100) }, me, () => {}); t.wait(8).fall(t.foes()[0]!, me).wait(2); const { flung } = t.best.cuts[0]!; expect(flung.length).toBe(1); expect(flung[0]!.w.id).toBe('smoke'); expect(from(t.best) - flung[0]!.t).toBeGreaterThan(5); expect(flung[0]!.by).toBe(me.id);
  });

  it('takes the last fall of a match although nobody moves any more after it', () => {
    const t = new Take({ mode: 'free', bots: 3, goal: 2 } as never).wait(3), me = t.m.me, [a, b] = t.m.people as [Fighter, Fighter]; t.fall(a, me).wait(1).fall(b, me); expect(t.m.phase).toBe('end'); const at = t.m.time; t.wait(2); const c = t.best; expect(c.falls.length).toBe(2); expect(c.cuts.at(-1)!.to).toBeGreaterThan(at); expect(c.cuts.at(-1)!.to).toBeLessThan(at + 0.35);
  });

  it('forgets everything when another match begins', () => { const t = new Take().go().wait(3); t.fall(t.foes()[0]!, t.m.me).wait(2); expect(t.r.best()).not.toBeNull(); t.m.restart(); t.wait(1); expect(t.r.best()).toBeNull(); });

  it('praises whoever makes the bomb harmless while others still want to stop them', () => {
    const t = new Take().go().wait(3), d = t.foes()[0]!; t.m.emit({ type: 'bomb', what: 'defused', who: d, p: v3(), site: 'A' }); t.wait(2); const c = t.best; expect(heroOf(c)).toBe(d.id); expect(c.falls[0]!.what).toBe('defused');
  });
  it('knows whether there is anything to show without making it', () => { const t = new Take().go().wait(3); expect(t.r.any).toBe(false); t.fall(t.foes()[0]!, t.m.me).wait(0.2); expect(t.r.any).toBe(true); t.wait(2); expect(t.r.best()).not.toBeNull(); expect(t.r.any).toBe(true); t.m.restart(); expect(t.r.any).toBe(false); });
});
