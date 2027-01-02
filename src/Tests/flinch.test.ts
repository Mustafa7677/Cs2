import { describe, expect, it } from 'vitest';
import { BONE, Figure } from '../Animation/figure.ts';
import { Flinch, type Jolt } from '../Animation/flinch.ts';
import { Crowd } from '../Client/crowd.ts';
import { Quake } from '../Client/quake.ts';
import { Xf } from '../Animation/xf.ts';
import { v3 } from '../Physics/vec.ts';
import { make } from './posed.ts';
import { CAM, only, setup } from './paper.ts';

/** Where the up axis of a turn points. */
const up = (q: Jolt['chest']): number[] => new Xf().rot(q).dir(0, 0, 1), front = (q: Jolt['chest']): number[] => new Xf().rot(q).dir(1, 0, 0);
const far = (f: Flinch, sec = 0.6, dt = 1 / 60): { x: number; y: number; turn: number; head: number } => { let m = { x: 0, y: 0, turn: 0, head: 0 }; for (let t = 0; t < sec; t += dt) { const j = f.step(dt); if (!j) break; const u = up(j.chest), h = up(j.head), big = (a: number, b: number): number => (Math.abs(b) > Math.abs(a) ? b : a); m = { x: big(m.x, u[0]!), y: big(m.y, u[1]!), turn: big(m.turn, front(j.chest)[1]!), head: big(m.head, Math.hypot(h[0]!, h[1]!)) }; } return m; };

describe('a body that is hit', () => {
  it('gives way where the blow pushes and comes back', () => {
    const f = new Flinch(); expect(f.step(0.1), 'nothing has happened').toBeNull(); f.hit(-1, 0, 0, 0.6, false); const a = far(f); expect(a.x, 'from the front it leans back').toBeLessThan(-0.03); expect(Math.abs(a.y)).toBeLessThan(0.01);
    f.hit(0, 1, 0, 0.6, false); expect(far(f).y, 'a push to the left').toBeGreaterThan(0.03); f.hit(-1, 0, 0, 1, false); let n = 0; while (f.step(1 / 60) && n < 200) n++; expect(n, 'it is over in less than a second').toBeLessThan(60); expect(n).toBeGreaterThan(8);
  });
  it('turns when a shoulder is met, and the head nods only when it is met itself', () => {
    const f = new Flinch(); f.hit(-1, 0, 6, 0.6, false); const left = far(f).turn; f.hit(-1, 0, -6, 0.6, false); const right = far(f).turn; expect(left, 'the left shoulder goes back').toBeGreaterThan(0.05); expect(right).toBeLessThan(-0.05);
    f.hit(-1, 0, 0, 0.6, false); const body = far(f).head; f.hit(-1, 0, 0, 0.6, true); expect(far(f).head).toBeGreaterThan(body + 0.08);
  });
  it('feels a strong blow more than a weak one, but many at once never bend it far', () => {
    const f = new Flinch(); f.hit(-1, 0, 0, 0.3, false); const weak = far(f).x; f.hit(-1, 0, 0, 1, false); expect(far(f).x).toBeLessThan(weak * 1.5); for (let i = 0; i < 30; i++) f.hit(-1, 0, 7, 1, i % 2 > 0); const m = far(f); expect(m.x).toBeGreaterThan(-Math.sin(0.16)); expect(m.head).toBeLessThan(Math.sin(0.5)); expect(Math.abs(m.turn)).toBeLessThan(Math.sin(0.35));
  });
  it('moves the same at every rate of pictures', () => { const at = (dt: number): number => { const f = new Flinch(); f.hit(-1, 0, 0, 1, false); return far(f, 0.5, dt).x; }; expect(at(1 / 20)).toBeCloseTo(at(1 / 120), 1); });
  it('takes chest, head and weapon along while feet and hips stay', () => {
    const still = make({}), hit = make({ jolt: joltOf(-1, 0, 3, 1, true) }), at = (f: Figure, b: number): number[] => [f.bones[b]!.x, f.bones[b]!.y, f.bones[b]!.z], d = (b: number): number => Math.hypot(...at(hit, b).map((x, i) => x - at(still, b)[i]!));
    for (const b of [BONE.pelvis, BONE.footL, BONE.footR, BONE.shinL]) expect(d(b)).toBeLessThan(1e-6); expect(hit.bones[BONE.head]!.x).toBeLessThan(still.bones[BONE.head]!.x - 0.4); expect(d(BONE.head), 'so little that a hit is where it is seen').toBeLessThan(3.2); expect(Math.hypot(hit.gun.x - still.gun.x, hit.gun.y - still.gun.y, hit.gun.z - still.gun.z)).toBeGreaterThan(0.3);
    for (const b of [BONE.upperR, BONE.upperL]) expect(Math.hypot(...at(hit, b).map((x, i) => x - at(hit, BONE.chest)[i]!))).toBeLessThan(16);
  });
});
/** The moment in which it is bent most. */
function joltOf(x: number, y: number, left: number, power: number, head: boolean): Jolt { const f = new Flinch(); f.hit(x, y, left, power, head); let j = f.step(1 / 60)!; for (let i = 0; i < 2; i++) j = f.step(1 / 60) ?? j; return j; }

describe('people who are shot at', () => {
  it('flinch in the picture, the one whom the bullet meets and nobody else', () => {
    const { c, p, people } = setup(2), [a] = people; for (const f of people) f.yaw = 180; c.tick(); c.draw(CAM, 1, 1 / 60, 1.8); const head = (i: number): number => { const d = [...p.drawn.keys()][i]!, h = d.figure.bones[BONE.head]!; return d.root.point(h.x, h.y, h.z)[0]!; }, was = [head(0), head(1)];
    c.struck(a!.id, v3(188, 0, 50), v3(1, 0, 0), 60, false); let most = 0, other = 0; for (let i = 0; i < 12; i++) { c.draw(CAM, 1, 1 / 60, 1.8); most = Math.max(most, head(0) - was[0]!); other = Math.max(other, Math.abs(head(1) - was[1]!)); } expect(most, 'away from whoever fires').toBeGreaterThan(0.5); expect(other).toBeLessThan(0.05); for (let i = 0; i < 90; i++) c.draw(CAM, 1, 1 / 60, 1.8); expect(head(0)).toBeCloseTo(was[0]!, 1); expect(() => c.struck(999, v3(), v3(1, 0, 0), 10, false), 'a dummy is not one of them').not.toThrow();
  });
  it('are thrown about by a blast near by', () => { const { c, p, people } = setup(1); people[0]!.yaw = 180; c.tick(); c.draw(CAM, 1, 1 / 60, 1.8); const x = (): number => only(p.drawn) && [...p.drawn.keys()][0]!.figure.bones[BONE.head]!.x, was = x(); c.shaken(v3(150, 0, 10), 300); let most = 0; for (let i = 0; i < 12; i++) { c.draw(CAM, 1, 1 / 60, 1.8); most = Math.max(most, Math.abs(x() - was)); } expect(most).toBeGreaterThan(0.5); });
});

describe('the eyes of the player when they are hit', () => {
  const run = (q: Quake, sec: number): { x: number; roll: number } => { let m = { x: 0, roll: 0 }; for (let t = 0; t < sec; t += 1 / 60) { q.step(1 / 60); if (Math.hypot(q.x, q.y) > Math.abs(m.x)) m = { x: q.x, roll: m.roll }; if (Math.abs(q.roll) > Math.abs(m.roll)) m.roll = q.roll; } return m; };
  it('are pushed the way of the blow, tilt, and are still again soon', () => { const q = new Quake(); q.push(1, 0, 90, 1); const a = run(q, 0.4); expect(a.x, 'away from whoever fires').toBeGreaterThan(0.4); expect(Math.abs(a.roll)).toBeGreaterThan(0.8); run(q, 0.6); expect(Math.abs(q.x) + Math.abs(q.roll)).toBeLessThan(0.06); q.push(1, 0, 90, 1); q.rest(); q.step(0.01); expect(q.x).toBe(0); });
  it('tilt to the other side when the blow comes from there', () => { const q = new Quake(), roll = (x: number): number => { q.rest(); q.push(x, 0, 90, 0.5); return run(q, 0.3).roll; }; expect(Math.sign(roll(1))).toBe(-Math.sign(roll(-1))); });
  it('feel many blows hardly more than one', () => { const q = new Quake(); for (let i = 0; i < 20; i++) q.push(1, 0, 0, 1); const a = run(q, 0.3); expect(a.x).toBeLessThan(5); expect(Math.abs(a.roll)).toBeLessThan(6); });
});
