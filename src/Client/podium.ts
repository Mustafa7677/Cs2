/** The end of a match: its last moment, slower than it was; then its best moment once more, if somebody has kept it; then the winners in a row on their steps, seen first from near and then all together; then the table, behind which they go on standing. When a cup is won with it, their captain lifts the goblet. */
import { shiftOf, wayOf } from '../Animation/carry.ts';
import { cheerClip, fistClip, guardClip, heartClip, type Clip } from '../Animation/clips.ts';
import { BONE } from '../Animation/figure.ts';
import { Lift, UP as LIFTED } from '../Animation/lift.ts';
import { twoHands, ViewModel } from '../Animation/viewmodel.ts';
import { euler, Xf } from '../Animation/xf.ts';
import { STAGES } from '../Game/cup.ts';
import type { Fighter } from '../Game/fighter.ts';
import { winnersOf, type Ended, type Winner } from '../Game/honours.ts';
import type { Clash } from '../Game/teams.ts';
import { END, SLAB } from '../Models/dais.ts';
import { headOf } from '../Models/detail.ts';
import { MASK } from '../Physics/surfaces.ts';
import { clamp, DEG, forwardVec, lerp, smooth, v3, type V3 } from '../Physics/vec.ts';
import type { CollisionWorld } from '../Physics/world.ts';
import type { Doll } from '../Rendering/peopleView.ts';
import type { CameraState } from '../Rendering/renderer.ts';
import type { Dolls } from './crowd.ts';

/** The middle of the row, the ground, and where the camera looks. */
export type Spot = readonly [x: number, y: number, z: number, way: number];
/** A sunlit place of every town with a fine view behind it. */
const SPOTS: Record<string, Spot> = {
  // the square before the palace, under the flags
  sarai: [48, 1320, 96.03, 330],
  // before the two gates to the yurt
  otyrar: [-20, 1118, 0.03, 75],
  // the yard of the Horde and its street
  syganaq: [240, 1680, 32.03, 270],
  // up the street to the blue portal and the dome
  taraz: [-456, -624, 64.03, 345],
  // by the fountain under the name of the town
  tortbaq: [-240, 576, 0.03, 180],
  // the log house with the snow on the mountains behind it
  almaty: [1440, 816, 96.03, 285],
};
export const spotOf = (town: string): Spot | null => SPOTS[town] ?? null;

/** HU between two of them. */
export const GAP = 42;
/** Height of the steps over the ground: under the best one and under the others; under the first, the second and the third. */
const UP = [12, SLAB] as const, RANKS = [17, 11, SLAB] as const;
/** How far the best one stands before the others, and the outer ones behind them, HU. */
const AHEAD = 7, BACK = 9;
/** Height of the eyes of somebody who stands upright and faces the camera, and not as in a fight. */
const TALL = 67.1;
/** The camera: how far away, how high over the ground, on which height it looks and how much of it is in the picture, HU; from near, and when all of them are to be seen. */
const CLOSE = { far: 104, high: 66, aim: 72, tall: 74, wide: 56 } as const, ALL = { far: 200, high: 47, aim: 45, tall: 138 } as const;
/** The same with a goblet over the head of the one in the middle. */
const CLOSE_CUP = { ...CLOSE, aim: 83.5, tall: 92.5 } as const, ALL_CUP = { ...ALL, aim: 57.5, tall: 161 } as const;
/** Seconds after the cut between which it goes back. */
const PULL = [1.9, 3.5] as const;
/** Seconds: the last moment of a match that was won and of one that was lost, until a strong beat of its music; for how long the winners are seen; how much has to be left for all of it, and for the table after a film. */
const CUT = { won: 2.86, lost: 3.08 } as const, ROW = 9, LEAST = 9, READ = 3;
/** The last moment begins that much slower and comes back to its own time between these seconds. */
const SLOW = 0.3, WAKES = [0.9, 2] as const;
/** Seconds after which a press passes over what is shown: whoever still fires at somebody does not mean it. */
const DEAF = [1.4, 0.7] as const;
/** The film of the best moment; `lasts`: seconds that it takes. */
export interface Showing { readonly over: boolean; readonly lasts: number }

export interface Stand extends V3 { yaw: number; /** To the right of the middle, as the camera sees it, HU. */ side: number; /** Over the ground. */ up: number }
/** Where so many stand, the best one first; `ranked`: each of them on a step of their own height. */
export function standsOf([x, y, z, way]: Spot, n: number, ranked: boolean): Stand[] {
  const d = forwardVec(0, way), sides = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * GAP).sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
  return sides.map((side, i) => { const up = ranked ? RANKS[Math.min(i, 2)]! : UP[i ? 1 : 0], off = i ? (Math.abs(side) > GAP * 1.4 ? BACK : 0) : -AHEAD; return { x: x + d.y * side + d.x * off, y: y - d.x * side + d.y * off, z: z + up, yaw: way + 180 - side * 0.2 + (i ? (i % 2 ? 5 : -5) : 0), side, up }; });
}
/** Where the camera is `t` seconds after the cut, for a window of this shape (width by height); `cup`: one of them lifts a goblet. */
export function shotOf(spot: Spot, l: readonly Stand[], aspect: number, t: number, cup = false): Pick<CameraState, 'x' | 'y' | 'z' | 'yaw' | 'pitch' | 'roll' | 'fov'> {
  const near = cup ? CLOSE_CUP : CLOSE, all = cup ? ALL_CUP : ALL, [x, y, z, way] = spot, k = smooth((t - PULL[0]) / (PULL[1] - PULL[0])), best = l[0]!, far = lerp(near.far, all.far, k) - 0.5 * Math.min(t, PULL[0]), yaw = way - 12 + 17 * (1 - Math.exp(-t / 5)), d = forwardVec(0, yaw), wide = (l.length - 1) * GAP + 2 * END;
  const tall = lerp(Math.max(near.tall, near.wide / aspect), Math.max(all.tall, (wide + 14) / aspect), k), high = lerp(near.high + best.up - UP[0], all.high, k), aim = lerp(near.aim + best.up - UP[0], all.aim, k), to = { x: lerp(best.x, x, k), y: lerp(best.y, y, k) };
  return { x: to.x - d.x * far, y: to.y - d.y * far, z: z + high, yaw, pitch: Math.atan((high - aim) / far) / DEG, roll: 0, fov: (2 * Math.atan(tall / 2 / lerp(near.far, all.far, k))) / DEG };
}
/** Is the ground even there, and is there room for five people and for the camera? */
export function roomAt(w: Pick<CollisionWorld, 'ray' | 'sweep'>, spot: Spot): boolean {
  const [x, y, z, way] = spot, d = forwardVec(0, way), half = 2 * GAP + END; for (let s = -half; s <= half; s += half / 6) for (const a of [-30, 0, 30]) { const px = x + d.y * s + d.x * a, py = y - d.x * s + d.y * a, g = w.ray(v3(px, py, z + 24), v3(px, py, z - 24), MASK.SHOT); if (!g.hit || Math.abs(g.end.z - z) > 0.6) return false; if (w.sweep(v3(px, py, z + 50), v3(px, py, z + 50.1), 9, 9, 47, MASK.SHOT).fraction < 1) return false; }
  const l = standsOf(spot, 5, false); for (let t = 0; t < 16; t += 0.8) { const c = shotOf(spot, l, 1.78, t), at = v3(c.x, c.y, c.z); if (w.sweep(at, v3(at.x, at.y, at.z + 0.1), 8, 8, 8, MASK.SHOT).fraction < 1) return false; for (const s of l) for (const h of [20, 44, 68]) if (w.ray(at, v3(s.x, s.y, s.z + h), MASK.SHOT).hit) return false; }
  return true;
}

/** What has to be known about a match that is over. */
export interface Ending extends Ended { readonly me: Fighter; /** Seconds for which its result is shown. */ readonly left: number; readonly map: { readonly meta: { readonly id: string } }; /** It was a match of a cup. */ readonly clash?: Pick<Clash, 'tier' | 'stage'> | null }
/** The steps under their feet, and the goblet. */
export interface Dais { /** `side`: whose colours they wear, 0 for nobody's; `cup`: which goblet is handed over, if any. */ show(spot: Spot, l: readonly Stand[], side: number, ranked: boolean, cup: number | null): void; /** Where the foot of the goblet is. */ hold(at: Xf): void; hide(): void }
interface Held { id: string; skin: string | null }
interface Star { w: Winner; at: Stand; vm: ViewModel; held: Held; doll: Doll | null; gun: Xf; /** What else they do, and when. */ due: number; /** They hold the goblet and nothing else. */ lift: Lift | null }
/** How many a window of this shape has room for. */
const roomFor = (aspect: number): number => (aspect < 1 ? 3 : 5);

export class Podium {
  /** `row`: the winners alone; `after`: the table is shown. */ state: 'rest' | 'moment' | 'film' | 'row' | 'after' = 'rest'; /** Makes the film of the best moment, if there is one. */ make: () => Showing | null = () => null; /** Is there going to be one? */ due: () => boolean = () => false; /** The film while it is shown. */ film: Showing | null = null; /** Who stands there, the best one first. */ people: readonly Winner[] = []; stands: readonly Stand[] = []; /** They are the first three, not a side. */ ranked = false; /** The player or their side. */ won = false; /** Seconds since the match was over. */ t = 0;
  private dolls: Dolls | null; private dais: Dais; private m: Ending | null = null; private aspect = 1; spot: Spot | null = null; private stars: Star[] = []; private last = new WeakMap<Fighter, Held>(); private turned = new Xf(); /** When the film has begun, and when the winners have come, seconds after the end. */ private began = 0; private came = 0;
  /** `dolls`: null where nobody can be drawn. */
  constructor(dolls: Dolls | null, dais: Dais) { this.dolls = dolls; this.dais = dais; }
  /** How far what is thrown over them falls to both sides, HU. */ get wide(): number { return (this.stands.length * GAP) / 2 + 70; }
  /** Something is thrown over them in this picture: 1 when they have come, 2 when the goblet is up, else 0. */ burst = 0; private bursts = 0;
  /** Seconds since the winners have come, or, less than nothing, until the last moment is over. */ get since(): number { return this.t - (this.state === 'row' || this.state === 'after' ? this.came : this.cut); }
  /** Nobody looks at the table yet. */ get on(): boolean { return this.state === 'moment' || this.state === 'film' || this.state === 'row'; }
  /** The picture is that of the winners. */ get shown(): boolean { return !!this.spot && (this.state === 'row' || this.state === 'after'); }
  /** The goblet that the winners get: this match was the last one of a cup, and the player has won it. */ get cup(): number | null { const c = this.m?.clash; return c && this.won && c.stage === STAGES - 1 ? c.tier : null; }
  /** Another picture follows the last moment, and not at once the table. */ get darkens(): boolean { return this.spot !== null || this.due(); }
  /** When the last moment is over, seconds after the end. */ get cut(): number { return this.won ? CUT.won : CUT.lost; }
  /** How fast time goes by in the picture. */ get pace(): number { return this.state === 'moment' ? lerp(SLOW, 1, smooth((this.t - WAKES[0]) / (WAKES[1] - WAKES[0]))) : 1; }

  /** Remembers what everybody carries: whoever falls lets go of it. Call after every tick. */
  note(all: readonly Fighter[]): void { for (const f of all) { const l = f.arms.items, g = f.dead > 0 ? undefined : l.find((i) => i.w.slot === 1) ?? l.find((i) => i.w.slot === 2), h = this.last.get(f); if (g && (h?.id !== g.w.id || h.skin !== (g.skin ?? null))) this.last.set(f, { id: g.w.id, skin: g.skin ?? null }); } }
  begin(m: Ending, aspect: number): void {
    this.clear(); const { winner: w } = m; this.ranked = typeof w !== 'number'; this.won = typeof w === 'number' ? w === m.me.team : w === m.me; this.t = 0; this.m = m; this.aspect = aspect; if (m.left < CUT.lost + LEAST - 1) { this.state = 'after'; return; } this.state = 'moment'; this.note(m.all); this.spot = this.dolls ? spotOf(m.map.meta.id) : null;
  }
  /** The winners come: only now are the numbers of everybody the same on every page of a room. */
  private arrive(): void {
    const { m, cup } = this; this.film = null; this.bursts = 0; this.came = this.t; this.state = 'row'; this.people = m ? winnersOf(m, roomFor(this.aspect), cup === null ? undefined : m.me) : []; if (!this.people.length) this.spot = null; if (!this.spot) { this.state = 'after'; return; } this.stands = standsOf(this.spot, this.people.length, this.ranked); this.dais.show(this.spot, this.stands, this.ranked ? 0 : this.people[0]!.f.team, this.ranked, cup);
    this.stars = this.people.map((w, i) => { const held = this.last.get(w.f) ?? { id: 'tulki', skin: null }, vm = new ViewModel(); vm.offset = shiftOf(held.id); vm.setWeapon(held.id, this.guard(held.id, i)); vm.play(vm.clip, 0, true); return { w, at: this.stands[i]!, vm, held, doll: null, gun: new Xf(), lift: cup !== null && !i ? new Lift() : null, due: i ? (cup === null ? PULL[1] - 0.5 : PULL[0] + 0.2) + ((i * 2) % 5) * 0.32 : cup === null ? 0.55 : Infinity }; });
  }
  private guard(id: string, i: number): Clip { return guardClip(wayOf(id), twoHands(id), i); }
  /** The best moment is shown, if there is one and time enough for it and for what follows. */
  private project(): boolean { const f = this.make(); if (!f || !this.m || this.m.left < f.lasts + ROW + READ) return false; this.film = f; this.began = this.t; this.state = 'film'; return true; }
  /** The player has seen enough of what is shown now. Without a film the last moment leads to the table. */
  skip(): void { const { state, t } = this; if (state === 'moment' && t > DEAF[0]) { if (!this.project()) { this.arrive(); this.state = 'after'; } } else if (state === 'film' && t > this.began + DEAF[1]) this.arrive(); else if (state === 'row' && t > this.came + DEAF[1]) this.state = 'after'; }
  /** Nobody looks at the film any more. */
  drop(): void { if (this.state === 'film') this.arrive(); }
  /** Time goes on, `dt` seconds of the clock on the wall. */
  frame(dt: number): void { if (this.state === 'rest') return; this.t += dt; if (this.state === 'moment' && this.t >= this.cut) { if (!this.project()) this.arrive(); } else if (this.state === 'film' && this.film!.over) this.arrive(); else if (this.state === 'row' && this.t >= this.came + ROW) this.state = 'after'; }
  /** Call for every picture in which they are shown: puts the camera and the people into their places. */
  draw(cam: CameraState, dt: number, aspect: number): void {
    const { spot, dolls, stands, since } = this; if (!spot || !dolls) return; const due = this.cup !== null && since >= LIFTED ? 2 : 1; this.burst = this.state === 'row' && due > this.bursts ? due : 0; this.bursts = Math.max(this.bursts, due); Object.assign(cam, shotOf(spot, stands, aspect, since, this.cup !== null));
    this.stars.forEach((s, i) => {
      const { vm, held, at, lift } = s, n = i * 2.1, yaw = at.yaw + 1.3 * Math.sin(since * 0.47 + n), still = 1.2 * Math.sin(since * 0.63 + n * 1.7) - 1, pitch = still + (lift?.at(since).look ?? 0), d = (s.doll ??= dolls.add(s.w.f.look, headOf(s.w.f.id))); if (!d) return;
      if ((s.due -= dt) < 0) { s.due = Infinity; const way = wayOf(held.id); vm.play(i === 0 ? cheerClip(way) : i % 2 ? fistClip(way, i) : heartClip(way, i), 0.32); vm.onDone = () => { vm.onDone = null; vm.play(this.guard(held.id, i), 0.45, true); }; }
      vm.update({ yaw, pitch, vf: 0, vl: 0, vz: 0, phase: 0, stride: 0, grounded: true, crouch: 0, scope: 0, dt }); d.root.pos(at.x, at.y, at.z).rot(euler(0, 0, yaw)); d.figure.solve({ pitch, eye: TALL + 0.2 * Math.sin(since * 1.4 + n), duck: 0, vf: 0, vl: 0, gait: 0, ground: true, way: 'short' }, lift?.at(since, pitch) ?? vm);
      // the head turns to the camera
      const to = Math.atan2(cam.y - at.y, cam.x - at.x) / DEG, off = clamp(((to - yaw + 540) % 360) - 180, -40, 40), h = d.figure.bones[BONE.head]!; h.mul(h, this.turned.pos(0, 0, 0).rot(euler(0, 0, off * 0.8))); s.gun.mul(d.root, d.figure.gun); if (lift) { this.dais.hold(s.gun); dolls.place(d, '', s.gun, () => false, cam); return; } d.finish = held.skin;
      dolls.place(d, held.id, s.gun, (name, o) => { const q = vm.parts.get(name); if (!q?.show) return false; o.copy(q.xf); return true; }, cam);
    });
    dolls.shade(this.stars.flatMap(({ doll, at }) => (doll ? [{ x: at.x, y: at.y, z: at.z, r: 19, k: 1 }] : [])));
  }
  /** Everybody goes home. */
  clear(): void { for (const s of this.stars) if (s.doll) this.dolls!.remove(s.doll); if (this.stars.length) { this.dolls!.shade([]); this.dais.hide(); } this.stars = []; this.stands = []; this.people = []; this.spot = this.m = this.film = null; this.state = 'rest'; }
}
