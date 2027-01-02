import { describe, expect, it } from 'vitest';
import { DT } from '../Config/index.ts';
import { Arena } from '../Game/arena.ts';
import { careerOf, levelOf, MEDALS, medalsOf, newCareer, TASKS, tasksOf, today, Trials, trialOf, type Career, type Prize } from '../Game/career.ts';
import { Drill, drillOf, DRILLS, findStand, gradeOf, READY, REST, standOf, type DrillId, type Target } from '../Game/drill.ts';
import type { GameEvent } from '../Game/session.ts';
import { Chronicle } from '../Client/chronicle.ts';
import { B } from '../Input/buttons.ts';
import { loadMap, MAP_IDS } from '../Maps/registry.ts';
import { dist, v3, vecToAngles, wrap180, type V3 } from '../Physics/vec.ts';
import { eyePos } from '../Player/moveState.ts';
import { recoilAt, weapon } from '../Weapons/defs.ts';
import { cuesOf } from '../Audio/cues.ts';
import { make } from '../Audio/bank.ts';
import { navOf } from './helpers.ts';

const angleDiff = (a: number, b: number): number => wrap180(a - b), arenas = new Map<string, Arena>(), arena = (id: string): Arena => { let a = arenas.get(id); if (!a) arenas.set(id, (a = new Arena(loadMap(id)))); return a; };
/** Somebody who stands there and aims as well as the check wants it. */
class Hand {
  readonly d: Drill; readonly log: GameEvent[] = []; yaw: number; pitch = 0; private was = 0;
  constructor(id: DrillId, town = 'sarai', seed = 5, at = standOf(town)!) { this.d = new Drill(arena(town), id, at, seed); this.d.emit = (e) => this.log.push(e); this.yaw = this.d.spawnYaw; }
  tick(buttons = 0): this { this.d.tick({ buttons, pressed: buttons & ~this.was, yaw: this.yaw, pitch: this.pitch, select: null }); this.was = buttons; return this; }
  wait(sec: number, buttons = 0): this { for (let i = 0; i < Math.round(sec / DT); i++) this.tick(buttons); return this; }
  /** Begins it, as somebody who has read what it is about, and waits until the first target may come. */
  go(): this { if (this.d.state === 'wait') this.tick(B.FIRE).tick(); for (let i = 0; i < 400 && this.d.state === 'ready'; i++) this.tick(); return this; }
  look(p: V3): this { const e = eyePos(this.d.player), a = vecToAngles(v3(p.x - e.x, p.y - e.y, p.z - e.z)); this.yaw = a.yaw; this.pitch = a.pitch; return this; }
  /** The same, but the hand pulls against the recoil. */
  steady(p: V3): this { this.look(p); const r: [number, number] = [0, 0]; recoilAt(this.d.arms.items[0]!.w, this.d.arms.spray, r); this.pitch += r[0]; this.yaw -= r[1]; return this; }
  /** One press of the trigger, aimed at this point. */
  shot(p?: V3): this { if (p) this.look(p); return this.tick(B.FIRE).tick(); }
  /** Waits until the gun can fire again. */
  rest(): this { for (let i = 0; i < 200 && (this.d.arms.wait > 0 || this.d.arms.phase !== 'ready'); i++) this.tick(); return this; }
  /** Waits for its end. */
  end(): this { while (this.d.state === 'run') this.tick(); return this; }
  get up(): Target[] { return this.d.targets.filter((t) => t.up); }
  of(what: string): Extract<GameEvent, { type: 'drill' }>[] { return this.log.filter((e): e is Extract<GameEvent, { type: 'drill' }> => e.type === 'drill' && e.what === what); }
}
const AWAY = v3(0, 0, 4000), head = (d: Drill): V3 => { const q = d.dummies.find((x) => x.state === 'up' || x.state === 'rising')!; return v3(q.pos.x + 0.4, q.pos.y, q.pos.z + 65); }, belly = (d: Drill): V3 => { const h = head(d); return v3(h.x, h.y, h.z - 28); };

describe('the exercises for the aim', () => {
  it('show a finger on glass larger discs and a larger lure, and scarecrows as large as people always are', () => {
    const of = (id: DrillId, finger: boolean): Drill => new Drill(arena('sarai'), id, standOf('sarai')!, 5, undefined, finger), run = (d: Drill): Drill => { const c = { buttons: 0, pressed: 0, yaw: d.spawnYaw, pitch: 0, select: null }; d.tick({ ...c, buttons: B.FIRE, pressed: B.FIRE }); for (let i = 0; i < 4000 && !d.targets.some((t) => t.up); i++) d.tick(c); return d; };
    for (const id of DRILLS) { const { r, what } = drillOf(id); if (what === 'straw') { expect(of(id, true).r).toBe(r); continue; } expect(of(id, false).r).toBe(r); expect(of(id, true).r).toBeGreaterThan(r * 1.35); for (const finger of [false, true]) { const d = run(of(id, finger)); expect(d.targets.find((t) => t.up)!.r).toBe(d.r); } }
  });
  it('are six, each with a gun of the game, grades that rise, and words in three languages', () => {
    expect(DRILLS).toHaveLength(6); for (const id of DRILLS) { const d = drillOf(id), [a, b, c] = d.grades; expect(weapon(d.gun).grenade, id).toBeFalsy(); expect(a! < b! && b! < c!, id).toBe(true); for (const t of [d.name, d.line, d.rule]) for (const w of [t.kk, t.ru, t.en]) expect(w.length, id).toBeGreaterThan(3); for (const t of [d.name, d.line, d.rule]) { expect(t.en).not.toMatch(/[а-яё]/i); expect(t.ru).not.toMatch(/[әғқңөұүһі]/i); expect(t.kk).not.toMatch(/[a-z]/i); } expect(d.name.kk.length, id).toBeLessThan(15); }
  });
  it('tell how well it went: by grades, which ask for less where one aims with a finger', () => { const [a, b, c] = drillOf('zhamby').grades; expect([0, a! - 1, a!, b!, c!, 9999].map((n) => gradeOf('zhamby', n))).toEqual([0, 0, 1, 2, 3, 3]); expect([a! / 2, c! / 2].map((n) => gradeOf('zhamby', n, true))).toEqual([1, 3]); });
  it('begin after a moment in which nothing can be hit or missed', () => {
    const h = new Hand('zhamby').tick(B.FIRE); expect(h.d.state).toBe('ready'); h.wait(READY - 0.1, 0); h.shot(AWAY); expect([h.d.state, h.up.length, h.d.shots, h.d.points]).toEqual(['ready', 0, 0, 0]); h.wait(0.2); expect([h.d.state, h.up.length]).toEqual(['run', 1]); expect(h.of('count').map((e) => e.n)).toEqual([3, 2, 1]); expect(h.of('go')).toHaveLength(1);
  });
  it('hold the player in the place from which all of it is seen', () => { const h = new Hand('zhamby'), e = eyePos(h.d.player); h.wait(4, B.FWD | B.JUMP | B.DUCK); expect(dist(e, eyePos(h.d.player))).toBeLessThan(0.2); });
  it('can be passed anywhere: every target stands free, in sight and where it belongs', () => {
    for (const town of MAP_IDS) for (const id of DRILLS) { const h = new Hand(id, town, 11).go(), def = drillOf(id), e = eyePos(h.d.player); let n = 0; for (let i = 0; i < 200 && h.d.state === 'run'; i++) {
      for (const t of h.up) { n++; const a = vecToAngles(v3(t.pos.x - e.x, t.pos.y - e.y, t.pos.z - e.z)), d = Math.hypot(t.pos.x - e.x, t.pos.y - e.y); expect(h.d.world.visible(e, t.pos), `${town} ${id}: in sight`).toBe(true); expect(Math.abs(angleDiff(a.yaw, h.d.spawnYaw)), `${town} ${id}: aside`).toBeLessThan(def.span + 1); expect(d, `${town} ${id}: far`).toBeGreaterThan(def.near - 2); expect(d, `${town} ${id}: far`).toBeLessThan(def.far + 2); }
      if (id === 'heads') { n++; const p = head(h.d); expect(h.d.world.visible(e, p), `${town} ${id}: head in sight`).toBe(true); expect(h.d.world.visible(e, belly(h.d)), `${town} ${id}: body in sight`).toBe(true); h.rest().wait(0.25); if (h.d.state === 'run') h.shot(head(h.d)); } else if (id === 'volley') { n++; expect(h.d.world.visible(e, belly(h.d)), `${town} ${id}`).toBe(true); h.look(belly(h.d)).wait(1, B.FIRE); } else if (id === 'lure') h.wait(0.5); else { const t = h.up[0]; if (t) h.rest().shot(t.pos); else h.wait(0.2); }
    } expect(n, `${town} ${id}`).toBeGreaterThan(id === 'volley' ? 3 : 9); }
  });
});

describe('an exercise that has been chosen', () => {
  it('waits until the player has read what it is about, and begins when they fire', () => { const h = new Hand('zhamby'); expect(h.d.state).toBe('wait'); h.wait(6); expect([h.d.state, h.up.length, h.d.left]).toEqual(['wait', 0, null]); expect(h.of('count')).toHaveLength(0); h.tick(B.FIRE); expect(h.d.state).toBe('ready'); h.wait(READY + 0.1, B.FIRE); expect([h.d.state, h.d.shots], 'the press that began it is no shot').toEqual(['run', 0]); });
  it('lets somebody look through all of them before they begin one', () => { const h = new Hand('zhamby'), seen = [h.d.id]; for (let i = 1; i < DRILLS.length; i++) { h.tick(B.USE).tick(); expect(h.d.state).toBe('wait'); expect(h.d.arms.items[0]!.w.id).toBe(h.d.def.gun); seen.push(h.d.id); } expect(seen).toEqual(DRILLS); });
  it('finds itself a place in a town that nobody has looked at yet, and soon enough', () => {
    const a = arena('sarai'), nav = navOf('sarai'), t = performance.now(), s = findStand(a.world, nav)!, took = performance.now() - t; expect(s).not.toBeNull(); expect(took).toBeLessThan(2500); for (const id of DRILLS) { const h = new Hand(id, 'sarai', 5, s).go(); let n = 0; for (let i = 0; i < 12 && h.d.state === 'run'; i++) { h.wait(0.4); n += h.up.length || h.d.dummies.some((d) => !d.away) ? 1 : 0; if (h.up[0] && id !== 'lure') h.rest().shot(h.up[0]!.pos); } expect(n, id).toBeGreaterThan(id === 'blink' ? 1 : 8); }
  });
});

describe('one target after another', () => {
  it('brings the next one as soon as one is down, in another direction', () => {
    const h = new Hand('zhamby').go(), e = eyePos(h.d.player); for (let i = 0; i < 20; i++) { expect(h.up).toHaveLength(1); const was = h.up[0]!; h.rest().shot(was.pos); expect(h.up).toHaveLength(1); const now = h.up[0]!; expect(now).not.toBe(was); const dir = (p: V3): V3 => { const l = dist(p, e); return v3((p.x - e.x) / l, (p.y - e.y) / l, (p.z - e.z) / l); }, a = dir(was.pos), b = dir(now.pos); expect((Math.acos(a.x * b.x + a.y * b.y + a.z * b.z) * 180) / Math.PI).toBeGreaterThan(6.9); }
    expect([h.d.shots, h.d.hits]).toEqual([20, 20]); expect(h.of('down')).toHaveLength(20); expect(h.log.filter((x) => x.type === 'hit' && x.killed)).toHaveLength(20);
  });
  it('gives more for a quick hit, and takes some for a miss, but never more than there is', () => {
    const { most, least, miss, swift, slow } = drillOf('zhamby'), h = new Hand('zhamby').go(); h.shot(AWAY); expect([h.d.points, h.d.shots, h.d.hits]).toEqual([0, 1, 0]); h.rest().shot(h.up[0]!.pos); expect(h.d.points).toBe(most); h.wait(slow + 0.2).shot(h.up[0]!.pos); expect(h.d.points, 'a slow one').toBe(most + least); h.rest().shot(AWAY); expect(h.d.points).toBe(most + least - miss);
    h.wait((swift + slow) / 2 - 0.3).rest(); const t = h.up[0]!, want = most - ((most - least) * (t.t - swift)) / (slow - swift), had = h.d.points; h.shot(t.pos); expect(Math.abs(h.d.points - had - want)).toBeLessThan(1.1);
  });
  it('ends with its time, and says how it went', () => {
    const h = new Hand('zhamby').go(); for (let i = 0; i < 8; i++) h.wait(0.5).rest().shot(h.up[0]!.pos); h.rest().shot(AWAY); while (h.d.state === 'run') h.tick(); expect(h.up).toHaveLength(0); const r = h.d.result!; expect(r).toMatchObject({ id: 'zhamby', points: h.d.points }); expect(h.of('over')).toHaveLength(1); const f = Object.fromEntries(r.facts.map((x) => [x.key, x.n])); expect(f.hits).toBe(8); expect(Math.round(f.accuracy!)).toBe(89); expect(f.average).toBeGreaterThan(450); expect(f.average).toBeLessThan(620); const had = h.d.points; h.rest().shot(AWAY); expect(h.d.points, 'nothing counts any more').toBe(had);
  });
});

describe('the blink', () => {
  it('lets one wait, and then measures how long the answer takes', () => {
    const h = new Hand('blink').go(), [lo, hi] = drillOf('blink').wait!; const waits: number[] = []; for (let i = 0; i < 10; i++) { let w = 0; while (!h.up.length && w < 5) { h.tick(); w += DT; } waits.push(w); h.look(h.up[0]!.pos).wait(0.3).shot(); expect(h.up).toHaveLength(0); }
    expect(Math.min(...waits)).toBeGreaterThan(lo! - 0.05); expect(Math.max(...waits)).toBeLessThan(hi! + 0.05); expect(new Set(waits.map((x) => x.toFixed(1))).size, 'never the same').toBeGreaterThan(4); h.wait(0.5); expect(h.d.state).toBe('over'); const f = Object.fromEntries(h.d.result!.facts.map((x) => [x.key, x.n])); expect(Math.abs(f.average! - 312)).toBeLessThan(25); expect(h.d.points).toBeGreaterThan(900);
  });
  it('comes near to where one looks', () => { const h = new Hand('blink').go(), e = eyePos(h.d.player); for (let i = 0; i < 9; i++) { while (!h.up.length) h.tick(); const a = vecToAngles(v3(h.up[0]!.pos.x - e.x, h.up[0]!.pos.y - e.y, h.up[0]!.pos.z - e.z)); expect(Math.hypot(angleDiff(a.yaw, h.yaw), a.pitch - h.pitch)).toBeLessThan(12); h.shot(h.up[0]!.pos); } });
  it('burns a signal for which somebody fires too early, and one that is missed', () => {
    const h = new Hand('blink').go(); h.wait(0.3).shot(); expect(h.of('early')).toHaveLength(1); h.wait(0.3).rest(); while (!h.up.length) h.tick(); h.wait(drillOf('blink').stays! + 0.1); expect(h.up).toHaveLength(0); expect(h.of('gone')).toHaveLength(1); for (let i = 0; i < 8; i++) { while (!h.up.length) h.tick(); h.wait(0.3).shot(h.up[0]!.pos); } h.wait(0.5); expect(h.d.state, 'ten in all').toBe('over'); expect(h.d.points).toBeLessThan(810); expect(h.d.points).toBeGreaterThan(700);
  });
});

describe('the lure', () => {
  it('flies without a halt, always in sight and never too fast to follow', () => {
    for (const town of ['sarai', 'tortbaq']) { const h = new Hand('lure', town).go(), e = eyePos(h.d.player), at = (): { yaw: number; pitch: number } => { const p = h.up[0]!.pos; return vecToAngles(v3(p.x - e.x, p.y - e.y, p.z - e.z)); }; let was = at(), fast = 0, sum = 0, n = 0; const yaws: number[] = []; while (h.d.state === 'run') { h.tick(); if (!h.up.length) break; const a = at(), v = Math.hypot(angleDiff(a.yaw, was.yaw), a.pitch - was.pitch) / DT; fast = Math.max(fast, v); sum += v; n++; was = a; yaws.push(angleDiff(a.yaw, h.d.spawnYaw)); if (n % 16 === 0) expect(h.d.world.visible(e, h.up[0]!.pos), town).toBe(true); } expect(fast, town).toBeLessThan(62); expect(sum / n, town).toBeGreaterThan(10); expect(Math.max(...yaws) - Math.min(...yaws), town).toBeGreaterThan(24); }
  });
  it('is fired at without an end, and every bullet that hits counts', () => {
    const h = new Hand('lure').go(); while (h.d.state === 'run') { h.look(h.up[0]!.pos); h.tick(B.FIRE); } expect(h.log.some((e) => e.type === 'reload' || e.type === 'dry')).toBe(false); const f = Object.fromEntries(h.d.result!.facts.map((x) => [x.key, x.n])); expect(h.d.shots).toBeGreaterThan(300); expect(f.onTarget).toBeGreaterThan(97); expect(h.d.points).toBe(h.d.hits * drillOf('lure').most);
  });
  it('gives little to whoever fires now and then only', () => { const h = new Hand('lure').go(); for (let i = 0; h.d.state === 'run'; i++) { h.look(h.up[0]!.pos); h.tick(i % 128 < 32 ? B.FIRE : 0); } const f = Object.fromEntries(h.d.result!.facts.map((x) => [x.key, x.n])); expect(f.onTarget, 'of all bullets that could have been fired').toBeLessThan(35); });
});

describe('heads only', () => {
  it('brings a scarecrow down by its head, and by nothing else', () => {
    const { body, most } = drillOf('heads'), h = new Hand('heads').go().wait(0.3); const first = h.d.dummies.find((x) => x.state === 'up')!; h.shot(head(h.d)); expect(first.state).toBe('falling'); expect(h.d.points).toBe(most); h.rest().wait(0.3); const second = h.d.dummies.find((x) => x.state === 'up')!; expect(second).not.toBe(first); h.shot(belly(h.d)); expect(second.state).toBe('up'); expect(h.d.points).toBe(most - body!); h.wait(drillOf('heads').stays! + 0.3); expect(second.state, 'it does not wait for ever').not.toBe('up'); expect(h.of('gone')).toHaveLength(1);
    for (let i = 0; i < 6; i++) { h.rest().wait(0.3); expect(h.d.dummies.filter((x) => x.state === 'up'), 'one at a time').toHaveLength(1); h.shot(head(h.d)); } const f = (h.wait(40), Object.fromEntries(h.d.result!.facts.map((x) => [x.key, x.n]))); expect(f.heads).toBe(7);
  });
});

describe('one magazine', () => {
  it('is fired at four scarecrows, each farther away, which sway but do not fall before it is empty', () => {
    const h = new Hand('volley').go(), e = eyePos(h.d.player), far: number[] = []; while (h.d.state === 'run') { const q = h.d.dummies.find((x) => x.state === 'up' || x.state === 'rising'); if (q) { const d = Math.hypot(q.pos.x - e.x, q.pos.y - e.y); if (!far.length || Math.abs(far.at(-1)! - d) > 30) far.push(d); h.steady(belly(h.d)); h.tick(h.d.arms.phase === 'ready' ? B.FIRE : 0); } else h.tick(); }
    expect(far).toHaveLength(4); far.forEach((d, i) => expect(Math.abs(d - drillOf('volley').fars![i]!), String(i)).toBeLessThan(40)); expect(h.d.shots).toBe(4 * weapon('qasqyr').mag); const { facts, rounds } = h.d.result!; expect(facts.find((x) => x.key === 'accuracy')!.n).toBeGreaterThan(80); expect(rounds).toHaveLength(4); for (const r of rounds!) expect(r).toBeGreaterThan(0.6); expect(gradeOf('volley', h.d.points), `${h.d.points} points`).toBe(3);
  });
  it('is hard to hold for whoever does not fight the recoil', () => {
    const h = new Hand('volley').go(); while (h.d.state === 'run') { const q = h.d.dummies.some((x) => x.state === 'up' || x.state === 'rising'); if (q) h.look(belly(h.d)).tick(h.d.arms.phase === 'ready' ? B.FIRE : 0); else h.tick(); } const share = h.d.hits / h.d.shots; expect(h.d.shots).toBe(120); expect(share).toBeLessThan(0.5); expect(gradeOf('volley', h.d.points), `${h.d.points} points, ${share}`).toBeLessThan(2);
  });
});

describe('three targets at once', () => {
  it('come together, apart from each other, and the next ones when all are down', () => {
    const { each, most, swift } = drillOf('three'), h = new Hand('three').go(); for (let i = 0; i < 5; i++) { expect(h.up).toHaveLength(3); const had = h.d.points, t = h.up[0]!.t; for (const x of [...h.up]) h.rest().shot(x.pos); expect(t).toBeLessThan(0.1); expect(h.d.points - had).toBeGreaterThan(3 * each!); expect(h.d.points - had).toBeLessThanOrEqual(3 * each! + most); } expect(swift).toBeGreaterThan(0.5); const f = (h.wait(31), Object.fromEntries(h.d.result!.facts.map((x) => [x.key, x.n]))); expect(f.rounds).toBe(5); expect(f.average).toBeGreaterThan(200);
  });
});

describe('after an exercise', () => {
  const ended = (): Hand => { const h = new Hand('three').go(); while (h.d.state === 'run') h.tick(); return h; };
  it('one can have another go at once, but not by a press that was still meant for the targets', () => { const h = ended(); h.tick(B.RELOAD).tick(); expect(h.d.state).toBe('over'); h.wait(REST).tick(B.RELOAD).tick(); expect([h.d.state, h.d.id, h.d.points, h.d.result]).toEqual(['ready', 'three', 0, null]); expect(h.log.some((e) => e.type === 'restart' && e.anew)).toBe(true); h.go(); expect(h.up).toHaveLength(3); });
  it('or go on to the next one, with its own gun', () => { const h = ended(); h.wait(REST).tick(B.USE).tick(); expect([h.d.state, h.d.id]).toEqual(['wait', 'zhamby']); expect(h.d.arms.items[0]!.w.id).toBe(drillOf('zhamby').gun); });
  it('firing does neither', () => { const h = ended(); h.wait(REST).shot(AWAY).wait(0.5); expect(h.d.state).toBe('over'); });
});

describe('what is kept of the exercises', () => {
  const DAY = '2027-01-01', pass = (c: Career, id: DrillId, points: number, finger = false, b = new Trials(c, () => DAY)): { p: Prize; told: string[] } => { const p = b.score({ id, points }, finger); return { p, told: b.news.map((n) => (n.kind === 'medal' ? `${n.id} ${n.grade}` : n.kind)) }; }, [bronze, silver, gold] = drillOf('zhamby').grades as [number, number, number];
  it('is the best of each, by itself for a mouse and for a finger', () => {
    const c = newCareer(); expect(trialOf(c, 'zhamby', false)).toEqual({ best: 0, grade: 0 }); expect(pass(c, 'zhamby', silver + 7).p).toMatchObject({ points: silver + 7, before: 0, was: 0, grade: 2 }); expect(pass(c, 'zhamby', bronze).p).toMatchObject({ before: silver + 7, was: 2, grade: 1 }); expect(trialOf(c, 'zhamby', false)).toEqual({ best: silver + 7, grade: 2 });
    expect(trialOf(c, 'zhamby', true)).toEqual({ best: 0, grade: 0 }); expect(pass(c, 'zhamby', bronze, true).p.grade).toBe(gradeOf('zhamby', bronze, true)); expect(trialOf(c, 'zhamby', true).best).toBe(bronze); expect(trialOf(c, 'zhamby', false).best).toBe(silver + 7); expect(trialOf(c, 'lure', false).best).toBe(0);
  });
  it('brings experience for passing, and much more for every grade that is new', () => {
    const c = newCareer(); expect(pass(c, 'zhamby', bronze - 1).p.xp, 'not passed').toBe(0); expect(c.xp).toBe(0); const one = pass(c, 'zhamby', bronze).p.xp, two = pass(c, 'zhamby', bronze + 5).p.xp, all = pass(c, 'zhamby', gold).p.xp; expect(two).toBeGreaterThan(0); expect(one).toBeGreaterThan(two * 3); expect(all, 'silver and gold at once').toBeGreaterThan(one * 3); expect(pass(c, 'zhamby', gold + 50).p.xp).toBe(two); expect(c.xp).toBe(one + two * 2 + all);
  });
  it('counts for the tasks of the day, and for a medal that looks at all grades together', () => {
    const c = newCareer(), m = MEDALS.find((x) => x.count === 'trials')!, task = TASKS.find((x) => x.deed === 'trials')!, have = (): number => medalsOf(c).find((x) => x.id === m.id)!.have; expect(m.steps.at(-1)!).toBeLessThanOrEqual(DRILLS.length * 3); expect(have()).toBe(0);
    for (const [i, id] of DRILLS.entries()) { pass(c, id, drillOf(id).grades[2]!); expect(have()).toBe((i + 1) * 3); pass(c, id, 9999, true); expect(have(), 'not twice').toBe((i + 1) * 3); } expect(medalsOf(c).find((x) => x.id === m.id)!.grade).toBe(3); expect(c.tally.trials).toBe(12);
    let n = 0; while (!tasksOf(`2027-02-${String(++n).padStart(2, '0')}`).some((t) => t.id === task.id)); const d = newCareer(), day = `2027-02-${String(n).padStart(2, '0')}`; today(d, day); const b = new Trials(d, () => day); for (let i = 0; i < task.of; i++) b.score({ id: 'blink', points: 999 }, false); expect(b.news.filter((x) => x.kind === 'task')).toEqual([{ kind: 'task', id: task.id }]);
  });
  it('is told like everything else that is new', () => { const c = newCareer(); c.xp = levelOf(0).of - 1; const m = MEDALS.find((x) => x.count === 'trials')!; pass(c, 'blink', 9999); expect(pass(c, 'zhamby', gold).told).toContain(`${m.id} 1`); expect(levelOf(c.xp).level).toBeGreaterThan(1); });
  it('comes back from where it was stored, and is mended where it makes no sense', () => {
    const c = newCareer(); pass(c, 'heads', 333); pass(c, 'lure', 120, true); expect(careerOf(JSON.parse(JSON.stringify(c)))).toEqual({ ...c, day: c.day }); expect(careerOf({ trials: { heads: [200.6, 'x'], chess: [5, 5], lure: 7, three: [-4, 50], blink: [1, 2, 3] } }).trials).toEqual({ heads: [200, 0], three: [0, 50], blink: [1, 2] }); for (const bad of [null, 3, []]) expect(careerOf({ trials: bad }).trials).toEqual({});
  });
  it('is written down as soon as one is over, and told with what it has changed', () => {
    const store = new Map<string, string>(), box = { getItem: (k: string): string | null => store.get(k) ?? null, setItem: (k: string, v: string): void => { store.set(k, v); } }, page = (): Chronicle => new Chronicle(() => box, () => new Date(2027, 0, 1, 20, 0)), c = page(), h = new Hand('three'), on = h.d.emit; h.d.emit = (e) => { on(e); c.on(e); }; c.begin(h.d); expect(c.prize).toBeNull(); h.go(); for (let i = 0; i < 12; i++) h.rest().shot(h.up[0]!.pos); h.end();
    expect(c.prize).toMatchObject({ id: 'three', points: h.d.points, before: 0 }); expect(page().career.trials).toEqual({ three: [h.d.points, 0] }); expect(c.result, 'no match').toBeNull(); expect(c.risk).toBe(false); h.wait(REST).tick(B.RELOAD).tick(); expect(c.prize, 'the next go has none yet').toBeNull(); h.go(); h.end(); expect(c.prize).toMatchObject({ points: 0, before: page().career.trials.three![0], grade: 0, xp: 0 });
    const f = page(); f.finger = true; const g = new Hand('three'); g.d.emit = (e) => f.on(e); f.begin(g.d); g.go(); g.rest().shot(g.up[0]!.pos); g.end(); expect(page().career.trials.three).toEqual([h.d.points || c.career.trials.three![0], g.d.points]);
  });
});

describe('what is heard of an exercise', () => {
  const EAR = v3(0, 0, 64), of = (what: Extract<GameEvent, { type: 'drill' }>['what'], n = 0): ReturnType<typeof cuesOf> => cuesOf({ type: 'drill', what, n, row: 0 }, EAR);
  it('three ticks, the last one higher, and then the sign to begin', () => { const c = [3, 2, 1].map((n) => of('count', n)[0]!); for (const x of c) expect(x.signal).toBe(true); expect(c[0]!.rate ?? 1).toBe(c[1]!.rate ?? 1); expect(c[2]!.rate!).toBeGreaterThan(c[1]!.rate ?? 1); expect(of('go')[0]!.key).not.toBe(c[0]!.key); });
  it('that a signal was burnt or missed, and that the time is up; a hit has a sound of its own already', () => { for (const w of ['early', 'gone', 'over'] as const) { const [c] = of(w); expect(c!.signal, w).toBe(true); expect(make(c!.key, 0), w).toBeTruthy(); } expect(of('over')[0]).not.toEqual(of('go')[0]); expect(of('down', 20)).toEqual([]); });
  it('wood where a disc is met, not straw', () => { const h = new Hand('zhamby').go(); h.shot(h.up[0]!.pos); const shot = h.log.find((e) => e.type === 'shot')!; expect(cuesOf(shot, EAR).map((c) => c.key)).toContain('strike:wood'); });
});
