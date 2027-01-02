/**
 * Shows what a reel has kept as if it were played once more: everybody moves as they did, every shot is fired again, and
 * time goes slowly where somebody falls. It looks like any other session, so that the screen and the loudspeakers need not
 * know the difference; the match itself goes on behind it and is not touched.
 */
import { DT } from '../Config/index.ts';
import { Airborne, type AirEvent } from '../Game/airborne.ts';
import { newFighter, type Fighter } from '../Game/fighter.ts';
import { finishAt } from '../Game/finery.ts';
import type { GameEvent, Mark, Session } from '../Game/session.ts';
import type { MapData } from '../Maps/types.ts';
import type { Look } from '../Models/wear.ts';
import { clamp } from '../Physics/vec.ts';
import type { CollisionWorld } from '../Physics/world.ts';
import type { MoveState } from '../Player/moveState.ts';
import { carried, inHand, type ArmsState, type Wears } from '../Weapons/arms.ts';
import { WEAPONS } from '../Weapons/defs.ts';
import { AT, BIT, lasting, paceAt, ROW, type Clip, type Cut, type Flung, type Frame, type Happening, type Laid } from './reel.ts';

/** Where it is shown. */
export interface Scene { readonly map: MapData; readonly world: CollisionWorld }
/** Seconds of the clock on the wall in which a cut grows bright and dark. */
const BRIGHT = 0.28, DARK = 0.16;
/** The pace of time is looked at anew after so many seconds. */
const FINE = 1 / 120;

export class Film implements Session {
  readonly map: MapData; readonly world: CollisionWorld; readonly dummies = []; people: Fighter[] = []; air: Airborne; readonly blind = 0; shade = 1; readonly drops = false; wears: Wears = {}; readonly hp = 100; readonly dead = 0; readonly spawnYaw = 0; readonly cone = 0; emit: (e: GameEvent) => void = () => {};
  readonly clip: Clip; /** Through whose eyes it is seen. */ readonly hero: Fighter; /** The cut that is shown. */ scene = 0; over = false; /** Place of the picture between the last two ticks, 0..1. */ alpha = 0; /** How fast time goes by now. */ pace = 1; /** Seconds of the clock on the wall that all of it takes. */ readonly lasts: number;
  private cast = new Map<number, Fighter>(); private i = 0; private e = 0; private g = 0; private cut: Cut; /** The last fall of all. */ private end: number; /** Seconds since this cut has begun, and how many it takes. */ private since = 0; private takes = 0;
  constructor(clip: Clip, { map, world }: Scene) {
    this.map = map; this.world = world; this.clip = clip; this.cut = clip.cuts[0]!; this.end = clip.cuts.at(-1)?.falls.at(-1) ?? 0; this.lasts = lasting(clip.cuts); this.air = this.sky(); this.hero = this.actor(clip.hero); this.enter(0);
  }
  get player(): MoveState { return this.hero.player; }
  get arms(): ArmsState { return this.hero.arms; }
  get look(): Look { return this.hero.look; }
  /** The bomb, where it lies. */
  get laid(): Laid | null { return this.cut.frames[this.i]!.b; }
  /** How many of the things for which the hero is praised have happened by now. */
  get fallen(): number { const t = this.cut.frames[this.i]!.t + 1e-6; return this.clip.falls.filter((d) => d.t <= t).length; }
  /** The time in the match that is shown. */
  get now(): number { return this.cut.frames[this.i]!.t + this.alpha * DT; }
  /** 0: bright, 1: dark, as between two cuts. */
  get dusk(): number { return this.over ? 1 : clamp(Math.max(1 - this.since / BRIGHT, 1 - (this.takes - this.since) / DARK), 0, 1); }

  /** Goes on by `dt` seconds of the clock on the wall; `each` is called after every tick of the match. */
  advance(dt: number, each: () => void): void {
    for (let left = dt; left > 1e-9 && !this.over; left -= FINE) { const h = Math.min(left, FINE); this.since += h; this.pace = paceAt(this.now, this.cut.falls, this.end); this.alpha += (h * this.pace) / DT; while (this.alpha >= 1 && !this.over) { this.alpha -= 1; if (this.step()) each(); } }
    if (this.over) this.alpha = 0;
  }
  /** One tick; false when the last one of all is over. */
  private step(): boolean {
    const { cut } = this, f = cut.frames[this.i + 1]; if (!f) { if (this.scene + 1 >= this.clip.cuts.length) { this.over = true; return false; } this.enter(this.scene + 1); return true; }
    this.i++; this.put(f); this.air.tick(this.hear); for (let o = cut.flung[this.g]; o && o.t <= f.t; o = cut.flung[++this.g]) this.throws(o, f.t); for (let o = cut.events[this.e]; o && o.t <= f.t; o = cut.events[++this.e]) this.again(o); return true;
  }
  /** Goes to another place and time: the sky is as it was there, and nobody has done anything yet. */
  private enter(n: number): void {
    const cut = (this.cut = this.clip.cuts[n]!), f = cut.frames[0]!; this.scene = n; this.i = this.e = this.g = 0; this.alpha = this.since = 0; this.takes = lasting([cut], this.end); cut.flung.sort((a, b) => a.t - b.t); for (const o of this.cast.values()) o.dead = 0; this.put(f); this.air = this.sky();
    for (let o = cut.flung[0]; o && o.t <= f.t; o = cut.flung[++this.g]) this.throws(o, f.t); while (cut.events[this.e] && cut.events[this.e]!.t <= f.t) this.e++;
  }
  /** Glass that is whole today does not stop what has broken it then. */
  private sky(): Airborne { const { map, world } = this; return new Airborne({ map, world, smash: (brush) => map.glass.some((g) => g.brush === brush && g.breakable) }); }
  private throws(o: Flung, now: number): void { this.air.toss(o.w, o.from, this.of(o.by), this.hear, Math.max(0, now - o.t), o.gun); }
  private readonly hear = (e: AirEvent): void => { if (e.type === 'burst' && e.w.damage && e.w.grenade!.trigger !== 'impact') this.air.blow(e.p, e.w.grenade!.radius); this.emit(e); };
  private actor(place: number): Fighter { let f = this.cast.get(place); if (!f) { const { id, name, team, look } = this.clip.cast[place]!; f = newFighter({ id, name, team, look, kind: 'far' }, ['qanjar']); this.cast.set(place, f); } return f; }
  private of(id: number): Fighter | null { return this.people.find((f) => f.id === id) ?? null; }
  /** Everybody is where they were. */
  private put({ d }: Frame): void {
    const l: Fighter[] = []; for (let i = 0; i < d.length; i += ROW) {
      const f = this.actor(d[i + AT.who]!), s = f.player, a = f.arms, bits = d[i + AT.bits]!, down = (bits & BIT.down) !== 0, w = WEAPONS[d[i + AT.gun]!]!; l.push(f); if (f.dead > 0 && !down) f.life++; f.dead = down ? 1 : 0; f.works = (bits & BIT.works) !== 0;
      s.pos.x = d[i + AT.x]!; s.pos.y = d[i + AT.y]!; s.pos.z = d[i + AT.z]!; s.vel.x = d[i + AT.vx]!; s.vel.y = d[i + AT.vy]!; s.vel.z = d[i + AT.vz]!; s.onGround = (bits & BIT.ground) !== 0; s.onLadder = (bits & BIT.ladder) !== 0; s.ducked = (bits & BIT.ducked) !== 0; s.duck = d[i + AT.duck]!; s.gait = d[i + AT.gait]!; s.eyeLag = d[i + AT.lag]!;
      f.yaw = d[i + AT.yaw]!; f.pitch = d[i + AT.pitch]!; f.hp = d[i + AT.hp]!; f.blind = d[i + AT.blind]!; if (inHand(a).w !== w) { a.items = [carried(w)]; a.active = a.previous = 0; } const c = inHand(a); c.mag = d[i + AT.mag]!; c.skin = finishAt(d[i + AT.skin]!); a.zoom = d[i + AT.zoom]!; a.punch[0] = d[i + AT.up]!; a.punch[1] = d[i + AT.left]!;
    } this.people = l;
  }
  /** Something happens again, and the same people do it that are seen here. */
  private again({ who, e }: Happening): void {
    if (e.type === 'kill') { const f = this.of(e.who.id), by = e.by && this.of(e.by.id); if (f) this.emit({ ...e, who: f, by, aid: e.aid && this.of(e.aid.id) }); return; }
    if (e.type === 'bomb') { this.emit({ ...e, who: e.who && this.of(e.who.id) }); return; }
    const f = this.of(who); if (!f) return; if (e.type === 'shot') for (const x of e.flights) this.air.pierce(x.from, x.end); this.emit({ type: 'person', who: f, e });
  }
  // nobody plays here
  marks(): Mark[] { return []; } tick(): void {} give(): void {} restart(): void {}
}
