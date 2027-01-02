/** The picture trembles after a blast near by, gives way to a blow, and comes to rest. Only the place and the tilt of the eyes move, never where one aims. */
import { clamp, DEG } from '../Physics/vec.ts';

/** Length of the trembling: it is down to a third after so many seconds, longer only after something large. Beyond so many radii of the blast nothing is felt. */
const DIES = 0.17, FELT = 2.6;
/** A blow: stiffness in 1/s, share of the critical damping, HU and degrees per second of the strongest one, and steps of the sum in seconds. */
const BLOW = { w: 20, z: 0.62, push: 62, tilt: 84, step: 1 / 120 };
/** Strength 0..1 at a distance from a blast of this radius, HU. */
export const shockOf = (d: number, radius: number): number => clamp(1 - d / (radius * FELT), 0, 1) ** 1.4;

export class Quake {
  x = 0; y = 0; z = 0; /** Degrees. */ roll = 0; private k = 0; private t = 0; private dies = DIES; /** How far a blow has pushed the eyes, and how fast they still go: along x, along y, and the tilt. */ private way = [0, 0, 0]; private fast = [0, 0, 0]; private over = 0;
  hit(k: number, long = 1): void { if (k <= 0) return; if (this.k < 0.05) { this.t = 0; this.dies = DIES * long; } else this.dies = Math.max(this.dies, DIES * long); this.k = Math.min(1, Math.max(this.k, k) + Math.min(this.k, k) * 0.2); }
  /** A blow along x, y (of length 1) against somebody who looks along `yaw`; `power` 0..1. */
  push(x: number, y: number, yaw: number, power: number): void { const k = 0.35 + 0.65 * clamp(power, 0, 1), side = x * Math.sin(yaw * DEG) - y * Math.cos(yaw * DEG), add = [x * BLOW.push, y * BLOW.push, (Math.abs(side) < 0.2 ? (side < 0 ? -0.2 : 0.2) : side) * BLOW.tilt], most = [BLOW.push, BLOW.push, BLOW.tilt]; add.forEach((v, i) => { this.fast[i] = clamp(this.fast[i]! + v * k, -most[i]! * 1.2, most[i]! * 1.2); }); }
  private spring(dt: number): void { for (this.over += Math.min(dt, 0.25); this.over >= BLOW.step; this.over -= BLOW.step) for (let i = 0; i < 3; i++) { this.fast[i]! += (-BLOW.w * BLOW.w * this.way[i]! - 2 * BLOW.z * BLOW.w * this.fast[i]!) * BLOW.step; this.way[i]! += this.fast[i]! * BLOW.step; } }
  step(dt: number): void { this.spring(dt); this.t += dt; const { t } = this, k = (this.k *= Math.exp(-dt / this.dies)); this.x = k * 2.2 * Math.sin(t * 61 + 1.3) + this.way[0]!; this.y = k * 2.2 * Math.sin(t * 53 + 0.4) + this.way[1]!; this.z = k * 2.8 * Math.sin(t * 71 + 0.9); this.roll = k * 2.6 * Math.sin(t * 47 + 0.7) + this.way[2]!; }
  rest(): void { this.x = this.y = this.z = this.roll = this.k = this.over = 0; this.way = [0, 0, 0]; this.fast = [0, 0, 0]; this.dies = DIES; }
}
