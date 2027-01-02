import { describe, expect, it } from 'vitest';
import { DT } from '../Config/index.ts';
import type { Fighter } from '../Game/fighter.ts';
import type { GameEvent } from '../Game/session.ts';
import { B } from '../Input/buttons.ts';
import { angleDelta, dist, v3, type V3 } from '../Physics/vec.ts';
import { Film } from '../Replay/film.ts';
import { AT, lasting, Reel, ROW } from '../Replay/reel.ts';
import { inHand } from '../Weapons/arms.ts';
import { weapon } from '../Weapons/defs.ts';
import { Room } from './hall.ts';
import { Take } from './take.ts';

/** Shows a film from its beginning to its end, as a page with so many pictures a second would. */
function run(f: Film, look: (f: Film, sec: number) => void = () => {}, rate = 60): { sec: number; log: GameEvent[] } { const log: GameEvent[] = []; f.emit = (e) => log.push(e); let n = 0; while (!f.over && n < rate * 40) { f.advance(1 / rate, () => {}); n++; look(f, n / rate); } return { sec: n / rate, log }; }
const film = (t: Take): Film => new Film(t.best, t.m.arena), one = (): Take => { const t = new Take().go().wait(3); return t.fall(t.foes()[0]!, t.m.me).wait(3); };
const kills = (l: readonly GameEvent[]): Extract<GameEvent, { type: 'kill' }>[] => l.filter((e) => e.type === 'kill') as never;

describe('the film of a moment', () => {
  it('shows all that has been kept and takes as long as it says', () => {
    const t = new Take().go().wait(3); t.fall(t.foes()[0]!, t.m.me).wait(12).fall(t.foes()[1]!, t.m.me).wait(3); const f = film(t), seen = new Set<number>(), { sec } = run(f, (x) => seen.add(x.scene)); expect([...seen]).toEqual([0, 1]); expect(f.over).toBe(true); expect(f.lasts).toBeCloseTo(lasting(t.best.cuts), 5); expect(Math.abs(sec - f.lasts)).toBeLessThan(0.12);
    for (const rate of [20, 144]) expect(Math.abs(run(film(t), () => {}, rate).sec - f.lasts), `${rate}`).toBeLessThan(0.15);
  });

  it('brings everybody back to where they were, with what they held', () => {
    const t = new Take().go(), foe = t.foes()[2]!; t.wait(2); foe.yaw = 25; t.p.yaw = 70; t.wait(0.3); const was = t.m.all.map((x) => ({ id: x.id, name: x.name, p: { ...x.player.pos }, yaw: x.yaw, w: inHand(x.arms).w.id, team: x.team, look: x.look })); t.fall(foe, t.m.me).wait(2); const f = film(t), at = t.best.falls[0]!.t; while (f.now < at - 0.05) f.advance(0.01, () => {});
    expect(f.people.length).toBe(10); for (const o of was) { const x = f.people.find((y) => y.id === o.id)!; expect(dist(x.player.pos, o.p), o.name).toBeLessThan(2); expect(x.name).toBe(o.name); expect(x.team).toBe(o.team); expect(x.look).toBe(o.look); expect(inHand(x.arms).w.id).toBe(o.w); expect(x.dead).toBe(0); }
    expect(f.hero.id).toBe(t.m.me.id); expect(f.hero).not.toBe(t.m.me); expect(f.hero.kind).not.toBe('me'); expect(f.people).toContain(f.hero); expect(f.player).toBe(f.hero.player); expect(f.arms).toBe(f.hero.arms); expect(f.people.find((x) => x.id === foe.id)!.yaw).toBeCloseTo(25, 0);
  });

  it('moves everybody through the same places as in the match', () => {
    const t = new Take().go().wait(2), walker = t.foes()[1]!, me = t.m.me, way: V3[] = []; for (let i = 0; i < 200; i++) { walker.player.pos.x += 1.5; t.wait(DT); way.push({ ...walker.player.pos }); if (i === 120) t.fall(t.foes()[0]!, me); } t.wait(1);
    const f = film(t); let worst = 0, n = 0; run(f, (x) => { const p = x.people.find((y) => y.id === walker.id)!.player.pos; worst = Math.max(worst, Math.min(...way.map((w) => dist(w, p)))); n++; }); expect(n).toBeGreaterThan(50); expect(worst).toBeLessThan(0.5);
  });

  it('lets them fire, load and fall again, each once and in order', () => {
    const t = new Take().go().wait(3), { me } = t.m, foe = t.foes()[0]!; t.wait(0.5, B.FIRE).fall(foe, me, true).wait(0.3).wait(0.3, B.RELOAD).wait(2); const f = film(t), c = t.best.cuts[0]!; const { log } = run(f), by = (type: string): GameEvent[] => log.filter((e) => e.type === 'person' && e.who === f.hero && e.e.type === type);
    for (const type of ['shot', 'fire', 'reload']) expect(by(type).length, type).toBe(c.events.filter((x) => x.who === me.id && x.e.type === type).length); expect(by('shot').length).toBeGreaterThan(0); expect(by('reload').length).toBe(1);
    const [k, ...more] = kills(log); expect(more).toEqual([]); expect(k!.who.id).toBe(foe.id); expect(k!.who).not.toBe(foe); expect(k!.by).toBe(f.hero); expect(k!.head).toBe(true); expect(f.people).toContain(k!.who); expect(k!.who.dead).toBeGreaterThan(0); expect(f.hero.dead).toBe(0); expect(f.fallen).toBe(1);
  });

  it('goes slowly where somebody falls and at its own pace elsewhere', () => { const t = one(), at = t.best.falls[0]!.t, f = film(t); let there = 1, before = 0; run(f, (x) => { if (Math.abs(x.now - at) < 0.08) there = Math.min(there, x.pace); if (x.now < at - 0.6) before = x.pace; }); expect(there).toBeLessThan(0.45); expect(before).toBe(1); });

  it('is dark where it begins and ends and where it goes to another place', () => { const t = new Take().go().wait(3); t.fall(t.foes()[0]!, t.m.me).wait(12).fall(t.foes()[1]!, t.m.me).wait(3); const f = film(t), l: { d: number; s: number }[] = []; expect(f.dusk).toBe(1); run(f, (x) => l.push({ d: x.dusk, s: x.scene })); const change = l.findIndex((x) => x.s === 1); expect(l[change]!.d).toBeGreaterThan(0.6); expect(l[change - 1]!.d).toBeGreaterThan(0.6); expect(l.at(-1)!.d).toBeGreaterThan(0.8); expect(l.filter((x) => x.d === 0).length).toBeGreaterThan(l.length * 0.6); });

  it('has the smoke that hung there, and bullets and blasts tear it again', () => {
    const t = new Take().go().wait(1), { me } = t.m, p = me.player.pos; t.m.air.toss(weapon('smoke'), { pos: v3(p.x, p.y, p.z + 60), vel: v3(0, 200, 100) }, me, () => {}); t.wait(8).fall(t.foes()[0]!, me).wait(2); const real = t.m.air.clouds, f = film(t); f.advance(0.1, () => {}); expect(f.air.clouds.length).toBe(1); expect(f.air).not.toBe(t.m.air); expect(t.m.air.clouds).toBe(real);
    const a = f.air.clouds[0]!, c = { x: a.pos.x, y: a.pos.y, z: a.pos.z + 30 }; expect(a.at(c.x, c.y, c.z)).toBeGreaterThan(0.5);
  });

  it('throws again what was thrown while it was filmed, and is heard', () => {
    const t = new Take().go().wait(3), { me } = t.m, p = me.player.pos; t.m.air.toss(weapon('he'), { pos: v3(p.x, p.y, p.z + 60), vel: v3(0, 300, 200) }, me, () => {}); t.wait(1).fall(t.foes()[0]!, me).wait(2); const f = film(t); let flew = false; const { log } = run(f, (x) => { flew ||= x.air.shells.length > 0; }); expect(flew).toBe(true); expect(log.some((e) => e.type === 'burst' && e.w.id === 'he' && e.by === f.hero)).toBe(true); expect(log.some((e) => e.type === 'bounce')).toBe(true);
  });

  it('leaves the match alone', () => {
    const t = one(), all = t.m.all.map((x) => ({ x, p: { ...x.player.pos }, dead: x.dead, life: x.life, hp: x.hp })), n = t.p.log.length, panes = t.m.arena.broken; run(film(t)); for (const o of all) { expect(o.x.player.pos).toEqual(o.p); expect(o.x.dead).toBe(o.dead); expect(o.x.life).toBe(o.life); expect(o.x.hp).toBe(o.hp); } expect(t.p.log.length).toBe(n); expect(t.m.arena.broken).toBe(panes);
  });

  it('lets somebody who comes back in the midst of it begin a new life', () => {
    const t = new Take({ mode: 'free', bots: 5, goal: 30 } as never).wait(3), me = t.m.me, [a, b] = t.m.people as [Fighter, Fighter]; t.fall(a, me).wait(2.9).fall(b, me).wait(2); const f = film(t); const lives = new Set<number>(); run(f, (x) => { const o = x.people.find((y) => y.id === a.id); if (o) lives.add(o.life); }); expect(lives.size).toBe(2);
  });

  it('has everything else that is asked of a session', () => { const f = film(one()); expect(f.dummies).toEqual([]); expect(f.marks()).toEqual([]); expect(f.drops).toBe(false); expect(f.look).toBe(f.hero.look); f.tick(); f.give(); f.restart(); expect(f.scene).toBe(0); });

  it('ends at once when the page has slept', () => { const f = film(one()); f.advance(30, () => {}); expect(f.over).toBe(true); });

  it('knows of everybody who belongs to a cut, and nobody else', () => { const t = one(), c = t.best.cuts[0]!, d = c.frames[0]!.d; expect(d.length / ROW).toBe(10); expect(new Set(Array.from({ length: 10 }, (_, i) => d[i * ROW + AT.who])).size).toBe(10); });

  it('has the bomb where it lay, hands that work on it, and its light that goes out', () => {
    const t = new Take({ bots: 9, mode: 'bomb' } as never).go().wait(1), s = t.m.siege!, d = t.foes()[0]!, p = v3(d.player.pos.x + 30, d.player.pos.y, d.player.pos.z); t.lay(p).wait(1); d.works = true; t.m.emit({ type: 'bomb', what: 'defusing', who: d, p, site: 'A' }); t.wait(3, 0, () => { d.works = true; }); t.m.emit({ type: 'bomb', what: 'defused', who: d, p, site: 'A' }); s.cause = 'defused'; t.wait(0.5);
    const f = film(t); expect(f.hero.id).toBe(d.id); expect(f.hero.works).toBe(true); expect(f.laid).toMatchObject({ x: p.x, y: p.y, z: p.z, dead: false }); const { log } = run(f); expect(log.filter((e) => e.type === 'bomb' && e.what === 'defused' && e.who === f.hero)).toHaveLength(1); expect(f.laid!.dead).toBe(true); expect(f.fallen).toBe(1);
  });
  it('has no bomb where none lay', () => { const t = one(), f = film(t); expect(f.laid).toBeNull(); expect(f.people.some((x) => x.works)).toBe(false); });

  it('is made on every page of a room, and there each sees the same person do it', () => {
    const r = new Room(), a = r.add('aaa', 'Алия', { bots: 0 }), b = r.add('bbb', 'Болат'); a.m.enter(); r.wait(0.6); b.m.enter(); r.wait(0.6); a.put(-350, -1640, 0.1); b.put(-350, -1380, 0.1, -90);
    const reels = [a, b].map((p) => { const reel = new Reel(p.m), { emit } = p.m; p.m.emit = (e) => { reel.on(e); emit(e); }; return reel; }), each = (): void => reels.forEach((x) => x.sample()); r.wait(1.6, each); a.m.me.safe = b.m.me.safe = 0; r.wait(0.4, each);
    b.at(b.who('Алия')); b.keys = B.FIRE; r.wait(1, () => { if (b.who('Алия').dead > 0) b.keys = 0; each(); }); b.keys = 0; r.wait(2, each);
    for (const [i, p] of [a, b].entries()) {
      const clip = reels[i]!.best()!, f = new Film(clip, p.m.arena); expect(f.hero.name).toBe('Болат'); expect(Math.hypot(f.hero.player.pos.x + 350, f.hero.player.pos.y + 1380)).toBeLessThan(3); expect(Math.abs(angleDelta(f.hero.yaw, -90))).toBeLessThan(6); const { log } = run(f); expect(f.fallen).toBe(1);
      const shots = log.filter((e) => e.type === 'person' && e.who === f.hero && e.e.type === 'shot').length; expect(shots).toBeGreaterThan(0); expect(log.filter((e) => e.type === 'kill').map((e) => [e.who.name, e.by?.name])).toEqual([['Алия', 'Болат']]);
    }
  });
});
