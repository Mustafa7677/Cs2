/**
 * A blow goes through a body: the chest gives way where it pushes, a shoulder that is met turns it, a head that is met is
 * thrown back, and all of it comes to rest again. Only the picture moves, and so little that a hit is still where the body is seen.
 */
import { clamp, DEG } from '../Physics/vec.ts';
import { axisAngle, qmul, type N4 } from './xf.ts';

/** How the chest is turned about the small of the back, and what the head adds about the neck; space of the figure. */
export interface Jolt { chest: N4; head: N4 }
/** Stiffness in 1/s and share of the critical damping; degrees per second that the strongest blow gives; degrees that are never passed. */
const CHEST = { w: 21, z: 0.6, push: 205, most: 6 }, TURN = { w: 19, z: 0.6, push: 400, most: 15 }, HEAD = { w: 25, z: 0.5, push: 720, most: 21 };
/** Share of a blow that the weakest one still has; what a head feels when the body is met. */
const LEAST = 0.45, NOD = 0.25;
/** Steps of the sum, seconds; under so many degrees and degrees per second all is at rest. */
const STEP = 1 / 120, STILL = 0.05, SLOW = 1.5;
/** The distance from the middle at which a blow turns most, HU. */
const SHOULDER = 7;

class Spring {
  x = 0; v = 0; private s: { w: number; z: number; push: number; most: number };
  constructor(s: { w: number; z: number; push: number; most: number }) { this.s = s; }
  hit(k: number): void { this.v = clamp(this.v + k * this.s.push, -this.s.push * 1.3, this.s.push * 1.3); }
  step(dt: number): void { const { w, z, most } = this.s; this.v += (-w * w * this.x - 2 * z * w * this.v) * dt; this.x += this.v * dt; if (Math.abs(this.x) > most) { this.x = Math.sign(this.x) * most; this.v *= 0.5; } }
  get still(): boolean { return Math.abs(this.x) < STILL && Math.abs(this.v) < SLOW; }
  rest(): void { this.x = this.v = 0; }
}
/** A lean towards a side: about the axis that stands across it. */
const lean = (ahead: number, left: number): N4 => { const a = Math.hypot(ahead, left); return a < 1e-6 ? [0, 0, 0, 1] : axisAngle(-left / a, ahead / a, 0, a); };

export class Flinch {
  private ahead = new Spring(CHEST); private left = new Spring(CHEST); private turn = new Spring(TURN); private nod = new Spring(HEAD); private tilt = new Spring(HEAD); private all = [this.ahead, this.left, this.turn, this.nod, this.tilt]; private over = 0; private live = false;
  /** `x`, `y`: where the blow pushes, ahead and to the left of the body, no longer than 1; `aside`: how far left of its middle it is met, HU; `power` 0..1. */
  hit(x: number, y: number, aside: number, power: number, head: boolean): void {
    const k = LEAST + (1 - LEAST) * clamp(power, 0, 1), h = k * (head ? 1 : NOD); this.live = true; this.ahead.hit(x * k); this.left.hit(y * k); this.turn.hit(-x * clamp(aside / SHOULDER, -1, 1) * k); this.nod.hit(x * h); this.tilt.hit(y * h);
  }
  /** Goes on by `dt` seconds; null when nothing moves. */
  step(dt: number): Jolt | null {
    if (!this.live) return null; for (this.over += Math.min(dt, 0.25); this.over >= STEP; this.over -= STEP) for (const s of this.all) s.step(STEP); if (this.all.every((s) => s.still)) { this.rest(); return null; }
    return { chest: qmul(axisAngle(0, 0, 1, this.turn.x), lean(this.ahead.x, this.left.x)), head: lean(this.nod.x, this.tilt.x) };
  }
  rest(): void { for (const s of this.all) s.rest(); this.over = 0; this.live = false; }
}
/** A direction in the world as the body of somebody who looks along `yaw` feels it: ahead and to the left. */
export const felt = (d: { x: number; y: number }, yaw: number): [number, number] => { const c = Math.cos(yaw * DEG), s = Math.sin(yaw * DEG); return [d.x * c + d.y * s, d.y * c - d.x * s]; };
