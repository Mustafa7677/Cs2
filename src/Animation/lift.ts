/**
 * Somebody lifts the goblet of a cup: they have it before the breast, take it up over the head, let it dance there to the beat and bring it down again.
 * Like a ViewModel it says where things are as the eyes of this person see them: `gun` is the goblet, both hands are at its handles.
 */
import { GRIP, hornAt } from '../Models/goblet.ts';
import type { HandPose } from '../Models/hand.ts';
import { basis, euler, Xf, type N3 } from './xf.ts';

/** Seconds from which on it is over the head, and until when. */
export const UP = 1, DOWN = 6.4;
/** Height of the eyes for which the way is written down, HU over the ground. */
const EYES = 67.1;
/** Seconds: how far before the body, how high over the ground its foot is, HU; how much it leans to the front; where the fingers point, 0 to the front and 90 up; how much the head looks down. `s`: a full stop. */
interface Key { t: number; v: readonly [x: number, z: number, lean: number, hand: number, look: number]; s?: boolean }
const BREAST = [13.6, 37.4, 3, 22, 0] as const, HEAD = [0.8, 76.2, -2, 116, -4] as const;
const WAY: readonly Key[] = [
  { t: 0, v: BREAST, s: true }, { t: 0.36, v: [13.9, 36.2, 4, 20, 4], s: true }, { t: 0.62, v: [16.4, 50, 2, 62, -4] }, { t: 0.8, v: [13.4, 66.5, -1, 96, -12] }, { t: 0.95, v: [2, 77.5, -4, 116, -13] }, { t: 1.2, v: HEAD, s: true },
  { t: DOWN, v: HEAD, s: true }, { t: DOWN + 0.45, v: [13.2, 66, 0, 96, -2] }, { t: DOWN + 0.8, v: [16.2, 50, 3, 58, 6] }, { t: DOWN + 1.3, v: BREAST, s: true },
];
/** Up on every beat as long as it is over the head. */
const BEATS = [2, 3, 4] as const, HOP = 1.9;
/** Cubic through the keys, like the one of the weapons. */
function wayAt(t: number): number[] {
  let i = 0; while (i < WAY.length - 1 && WAY[i + 1]!.t <= t) i++; const a = WAY[i]!, b = WAY[i + 1]; if (!b || t <= a.t) return [...a.v]; const p = WAY[i - 1], n = WAY[i + 2], h = b.t - a.t, u = (t - a.t) / h, u2 = u * u, u3 = u2 * u;
  return a.v.map((_, c) => { const ma = a.s || !p ? 0 : (b.v[c]! - p.v[c]!) / (b.t - p.t), mb = b.s || !n ? 0 : (n.v[c]! - a.v[c]!) / (n.t - a.t); return (2 * u3 - 3 * u2 + 1) * a.v[c]! + (u3 - 2 * u2 + u) * h * ma + (-2 * u3 + 3 * u2) * b.v[c]! + (u3 - u2) * h * mb; });
}
/** The lowest stretch of the left handle goes up a little to the outside: so much of it is its way along Y and along Z. */
const SLOPE = (() => { let u = 0.5; while (hornAt(u).y > GRIP.y + 1e-9) u += 0.002; const [a, b] = [hornAt(u - 0.05), hornAt(u + 0.05)], l = Math.hypot(a.y - b.y, a.z - b.z); return [(a.y - b.y) / l, (a.z - b.z) / l] as const; })();
/** Where the handle lies in the hand: across the palm, under the fingers. */
const ACROSS = [3.25, GRIP.r + 0.72] as const;
/** The fingers around it. */
const AROUND: HandPose = { c: [-7, 5, 4, 67, 57, 55, 75, 56, 62, 65, 58, 51, 38, 48, 38], s: [-4, 1, 0, -1, -2] };

export class Lift {
  readonly gun = new Xf(); readonly hands = { r: { xf: new Xf(), pose: AROUND, show: true }, l: { xf: new Xf(), pose: AROUND, show: true } }; /** How much the head looks down, degrees. */ look = 0; private eye = new Xf();
  /** `t`: seconds since everybody sees them; `pitch`: how much they look down anyway. */
  at(t: number, pitch = 0): this {
    const [x, z, lean, hand, look] = wayAt(t) as [number, number, number, number, number], hop = BEATS.reduce((s, b) => s + HOP * Math.exp(-(((t - b) / 0.13) ** 2)), 0), over = Math.min(1, Math.max(0, (z - 60) / 14)); this.look = look;
    // as the eyes see it: they look down or up, what the hands hold does not go along
    this.eye.pos(0, 0, 0).rot(euler(0, pitch, 0)).invert(); this.gun.pos(x, 0, z + hop - EYES).rot(euler(over * 1.6 * Math.sin(t * 2.1), lean + over * Math.sin(t * 1.3), over * 3 * Math.sin(t * 0.9))); this.gun.mul(this.eye, this.gun);
    const c = Math.cos((hand * Math.PI) / 180), s = Math.sin((hand * Math.PI) / 180);
    for (const k of ['r', 'l'] as const) { const m = k === 'l' ? 1 : -1, up: N3 = [0, -SLOPE[1] * m, SLOPE[0]], X: N3 = [c, s * up[1], s * up[2]], Z: N3 = [-s, c * up[1], c * up[2]], h = this.hands[k].xf; h.pos(-X[0] * ACROSS[0] + Z[0] * ACROSS[1], GRIP.y * m - X[1] * ACROSS[0] + Z[1] * ACROSS[1], GRIP.z - X[2] * ACROSS[0] + Z[2] * ACROSS[1]).rot(basis(X, Z)); h.mul(this.gun, h); }
    return this;
  }
}
