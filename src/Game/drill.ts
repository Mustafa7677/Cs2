/**
 * Exercises for the aim: the player stands in one place of a town, and for a while targets come up before them. Points are given for what is hit, and how fast.
 * Bullets go exactly where one looks, so that only the hand counts; where the recoil itself is the exercise, it is that of the gun. The same seed brings the same targets.
 */
import type { NavMesh } from '../Bots/navmesh.ts';
import { DT } from '../Config/index.ts';
import data from '../Config/drills.json' with { type: 'json' };
import { values } from '../Config/params.ts';
import { Rng } from '../Engine/random.ts';
import { B } from '../Input/buttons.ts';
import type { MapData, Text3 } from '../Maps/types.ts';
import { rayCapsule } from '../Physics/capsule.ts';
import { MASK, surfaceId } from '../Physics/surfaces.ts';
import { clamp, DEG, dot, forwardVec, lerp, norm, saturate, sub, v3, vecToAngles, type V3 } from '../Physics/vec.ts';
import type { CollisionWorld } from '../Physics/world.ts';
import { eyePos, newMoveState, type MoveState } from '../Player/moveState.ts';
import { stepPlayer } from '../Player/movement.ts';
import { coneOf } from '../Weapons/accuracy.ts';
import { dress, inHand, newArms, speedOf, stepArms, type ArmsEvent, type ArmsState, type Wears } from '../Weapons/arms.ts';
import type { Flight, HitGroup, Shootable } from '../Weapons/ballistics.ts';
import { weapon } from '../Weapons/defs.ts';
import type { Airborne } from './airborne.ts';
import { Arena, issue } from './arena.ts';
import { hurtDummy, newDummy, pose, stepDummy, type Dummy } from './dummies.ts';
import type { Command, GameEvent, Mark, Session } from './session.ts';

export const DRILLS = ['zhamby', 'blink', 'lure', 'heads', 'volley', 'three'] as const;
export type DrillId = (typeof DRILLS)[number];
/** An exercise; what its numbers mean stands in Config/drills.json. */
export interface DrillDef {
  id: DrillId; /** What comes up: round targets on poles, something that flies, or scarecrows. */ what: 'disc' | 'lure' | 'straw'; gun: string; /** Seconds; 0 if it ends after so many rounds. */ time: number; /** Points for bronze, silver and gold. */ grades: readonly number[]; /** Targets at once. */ many: number; /** Radius of a target. */ r: number;
  /** Degrees to both sides of the middle, distances, heights above the ground, and degrees from one target to the next. */ span: number; near: number; far: number; low: number; high: number; apart: readonly number[];
  /** Points for a target that is hit within `swift` seconds, and for one that took `slow` or more. */ most: number; least: number; swift: number; slow: number; /** Points that a miss costs. */ miss: number;
  /** Points for the trunk of a scarecrow: what it costs where only the head counts, or what it brings. */ body?: number; /** The gun kicks as it does in a match. */ recoil?: boolean; rounds?: number; wait?: readonly number[]; /** Seconds for which a target waits. */ stays?: number; fars?: readonly number[]; /** Points for each of several targets; speed brings the rest when all are down. */ each?: number;
  name: Text3; line: Text3; rule: Text3;
}
const STAGE = values(data.stage), DEFS = data.drills as readonly DrillDef[];
/** Seconds before an exercise begins, and after it in which a press does not count. */
export const READY = STAGE.ready, REST = STAGE.rest, GRADES = 3;
export const drillOf = (id: DrillId): DrillDef => DEFS.find((d) => d.id === id)!;
/** Points for bronze, silver and gold. A finger on glass is asked for less than a mouse. */
export const stepsOf = (id: DrillId, finger: boolean): readonly number[] => drillOf(id).grades.map((g) => Math.ceil(g * (finger ? STAGE.finger : 1)));
/** 0 for none, then bronze, silver and gold. */
export const gradeOf = (id: DrillId, points: number, finger = false): number => stepsOf(id, finger).filter((g) => points >= g).length;

/** Where the player stands, and the way they look at first. */
export interface Stand { x: number; y: number; z: number; yaw: number }
export const standOf = (town: string): Stand | null => { const s = (data.stands as Record<string, readonly number[]>)[town]; return s ? { x: s[0]!, y: s[1]!, z: s[2]!, yaw: s[3]! } : null; };
const TALL = 64;
/** The ground or whatever lies on it, if that is not much higher or lower than where the player stands. */
function groundAt(w: CollisionWorld, x: number, y: number, z: number): number | null { const g = w.ray(v3(x, y, z + 100), v3(x, y, z - 90), MASK.PLAYER); return g.hit && !g.startSolid && Math.abs(g.end.z - z) <= 52 ? g.end.z : null; }
/** For a town that nobody has looked at yet: the place from which one sees farthest to all sides of one way. */
export function findStand(w: CollisionWorld, nav: NavMesh, each = 144): Stand | null {
  let best: Stand | null = null, most = 0;
  for (const a of nav.areas) { if (a.crouch) continue; const nx = Math.max(1, Math.round((a.x1 - a.x0) / each)), ny = Math.max(1, Math.round((a.y1 - a.y0) / each)); for (let i = 0; i < nx * ny; i++) {
    const x = a.x0 + ((a.x1 - a.x0) * ((i % nx) + 0.5)) / nx, y = a.y0 + ((a.y1 - a.y0) * (Math.floor(i / nx) + 0.5)) / ny, z = nav.height(a, x, y); if (w.overlaps(v3(x, y, z + 36.1), 17, 17, 35.9, MASK.PLAYER)) continue;
    for (let yaw = 0; yaw < 360; yaw += 30) { let n = 0; for (const side of [-24, -12, 0, 12, 24]) for (const d of [300, 420, 560]) { const q = (yaw + side) * DEG, px = x + Math.cos(q) * d, py = y + Math.sin(q) * d, g = groundAt(w, px, py, z); if (g !== null && w.visible(v3(x, y, z + TALL), v3(px, py, g + 46)) && w.visible(v3(x, y, z + TALL), v3(px, py, g + 84))) n++; } if (n > most) { most = n; best = { x, y, z: z + 0.03, yaw }; } }
  } } return best;
}

/** Somewhere a target may come up: its middle, the ground under it, and the way to it from the eye. */
interface Place { pos: V3; foot: V3; dir: V3; d: number }
const away = (a: V3, b: V3): number => Math.acos(clamp(dot(a, b), -1, 1)) / DEG;
/** Nothing stands between the eye and a round thing, neither for the eye nor for a bullet. */
function free(w: CollisionWorld, eye: V3, p: V3, r: number): boolean {
  const d = Math.hypot(p.x - eye.x, p.y - eye.y) || 1, sx = (-(p.y - eye.y) / d) * r, sy = ((p.x - eye.x) / d) * r; if (w.overlaps(p, r + 1, r + 1, r + 1, MASK.SHOT)) return false;
  return [p, v3(p.x + sx, p.y + sy, p.z), v3(p.x - sx, p.y - sy, p.z), v3(p.x, p.y, p.z + r), v3(p.x, p.y, p.z - r)].every((q) => w.visible(eye, q, MASK.SHOT | MASK.SIGHT));
}
function placesOf(w: CollisionWorld, s: Stand, def: DrillDef, r: number): Place[] {
  const eye = v3(s.x, s.y, s.z + TALL), out: Place[] = [], straw = def.what === 'straw', wide = Math.max(1, Math.round(def.span / 2)), deep = Math.max(1, Math.round((def.far - def.near) / 40)), levels = straw ? [HEAD] : [0, 1 / 3, 2 / 3, 1].map((k) => lerp(def.low, def.high, k));
  for (let i = -wide; i <= wide; i++) for (let j = 0; j <= deep; j++) {
    const q = (s.yaw + (def.span * i) / wide) * DEG, d = lerp(def.near, def.far, j / deep), x = s.x + Math.cos(q) * d, y = s.y + Math.sin(q) * d, g = groundAt(w, x, y, s.z); if (g === null) continue; if (straw && (w.overlaps(v3(x, y, g + 41), 15, 15, 34, MASK.SHOT | MASK.PLAYER) || ![14, 37, 50].every((h) => free(w, eye, v3(x, y, g + h), 6)))) continue;
    for (const h of levels) { const pos = v3(x, y, g + h); if (free(w, eye, pos, straw ? 5 : r)) out.push({ pos, foot: v3(x, y, g), dir: norm(sub(pos, eye)), d }); }
  }
  return out;
}
/** The space in which the lure flies: the widest stretch of sky or wall before which nothing stands. */
interface Course { mid: number; half: number; d: number; low: number; high: number }
function courseOf(w: CollisionWorld, s: Stand, def: DrillDef, r: number): Course {
  const eye = v3(s.x, s.y, s.z + TALL); let best: Course | null = null;
  for (const d of [def.far, def.far - 50, def.far - 100, def.far - 150]) for (const up of [0, 24, 48]) {
    const ok = (a: number): boolean => { const q = (s.yaw + a) * DEG, x = s.x + Math.cos(q) * d, y = s.y + Math.sin(q) * d; return [0, 0.5, 1].every((k) => free(w, eye, v3(x, y, s.z + up + lerp(def.low, def.high, k)), r)); };
    for (let a = -def.span, from = NaN; a <= def.span + 2; a += 2) { const yes = a <= def.span && ok(a); if (yes && Number.isNaN(from)) from = a; else if (!yes && !Number.isNaN(from)) { const half = (a - 2 - from) / 2; if (!best || half > best.half + 0.5) best = { mid: (a - 2 + from) / 2, half, d, low: def.low + up, high: def.high + up }; from = NaN; } } if (best && best.half >= 20) return best;
  }
  return best ?? { mid: 0, half: 8, d: def.far - 150, low: def.low, high: def.high };
}

export interface Target extends Shootable { /** It can be hit. */ up: boolean; pos: V3; /** The ground under it; nothing where it flies. */ foot: V3 | null; r: number; /** Seconds since it came up, or since it went down. */ t: number }
/** What is said about an exercise: numbers of hits, heads and rounds, shares in percent, times in milliseconds, and the longest row of hits. */
export type FactKey = 'hits' | 'accuracy' | 'average' | 'best' | 'onTarget' | 'heads' | 'rounds' | 'row';
export interface Outcome { id: DrillId; points: number; facts: readonly { key: FactKey; n: number }[]; /** Share of the bullets that hit each of several targets. */ rounds?: readonly number[] }
/** `n`: seconds until it begins, points for what was hit, or points in the end; `row`: hits without a miss before this one; `ms`: how long a target has stood. */
export type DrillEvent = { type: 'drill'; what: 'count' | 'go' | 'down' | 'early' | 'gone' | 'over'; n: number; row: number; p?: V3; ms?: number };

/** Height of the head of a scarecrow. */
const HEAD = 65, /** From here on numbers belong to what is shot at in exercises. */ FIRST = 900, POOL = 4, DISCS = 6;
/** Scarecrows that wait out of sight until an exercise wants them. */
export const strawmen = (): Dummy[] => Array.from({ length: POOL }, (_, i) => Object.assign(newDummy(FIRST + i, { x: 0, y: 0, z: 0, yaw: 0 }), { away: true, state: 'down', swift: STAGE.rise } as const));
const KEEP = B.FIRE | B.INSPECT;

export class Drill implements Session {
  readonly map: MapData; readonly world: CollisionWorld; readonly arena: Arena; readonly people = []; readonly dummies: readonly Dummy[]; readonly targets: readonly Target[]; player: MoveState; arms: ArmsState;
  readonly look = 'att'; readonly hp = 100; readonly dead = 0; readonly blind = 0; shade = 1; readonly spawnYaw: number; time = 0; emit: (e: GameEvent) => void = () => {};
  id: DrillId; /** It waits until the player fires, then a moment goes by before it begins. */ state: 'wait' | 'ready' | 'run' | 'over' = 'wait'; /** Seconds in this state. */ t = 0; points = 0; shots = 0; hits = 0; /** Hits without a miss until now. */ row = 0; /** Signals, scarecrows or waves that are done. */ round = 0; result: Outcome | null = null; /** A finger on glass aims, not a mouse. */ readonly finger: boolean;
  private stand: Stand; private rng: Rng; private chosen: Wears = {}; private places: Place[] = []; private course: Course | null = null; private known = new Map<DrillId, { places: Place[]; course: Course | null }>();
  /** Way to the last target, and that in which the player looks now. */ private last: V3; private view: V3; /** Seconds until the next target, and since the last signal. */ private pause = 0; private calm = 99; private times: number[] = []; private longest = 0; private first = 0; /** Bullets for this scarecrow, and how many of them have hit it. */ private spent = 0; private got = 0; private shares: number[] = []; private waves: readonly number[] = []; private cmd: Command = { buttons: 0, pressed: 0, yaw: 0, pitch: 0, select: null };

  constructor(arena: Arena, id: DrillId, stand: Stand, seed = 1, straw: readonly Dummy[] = strawmen(), finger = false) {
    this.finger = finger; this.arena = arena; this.map = arena.map; this.world = arena.world; this.stand = stand; this.spawnYaw = stand.yaw; this.rng = new Rng(seed); this.id = id; this.dummies = straw; this.player = newMoveState(v3(stand.x, stand.y, stand.z)); this.arms = newArms([weapon(drillOf(id).gun)]); this.last = this.view = forwardVec(0, stand.yaw);
    this.targets = Array.from({ length: DISCS }, (_, i) => { const t: Target = { id: FIRST + 50 + i, surface: surfaceId('wood'), up: false, pos: v3(), foot: null, r: 1, t: 99, hit: (a, b) => { const h = t.up ? rayCapsule(a, b, t.pos, t.pos, t.r) : null; return h && { ...h, group: 'chest' }; } }; return t; }); this.begin('wait');
  }
  get def(): DrillDef { return drillOf(this.id); }
  /** How large a target is. On the small screen of a phone discs and the lure are larger. */
  get r(): number { const { r, what } = this.def; return what !== 'straw' && this.finger ? r * STAGE.wide : r; }
  get air(): Airborne { return this.arena.air; }
  get wears(): Wears { return this.chosen; }
  set wears(w: Wears) { dress(this.arms, w, this.chosen); this.chosen = w; }
  /** Seconds until it begins or ends; null while it waits, or lasts as long as it takes. */
  get left(): number | null { const { time } = this.def; return this.state === 'wait' ? null : this.state === 'ready' ? READY - this.t : this.state === 'over' ? 0 : time ? Math.max(0, time - this.t) : null; }
  /** Milliseconds that a target took until now; 0 before the first one. */
  get average(): number { const { times } = this; return times.length ? (times.reduce((s, x) => s + x, 0) / times.length) * 1000 : 0; }
  /** How far a shot fired now may stray, degrees. */
  get cone(): number { const w = inHand(this.arms).w; return this.def.recoil ? coneOf(w, { ...STILL, maxSpeed: w.speed }, this.arms.heat) : 0; }
  marks(): Mark[] { return []; }
  give(): void {}
  /** The same exercise from the beginning; what it is about has been read already. */
  restart(): void { this.anew('ready'); }
  /** Another exercise. */
  turn(id: DrillId): void { this.id = id; this.anew('wait'); }
  private anew(state: 'wait' | 'ready'): void { this.arena.mend(); this.begin(state); this.emit({ type: 'restart', anew: true }); this.emit({ type: 'spawn' }); }

  private begin(state: 'wait' | 'ready'): void {
    const { id, def } = this; let k = this.known.get(id); if (!k) this.known.set(id, (k = { places: def.what === 'lure' ? [] : placesOf(this.world, this.stand, def, this.r), course: def.what === 'lure' ? courseOf(this.world, this.stand, def, this.r) : null })); this.places = k.places; this.course = k.course;
    this.state = state; this.t = this.points = this.shots = this.hits = this.row = this.round = this.longest = this.first = this.spent = this.got = this.pause = 0; this.calm = 99; this.times = []; this.shares = []; this.result = null; this.last = forwardVec(0, this.stand.yaw); for (const x of this.targets) { x.up = false; x.t = 99; } for (const d of this.dummies) { d.away = true; d.state = 'down'; }
    if (inHand(this.arms).w.id !== def.gun || this.arms.items.length > 1) issue(this.arms, [def.gun]); inHand(this.arms).mag = inHand(this.arms).w.mag; this.waves = Array.from({ length: 8 }, () => this.rng.next());
  }

  tick(c: Command): void {
    const { def, arms } = this, run = this.state === 'run', was = this.t; this.time += DT; this.t += DT; this.calm += DT; this.cmd = c; this.view = forwardVec(c.pitch, c.yaw); dress(arms, this.chosen); for (const x of this.targets) x.t += DT;
    stepPlayer(this.player, { world: this.world, bodies: [], maxSpeed: speedOf(arms), buttons: 0, pressed: 0, yaw: c.yaw, pitch: c.pitch, autoBhop: false, noclip: false, frozen: true, emit: () => {} });
    if (!def.recoil) { inHand(arms).mag = inHand(arms).w.mag; arms.spray = arms.heat = 0; }
    stepArms(arms, { buttons: run ? c.buttons & KEEP : 0, pressed: run ? c.pressed & KEEP : 0, select: null, yaw: c.yaw, pitch: c.pitch, sure: def.recoil ? null : () => ({ yaw: c.yaw, pitch: c.pitch }), rng: this.rng, infinite: true, plenty: true, emit: (e) => this.onArms(e), stance: { ...STILL, maxSpeed: speedOf(arms) } });
    if (!def.recoil) arms.punch = [0, 0]; for (const d of this.dummies) if (!d.away) { stepDummy(d, this.world, this.player.pos, this.emit); if (d.state === 'down' && d.t > STAGE.lies) d.away = true; }
    if (this.state === 'wait') { if (c.pressed & B.FIRE) { this.state = 'ready'; this.t = 0; } else if (c.pressed & B.USE) this.turn(this.next); } else if (this.state === 'ready') { const of = (t: number): number => Math.ceil(((READY - t) / READY) * 3 - 1e-6), n = of(was); if (was === 0 || of(was - DT) !== n) if (n > 0) this.tell('count', n); if (this.t >= READY - 1e-6) this.start(); } else if (this.state === 'run') this.go(); else if (this.t > REST) { if (c.pressed & B.RELOAD) this.restart(); else if (c.pressed & B.USE) this.turn(this.next); }
  }
  /** The exercise after this one. */
  get next(): DrillId { return DRILLS[(DRILLS.indexOf(this.id) + 1) % DRILLS.length]!; }
  private tell(what: DrillEvent['what'], n = 0, p?: V3, t?: number): void { this.emit({ type: 'drill', what, n, row: this.row, ...(p && { p: { ...p } }), ...(t !== undefined && { ms: t * 1000 }) }); }
  private start(): void { this.state = 'run'; this.t = 0; this.tell('go'); if (this.id === 'blink') this.hold(); else this.bring(); if (this.course) this.fly(); }

  // ---- what comes up
  /** One of the places that are neither too near to that direction nor too far from it, nor too near to others; where there is none, the one that fits best. */
  private find(to: V3, lo: number, hi: number, others: readonly V3[] = [], far?: number): Place | null {
    let fits: Place[] = [], least = Infinity; for (const p of this.places) { const a = away(p.dir, to), off = Math.max(0, lo - a, a - hi) + others.reduce((s, o) => s + Math.max(0, lo - away(p.dir, o)) * 4, 0) + (far === undefined ? 0 : Math.round(Math.abs(p.d - far) / 20) * 20); if (off < least - 1e-9) { least = off; fits = [p]; } else if (off <= least + 1e-9) fits.push(p); } return fits.length ? this.rng.pick(fits) : null;
  }
  private bring(): void {
    const { def } = this, [lo, hi] = def.apart as [number, number]; this.first = this.t;
    if (def.what === 'lure') { const x = this.targets[0]!; Object.assign(x, { up: true, t: 0, r: this.r, foot: null }); return; }
    if (def.what === 'straw') { const p = this.find(this.last, lo, hi, [], def.fars?.[this.round]); if (p) this.raise(p); return; }
    const dirs: V3[] = []; for (let i = 0; i < def.many; i++) { const p = this.find(this.id === 'blink' ? this.view : i ? dirs[0]! : this.last, lo, hi, dirs.slice(1)), x = this.targets.find((q) => !q.up && q.t > 1) ?? this.targets.filter((q) => !q.up).sort((a, b) => b.t - a.t)[0]!; if (!p) return; dirs.push(p.dir); Object.assign(x, { up: true, t: 0, r: this.r, pos: { ...p.pos }, foot: { ...p.foot } }); } this.last = dirs.at(-1)!;
  }
  /** A scarecrow stands up, its face to the player. */
  private raise(p: Place): void {
    const d = this.dummies.find((x) => x.away) ?? [...this.dummies].sort((a, b) => b.t - a.t).find((x) => x.state !== 'up' && x.state !== 'rising') ?? this.dummies[0]!, { x, y, z } = p.foot, back = Math.atan2(y - this.stand.y, x - this.stand.x); this.last = p.dir;
    Object.assign(d, { spot: { x, y, z, yaw: back / DEG + 180 }, yaw: back / DEG + 180, state: 'rising', t: 0, hp: Infinity, limit: 1.45, lean: [Math.cos(back) * 1.45, Math.sin(back) * 1.45], leanV: [0, 0], ride: 0, away: false }); d.pos = v3(x, y, z); pose(d); this.emit({ type: 'rise', id: d.id, p: { ...d.pos } });
  }
  private get straw(): Dummy | null { return this.dummies.find((d) => !d.away && (d.state === 'up' || d.state === 'rising')) ?? null; }
  /** It falls over by itself. */
  private fell(d: Dummy, dir: V3): void { d.state = 'up'; d.hp = 1; hurtDummy(d, 60, 'head', dir); }
  /** The next signal comes, but not at once. */
  private hold(): void { const [lo, hi] = this.def.wait as [number, number]; this.pause = this.rng.range(lo, hi); }
  private fly(): void {
    const c = this.course!, w = this.waves, { t } = this, s = clamp(22 / c.half, 1, 1.5), wave = (i: number, lo: number, hi: number): number => Math.sin(t * s * lerp(lo, hi, w[i]!) + w[i + 4]! * Math.PI * 2), a = (this.stand.yaw + c.mid + c.half * (0.62 * wave(0, 1, 1.35) + 0.38 * wave(1, 2.2, 2.9))) * DEG, k = 0.5 + 0.5 * (0.6 * wave(2, 1.2, 1.8) + 0.4 * wave(3, 2.6, 3.6));
    this.targets[0]!.pos = v3(this.stand.x + Math.cos(a) * c.d, this.stand.y + Math.sin(a) * c.d, this.stand.z + lerp(c.low, c.high, k));
  }

  // ---- what happens meanwhile
  private go(): void {
    const { def } = this; if (this.course) this.fly();
    if (this.id === 'blink') { const x = this.targets.find((q) => q.up); if (x && x.t >= def.stays!) { x.up = false; x.t = 0; this.row = 0; this.tell('gone', 0, x.pos); this.done(); } else if (!x && (this.pause -= DT) <= 0) this.bring(); }
    else if (this.id === 'heads') { const d = this.straw; if (d && this.t - this.first >= def.stays!) { this.row = 0; this.tell('gone', 0, v3(d.pos.x, d.pos.y, d.pos.z + HEAD)); this.fell(d, this.last); this.bring(); } }
    else if (this.id === 'volley' && this.spent >= inHand(this.arms).w.mag && this.arms.sinceShot > 0.25) { const d = this.straw; if (d) this.fell(d, this.last); this.done(); }
    if (this.state === 'run' && def.time && this.t >= def.time - 1e-6) this.end();
  }
  /** A signal or a scarecrow is over. */
  private done(): void {
    const { def } = this, of = def.rounds ?? def.fars!.length; if (this.id === 'volley') { this.shares.push(this.got / inHand(this.arms).w.mag); this.spent = this.got = 0; } this.round++; this.calm = 0; if (this.round >= of) this.end(); else if (this.id === 'blink') this.hold(); else this.bring();
  }
  private end(): void {
    const { shots, hits, times } = this, all: Record<FactKey, number> = { hits, heads: hits, rounds: this.round, row: this.longest, accuracy: shots ? (hits / shots) * 100 : 0, average: this.average, best: times.length ? Math.min(...times) * 1000 : 0, onTarget: (hits / Math.ceil((this.def.time || 1) / inHand(this.arms).w.interval)) * 100 };
    for (const x of this.targets) if (x.up) { x.up = false; x.t = 0; } const d = this.straw; if (d) this.fell(d, this.last); this.state = 'over'; this.t = 0; this.result = { id: this.id, points: this.points, facts: FACTS[this.id].map((key) => ({ key, n: all[key] })), ...(this.shares.length && { rounds: this.shares }) }; this.tell('over', this.points);
  }

  // ---- shots
  private onArms(e: ArmsEvent): void { this.emit(e); if (e.type !== 'fire') return; const flights = this.arena.volley(eyePos(this.player), e.dirs, e.w, [...this.targets, ...this.dummies.filter((d) => !d.away && (d.state === 'up' || d.state === 'rising'))]); this.emit({ type: 'shot', w: e.w, flights, tracer: e.tracer }); this.land(flights); }
  private land(flights: readonly Flight[]): void {
    this.shots++; this.spent++; let good = false, body = false; this.arena.spend(flights, (id, damage, group, dir, p) => { const x = this.targets.find((t) => t.id === id); if (x) good = this.struck(x, damage, p) || good; else { const d = this.dummies.find((q) => q.id === id)!; if (this.straws(d, damage, group, dir, p)) good = true; else body = true; } });
    if (good) { this.hits++; this.got++; this.row++; this.longest = Math.max(this.longest, this.row); return; } this.row = 0; if (body) return;
    if (this.id === 'blink' && !this.targets.some((x) => x.up)) { if (this.calm >= STAGE.grace) { this.tell('early'); this.done(); } } else this.gain(-this.def.miss);
  }
  private gain(n: number): number { const was = this.points; this.points = Math.max(0, was + n); return n; }
  /** What a target is worth after so many seconds. */
  private worth(t: number): number { const { most, least, swift, slow } = this.def; return Math.round(lerp(most, least, saturate((t - swift) / (slow - swift)))); }
  /** A bullet meets a round target or the lure. */
  private struck(x: Target, damage: number, p: V3): boolean {
    const { def } = this; if (!x.up) return false; if (def.what === 'lure') { this.gain(def.most); this.emit({ type: 'hit', id: x.id, group: 'chest', damage, killed: false, p }); return true; }
    const { t } = x; x.up = false; x.t = 0; const rest = this.targets.some((q) => q.up), all = this.t - this.first, n = def.each ? def.each + (rest ? 0 : this.worth(all)) : this.worth(t); this.gain(n); if (!rest) this.times.push(def.each ? all : t); this.emit({ type: 'hit', id: x.id, group: 'chest', damage, killed: true, p }); this.tell('down', n, x.pos, t);
    if (this.id === 'blink') this.done(); else if (!rest) { this.round++; this.bring(); } return true;
  }
  /** A bullet meets a scarecrow. True if that is what was wanted. */
  private straws(d: Dummy, damage: number, group: HitGroup, dir: V3, p: V3): boolean {
    const { def } = this, head = group === 'head'; if (d.state === 'rising') d.state = 'up'; d.hp = Infinity; if (def.recoil) { hurtDummy(d, damage, group, dir); this.gain(head ? def.most : group === 'chest' || group === 'stomach' ? def.body! : def.least); this.emit({ type: 'hit', id: d.id, group, damage, killed: false, p }); return true; }
    if (!head) { hurtDummy(d, damage, group, dir); this.gain(-def.body!); this.emit({ type: 'hit', id: d.id, group, damage, killed: false, p }); return false; }
    const t = this.t - this.first, n = this.worth(t); d.hp = 1; hurtDummy(d, Math.max(damage, 2), 'head', dir); this.gain(n); this.times.push(t); this.emit({ type: 'hit', id: d.id, group, damage, killed: true, p }); this.tell('down', n, v3(d.pos.x, d.pos.y, d.pos.z + HEAD), t); this.round++; this.bring(); return true;
  }
}
const FACTS: Record<DrillId, readonly FactKey[]> = { zhamby: ['hits', 'accuracy', 'average'], blink: ['average', 'best', 'hits'], lure: ['onTarget', 'hits', 'row'], heads: ['heads', 'accuracy', 'average'], volley: ['accuracy', 'hits', 'row'], three: ['rounds', 'accuracy', 'average'] };
/** Somebody who stands and does not move. */
const STILL = { speed: 0, maxSpeed: 1, grounded: true, ladder: false, duck: 0, sinceLand: 9, landSpeed: 0, scoped: false };
