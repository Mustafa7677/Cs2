/**
 * The best moment of a match, kept while the match is played. Of everybody the last few seconds are remembered: where they
 * are, where they look, what their hands do, every shot. Whenever somebody is brought down, what lies around that moment is
 * cut out and kept for whoever has done it. After a round only the best of it stays, if nothing before was better.
 */
import { DT } from '../Config/index.ts';
import type { Shell } from '../Game/airborne.ts';
import { foes, type Fighter } from '../Game/fighter.ts';
import { finishNo } from '../Game/finery.ts';
import type { Match } from '../Game/match.ts';
import { HOW, type GameEvent } from '../Game/session.ts';
import type { Look } from '../Models/wear.ts';
import { smooth } from '../Physics/vec.ts';
import { inHand } from '../Weapons/arms.ts';
import type { WeaponDef } from '../Weapons/defs.ts';
import type { Launch } from '../Weapons/lob.ts';

/** Seconds that belong to a fall, before it and after it; two falls with less than that between them are shown in one go. */
export const BEFORE = 1.8, AFTER = 0.9; const NEAR = 0.7;
/** Seconds that are remembered, and for which something thrown may still be seen: smoke hangs longest. */
const HELD = BEFORE + AFTER + NEAR + 0.4, HANGS = 26;
/** Where there are no rounds, whoever falls later than this after the last one begins something new, seconds. */
const LATER = 8;
/** The longest film, seconds, and how far what belongs to one fall is shortened for that. */
export const MOST = 11; const SHORT = 0.5;
/** Time goes so slowly around a fall, and around the last one; seconds of the match before and after it for which it does. */
const SLOW = { pace: 0.42, before: 0.05, after: 0.2 } as const, LAST = { pace: 0.26, before: 0.08, after: 0.42 } as const, EASE = 0.06;

/** Numbers that are kept of somebody, in this order. */
export const ROW = 21, AT = { who: 0, bits: 1, x: 2, y: 3, z: 4, vx: 5, vy: 6, vz: 7, yaw: 8, pitch: 9, duck: 10, gait: 11, hp: 12, gun: 13, skin: 14, zoom: 15, up: 16, left: 17, mag: 18, blind: 19, lag: 20 } as const;
export const BIT = { ground: 1, ladder: 2, down: 4, ducked: 8, /** Hands on the bomb. */ works: 16 } as const;
export interface Actor { readonly id: number; readonly name: string; readonly team: number; readonly look: Look; /** A person, whoever plays them. */ readonly human: boolean }
/** The bomb where it ticks; `dead`: it has been made harmless. */
export interface Laid { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number; readonly dead: boolean }
/** Everybody at one moment, a row for each of them, and the bomb once it lies. */
export interface Frame { readonly t: number; readonly d: Float32Array; readonly b: Laid | null }
/** Something that somebody has done; `who` is a number, 0 for nobody. */
export interface Happening { readonly t: number; readonly who: number; readonly e: GameEvent }
export interface Flung { readonly t: number; readonly by: number; readonly w: WeaponDef; readonly from: Launch; readonly gun: WeaponDef | null }
/** What a moment is praised for. */
export interface Deed { readonly t: number; readonly what: 'fall' | 'defused'; /** Who has fallen, or 0. */ readonly who: number; readonly head: boolean; readonly how: number; readonly w: WeaponDef | null; /** Nobody else of their side stood any more. */ readonly alone: boolean; /** So many of the others still stood before it. */ readonly against: number }
export interface Cut { from: number; to: number; frames: Frame[]; events: Happening[]; flung: Flung[]; falls: number[] }
export interface Clip { /** Places in the cast. */ hero: number; cast: readonly Actor[]; cuts: Cut[]; falls: Deed[]; score: number }

/** What is remembered of the hands and feet of everybody. */
const SHOWN = new Set<GameEvent['type']>(['draw', 'fire', 'dry', 'cycle', 'reload', 'shellStart', 'shell', 'shellEnd', 'break', 'swing', 'strike', 'zoom', 'inspect', 'pin', 'throw', 'shot', 'cut', 'footstep', 'jump', 'land', 'splash']);

/** How fast time goes by at `t`, for the falls of one cut; the last of `all` is the last of the film. */
export function paceAt(t: number, falls: readonly number[], end: number): number {
  let k = 1; for (const f of falls) { const s = f === end ? LAST : SLOW, a = smooth((t - (f - s.before - EASE)) / EASE), b = 1 - smooth((t - (f + s.after)) / (EASE * 3)); k = Math.min(k, 1 + (s.pace - 1) * Math.min(a, b)); } return k;
}
/** Seconds that it takes to show these; `end`: the last fall of the film to which they belong. */
export function lasting(l: readonly Pick<Cut, 'from' | 'to' | 'falls'>[], end = l.at(-1)?.falls.at(-1) ?? 0): number { let sum = 0; for (const c of l) for (let t = c.from; t < c.to; t += DT) sum += DT / paceAt(t, c.falls, end); return sum; }
/** What belongs to these falls, when each of them gets a share `k` of its time. */
function windows(falls: readonly number[], k: number): Pick<Cut, 'from' | 'to' | 'falls'>[] {
  const out: Pick<Cut, 'from' | 'to' | 'falls'>[] = []; for (const t of falls) { const last = out.at(-1), from = t - BEFORE * k, to = t + AFTER * k; if (last && from <= last.to + NEAR * k) { last.to = to; last.falls.push(t); } else out.push({ from, to, falls: [t] }); } return out;
}
/** What a deed is worth. A film is made of the ones that are worth most together. */
function worth(d: Deed, before: Deed | undefined): number {
  if (d.what === 'defused') return 14 + 8 * d.against; const gap = before ? d.t - before.t : Infinity, { w } = d;
  return 10 + (d.head ? 3 : 0) + (d.how & HOW.BARE ? 5 : 0) + (d.how & HOW.WALL ? 4 : 0) + (d.how & HOW.SMOKE ? 4 : 0) + (d.how & HOW.BLIND ? 4 : 0) + (w?.melee ? 7 : w?.class === 'taser' ? 6 : w?.grenade ? 2 : w?.slot === 2 ? 1.5 : 0) + (gap < 1.5 ? 5 : gap < 4 ? 2.5 : 0) + (d.alone ? 3 + 3 * Math.min(4, d.against) : 0);
}
/** Several who fall by the same hand are worth more than each of them alone. */
const ROWS = [0, 0, 7, 16, 28, 44] as const;

/** What one of them has done in this round or life. */
interface Act { hero: number; deeds: Deed[]; cuts: Cut[] }
interface Due { act: Act; t: number; to: number }

export class Reel {
  private m: Match; private cast: Actor[] = []; private places = new Map<string, number>(); private frames: Frame[] = []; private events: Happening[] = []; private flung: Flung[] = []; private seen = new WeakSet<Shell>();
  private acts = new Map<number, Act>(); private due: Due[] = []; /** The side that has won the round, once it is over. */ private side = 0; private over = false; private top: Clip | null = null; private laid: Laid | null = null;
  constructor(m: Match) { this.m = m; }
  /** Seconds that are remembered now. */
  get held(): number { return this.frames.length ? this.m.time - this.frames[0]!.t : 0; }

  /** Everything that happens in the match. */
  on(e: GameEvent): void {
    const { m } = this, t = m.time;
    switch (e.type) {
      case 'restart': this.close(); if (e.anew) this.top = null; this.forget(); return;
      case 'siege': if (e.stage === 'over') { this.over = true; this.side = m.siege?.winner ?? 0; } else if (e.stage === 'warm') { this.acts.clear(); this.due = []; } return;
      case 'kill': this.events.push({ t, who: 0, e }); this.fell(e); return;
      case 'bomb': this.events.push({ t, who: e.who?.id ?? 0, e }); if (e.what === 'defused' && e.who) this.deed(e.who, { t, what: 'defused', who: 0, head: false, how: 0, w: null, ...this.stand(e.who) }); return;
      case 'person': if (SHOWN.has(e.e.type)) this.events.push({ t, who: e.who.id, e: e.e }); return;
      default: if (SHOWN.has(e.type)) this.events.push({ t, who: m.me.id, e });
    }
  }
  /** Call after every tick. */
  sample(): void {
    const { m } = this, t = m.time, ends = m.phase === 'end';
    for (const s of m.air.shells) if (!this.seen.has(s)) { this.seen.add(s); this.flung.push({ t: t - s.body.age, by: s.by?.id ?? 0, w: s.w, from: s.from, gun: s.gun }); }
    if (!ends || this.due.length) this.frames.push(this.look(t)); const old = t - HELD; if (this.frames[0] && this.frames[0].t < old) this.frames.shift(); while (this.events[0] && this.events[0].t < old) this.events.shift(); while (this.flung[0] && this.flung[0].t < t - HANGS) this.flung.shift();
    // whoever has won stands still from now on
    if (ends) for (const d of this.due) d.to = Math.min(d.to, t + 0.1); if (this.due.length && this.due.some((d) => t >= d.to)) { const now = this.due.filter((d) => t >= d.to); this.due = this.due.filter((d) => t < d.to); for (const d of now) this.cut(d); }
  }
  /** Has anybody done something that is worth a film? */
  get any(): boolean { return this.top !== null || this.acts.size > 0; }
  /** The best moment until now. */
  best(): Clip | null { const t = this.m.time; for (const d of this.due) this.cut({ ...d, to: Math.min(d.to, t) }); this.due = []; this.close(); return this.top; }

  private forget(): void { this.frames = []; this.events = []; this.flung = []; this.acts.clear(); this.due = []; this.over = false; this.side = 0; }
  /** Their place in the cast; whoever changes sides plays another part. */
  private place(f: Fighter): number { const key = `${f.id}:${f.team}:${f.look}:${f.name}`; let i = this.places.get(key); if (i === undefined) { i = this.cast.length; this.places.set(key, i); this.cast.push({ id: f.id, name: f.name, team: f.team, look: f.look, human: !this.m.bot(f) }); } return i; }
  /** One and the same thing for as long as it lies there. */
  private device(): Laid | null { const s = this.m.siege, b = s?.bomb, was = this.laid; if (!b?.set || s!.cause === 'blown') return (this.laid = null); const dead = s!.cause === 'defused', { x, y, z } = b.p; return was && was.dead === dead && was.x === x && was.y === y && was.z === z ? was : (this.laid = { x, y, z, yaw: b.yaw, dead }); }
  private look(t: number): Frame {
    const l = this.m.all, d = new Float32Array(l.length * ROW); let i = 0;
    for (const f of l) {
      const s = f.player, { pos: p, vel: v } = s, a = f.arms, c = inHand(a); d[i + AT.who] = this.place(f); d[i + AT.bits] = (s.onGround ? BIT.ground : 0) | (s.onLadder ? BIT.ladder : 0) | (f.dead > 0 ? BIT.down : 0) | (s.ducked ? BIT.ducked : 0) | (f.works ? BIT.works : 0); d[i + AT.x] = p.x; d[i + AT.y] = p.y; d[i + AT.z] = p.z; d[i + AT.vx] = v.x; d[i + AT.vy] = v.y; d[i + AT.vz] = v.z; d[i + AT.yaw] = f.yaw; d[i + AT.pitch] = f.pitch;
      d[i + AT.duck] = s.duck; d[i + AT.gait] = s.gait; d[i + AT.hp] = f.hp; d[i + AT.gun] = c.w.n; d[i + AT.skin] = finishNo(c.skin); d[i + AT.zoom] = a.zoom; d[i + AT.up] = a.punch[0]; d[i + AT.left] = a.punch[1]; d[i + AT.mag] = c.mag; d[i + AT.blind] = f.blind; d[i + AT.lag] = s.eyeLag; i += ROW;
    } return { t, d, b: this.device() };
  }
  /** Is anybody of their side left, and how many are against them? */
  private stand(f: Fighter): Pick<Deed, 'alone' | 'against'> { const l = this.m.all.filter((o) => o !== f && o.dead <= 0); return { alone: f.team > 0 && !l.some((o) => o.team === f.team) && this.m.all.some((o) => o !== f && o.team === f.team), against: l.filter((o) => foes(f, o)).length }; }

  private fell(e: Extract<GameEvent, { type: 'kill' }>): void {
    const { m } = this, t = m.time, { who, by } = e; for (const d of this.due) if (this.cast[d.act.hero]?.id === who.id) d.to = Math.min(d.to, t - DT); /* their own end is no part of it */ if (!m.siege) { const a = this.acts.get(who.id); if (a) this.end(who.id, a); }
    if (!by || by === who || !foes(by, who) || m.warm || this.over || m.siege?.done) return; const { alone, against } = this.stand(by); this.deed(by, { t, what: 'fall', who: who.id, head: e.head, how: e.how, w: e.w, alone, against: against + (who.dead > 0 ? 1 : 0) });
  }
  private deed(f: Fighter, d: Deed): void {
    if (this.m.warm || this.over) return; let a = this.acts.get(f.id); if (a && !this.m.siege && d.t - a.deeds.at(-1)!.t > LATER) { this.end(f.id, a); a = undefined; } const hero = this.place(f); if (!a || a.hero !== hero) { a = { hero, deeds: [], cuts: [] }; this.acts.set(f.id, a); } a.deeds.push(d); this.due.push({ act: a, t: d.t, to: d.t + AFTER });
  }
  /** What lies around a deed is taken out of what is remembered. */
  private cut({ act, t, to }: Due): void {
    const last = act.cuts.at(-1), from = Math.max(this.frames[0]?.t ?? t, t - BEFORE), on = !!last && from <= last.to + NEAR, a = on ? last!.to : from - DT, within = (x: { t: number }): boolean => x.t > a && x.t <= to + DT; const frames = this.frames.filter(within), events = this.events.filter((x) => (on ? x.t > a : x.t >= from) && x.t <= to), flung = this.flung.filter((x) => x.t <= to);
    if (!on) { act.cuts.push({ from, to, frames, events, flung, falls: [t] }); return; } const c = last!, end = c.frames.at(-1)?.t ?? -Infinity; c.frames.push(...frames.filter((x) => x.t > end)); c.events.push(...events); c.flung.push(...flung.filter((x) => !c.flung.includes(x))); c.to = Math.max(c.to, to); c.falls.push(t);
  }
  /** The round is over for everybody. */
  private close(): void { for (const [id, a] of [...this.acts]) this.end(id, a); }
  /** One act is over: it stays when it is the best one until now. */
  private end(id: number, a: Act): void {
    this.acts.delete(id); for (const d of this.due.filter((x) => x.act === a)) this.cut({ ...d, to: Math.min(d.to, this.m.time) }); this.due = this.due.filter((x) => x.act !== a); const cuts = a.cuts.filter((c) => c.frames.length > 1); if (!cuts.length) return;
    const hero = this.cast[a.hero]!, deeds = a.deeds, n = deeds.filter((d) => d.what === 'fall').length, score = (deeds.reduce((s, d, i) => s + worth(d, deeds[i - 1]), 0) + ROWS[Math.min(n, ROWS.length - 1)]!) * (hero.human ? 1.25 : 1) * (this.side && this.side === hero.team ? 1.15 : 1) + (this.m.phase === 'end' ? 5 : 0);
    if (score > (this.top?.score ?? 0)) this.top = trimmed({ hero: a.hero, cast: this.cast, cuts, falls: deeds, score });
  }
}

/** Makes it short enough: every fall gets less time, and if that does not help the first ones are left out. */
function trimmed(c: Clip): Clip {
  let falls = c.falls, k = 1, w = windows(falls.map((d) => d.t), k); while (lasting(w) > MOST && falls.length > 1) { if (k > SHORT + 0.01) k -= 0.05; else falls = falls.slice(1); w = windows(falls.map((d) => d.t), k); }
  const cuts = w.flatMap((x): Cut[] => { const o = c.cuts.find((y) => y.falls.includes(x.falls[0]!)); if (!o) return []; const from = Math.max(x.from, o.from), to = Math.min(x.to, o.to), pad = DT * 1.5; return [{ from, to, falls: x.falls, frames: o.frames.filter((f) => f.t > from - pad && f.t < to + pad), events: o.events.filter((e) => e.t >= from && e.t <= to), flung: o.flung.filter((g) => g.t <= to) }]; });
  return { ...c, falls, cuts };
}
