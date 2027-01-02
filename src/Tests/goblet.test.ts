/** The goblet of the cup, and the hands that lift it. */
import { describe, expect, it } from 'vitest';
import { ARM_L, ARM_R, BONE, Figure } from '../Animation/figure.ts';
import { DOWN, Lift, UP } from '../Animation/lift.ts';
import { Xf, type N3 } from '../Animation/xf.ts';
import { TIERS } from '../Game/cup.ts';
import { MATERIAL_NAMES } from '../Materials/library.ts';
import { bowlAt, FOOT, gobletModel, HIGH, hornAt } from '../Models/goblet.ts';
import { FINGERS, fingerJoints, mirror } from '../Models/hand.ts';

const TALL = 67.1, kits = TIERS.map((_, i) => gobletModel(i));
const points = (i: number, every = 1): N3[] => { const { pos } = kits[i]!, o: N3[] = []; for (let k = 0; k < pos.length; k += 3 * every) o.push([pos[k]!, pos[k + 1]!, pos[k + 2]!]); return o; };
/** From a point to the skin of the nearer handle; less than nothing within it. */
const toHorn = ([x, y, z]: N3): number => { let d = Infinity; for (let u = 0; u <= 1; u += 0.01) { const h = hornAt(u); d = Math.min(d, Math.hypot(x, Math.abs(y) - h.y, z - h.z) - h.r); } return d; };
/** How far a point is away from the line a-b. */
const toLine = (p: N3, a: N3, b: N3): number => { const d = [0, 1, 2].map((i) => b[i]! - a[i]!), k = Math.max(0, Math.min(1, d.reduce((s, v, i) => s + v * (p[i]! - a[i]!), 0) / d.reduce((s, v) => s + v * v, 0))); return Math.hypot(...[0, 1, 2].map((i) => p[i]! - a[i]! - d[i]! * k)); };

describe('the goblet', () => {
  it('stands on a broad foot, with two handles that are each other\'s image, and is as large as the cups of great matches are', () => {
    kits.forEach((_, i) => { const l = points(i), of = (a: 0 | 1 | 2): [number, number] => [Math.min(...l.map((p) => p[a])), Math.max(...l.map((p) => p[a]))], [x, y, z] = [of(0), of(1), of(2)]; expect(z[0]).toBeCloseTo(0, 6); expect(z[1]).toBeCloseTo(HIGH, 1); expect(HIGH).toBeGreaterThan(18); expect(HIGH).toBeLessThan(23); expect(y[1] - y[0], 'from handle to handle').toBeGreaterThan(20); expect(y[1] - y[0]).toBeLessThan(25); expect(y[0] + y[1]).toBeCloseTo(0, 6); expect(x[1]).toBeLessThan(7); expect(x[0]).toBeGreaterThan(-7); const low = l.filter((p) => p[2] < 0.2); expect(Math.max(...low.map((p) => Math.hypot(p[0], p[1])))).toBeCloseTo(FOOT, 1); expect(FOOT).toBeGreaterThan(3.3); });
  });
  it('is of materials that the game has, and small enough to be built while the picture is dark', () => { for (const k of kits) { expect(k.vertexCount).toBeGreaterThan(2500); expect(k.vertexCount).toBeLessThan(16000); for (const c of k.coats) expect(MATERIAL_NAMES as readonly string[]).toContain(c.mat); for (const v of k.pos) expect(Number.isFinite(v)).toBe(true); } });
  it('is of bronze, of silver or of gold, and each has stones of its own colour', () => {
    const metal = (i: number): readonly number[] => kits[i]!.coats.find((c) => c.mat === 'bright')!.tint, [b, s, g] = [metal(0), metal(1), metal(2)]; expect(b[0]! / b[2]!).toBeGreaterThan(2); expect(g[0]! / g[2]!).toBeGreaterThan(3); expect(g[1]! / g[0]!, 'gold is more yellow than bronze').toBeGreaterThan(b[1]! / b[0]! + 0.05); expect(Math.max(...s) / Math.min(...s), 'silver has no colour').toBeLessThan(1.12);
    expect(new Set(kits.map((k) => JSON.stringify(k.coats.filter((c) => c.mat === 'plastic').map((c) => c.tint)))).size).toBe(3);
  });
  it('has handles that leave room for a hand: nothing of them touches the bowl except where they begin', () => { for (let u = 0.12; u <= 1; u += 0.02) { const h = hornAt(u); expect(h.y - h.r - bowlAt(h.z), `${u}`).toBeGreaterThan(h.z > 11.5 ? -0.5 : 0.25); } });
});

/** The body of somebody who stands on the podium and holds it. */
const at = (t: number): { f: Figure; l: Lift } => { const l = new Lift().at(t), f = new Figure(); f.solve({ pitch: 0, eye: TALL, duck: 0, vf: 0, vl: 0, gait: 0, ground: true, way: 'short' }, l); return { f, l }; };
const TIMES = Array.from({ length: 91 }, (_, i) => i / 10);

describe('whoever lifts it', () => {
  it('holds it before the breast at first, then over the head, and before the breast again', () => {
    for (const t of [0, DOWN + 1.5, 20]) { const { z, x } = at(t).f.gun; expect(z, `${t} s`).toBeGreaterThan(32); expect(z + HIGH * 0.75, 'below the chin').toBeLessThan(61); expect(x).toBeGreaterThan(10); }
    for (let t = UP; t < DOWN; t += 0.05) { const { z, x } = at(t).f.gun; expect(z, `${t} s: over the tallest hat`).toBeGreaterThan(75.3); expect(z).toBeLessThan(81); expect(Math.abs(x)).toBeLessThan(7); } expect(UP).toBeLessThan(1.1); expect(DOWN - UP).toBeGreaterThan(3.5);
  });
  it('has it upright all the time', () => { for (const t of TIMES) expect(at(t).f.gun.dir(0, 0, 1)[2], `${t}`).toBeGreaterThan(0.95); });
  it('lifts it in one go and never lets it jump', () => { let was = at(0).f.gun.clone(); for (let t = 1 / 60; t < 9; t += 1 / 60) { const g = at(t).f.gun.clone(), d = Math.hypot(g.x - was.x, g.y - was.y, g.z - was.z); expect(d, `${t}`).toBeLessThan(2.6); if (t > 0.45 && t < UP) expect(g.z).toBeGreaterThan(was.z - 0.05); was = g; } });
  it('never brings it through the head or the breast', () => {
    for (const t of TIMES) { const { f } = at(t), h = f.bones[BONE.head]!, c = f.bones[BONE.chest]!, [a, b] = [h.point(0.7, 0, 1.6), h.point(0.5, 0, 6.6)] as [number[], number[]], [l, r] = [c.point(0, -3.8, 6), c.point(0, 3.8, 6)]; for (const p of points(2, 7)) { const q = f.gun.point(p[0], p[1], p[2]) as unknown as N3; expect(toLine(q, a as unknown as N3, b as unknown as N3), `${t} s: head`).toBeGreaterThan(5); expect(toLine(q, l as unknown as N3, r as unknown as N3), `${t} s: breast`).toBeGreaterThan(8); } }
  });
  it('has both hands at the handles all the time, as far as the arms reach', () => {
    for (const t of TIMES) { const { f, l } = at(t); for (const s of ['r', 'l'] as const) { const hand = f.bones[(s === 'r' ? ARM_R : ARM_L) + 2]!, want = new Xf().mul(f.gun, new Xf().mul(l.gun.clone().invert(), l.hands[s].xf)); expect(Math.hypot(hand.x - want.x, hand.y - want.y, hand.z - want.z), `${t} ${s}: the arm is long enough`).toBeLessThan(0.05); const palm = new Xf().copy(f.gun).invert().point(...(hand.point(3.1, 0, -0.55) as [number, number, number])) as unknown as N3; expect(Math.sign(palm[1]), 'each hand on its own side').toBe(s === 'r' ? -1 : 1); expect(Math.abs(toHorn(palm)), `${t} ${s}: palm`).toBeLessThan(0.45); } }
  });
  it('closes the fingers around them and does not reach into the bowl', () => {
    const J = Array.from({ length: 15 }, () => new Xf()); for (const t of [0, 0.6, UP + 0.1, 3, DOWN + 0.4]) { const { l } = at(t), back = l.gun.clone().invert(); for (const s of ['r', 'l'] as const) { fingerJoints(l.hands[s].pose, J); const hand = new Xf().mul(back, l.hands[s].xf); for (let f = 0; f < 5; f++) { let near = Infinity; for (let j = 0; j < 3; j++) { const b = J[f * 3 + j]!.clone(); if (s === 'l') mirror(b); const w = new Xf().mul(hand, b), F = FINGERS[f]!; for (const k of [0.3, 0.65, 1]) { const p = w.point(F.len[j]! * k, 0, 0) as unknown as N3, r = F.r[j]! + (F.r[j + 1]! - F.r[j]!) * k; near = Math.min(near, toHorn(p) - r); expect(Math.hypot(p[0], p[1]) - r - bowlAt(p[2]), `${t} ${s} finger ${f}: bowl`).toBeGreaterThan(-0.05); } } expect(near, `${t} ${s} finger ${f}: not through the handle`).toBeGreaterThan(-0.3); expect(near, `${t} ${s} finger ${f}: touches it`).toBeLessThan(0.3); } } }
  });
});
