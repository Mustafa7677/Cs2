/**
 * What a player earns by playing: experience and levels, a rank that rises and falls with matches, tasks of the day, medals, and finishes for weapons.
 * Nothing of it changes how somebody shoots. Knows nothing about screens or about where it is stored.
 */
import data from '../Config/career.json' with { type: 'json' };
import { values } from '../Config/params.ts';
import { MAP_IDS } from '../Maps/registry.ts';
import type { Text3 } from '../Maps/types.ts';
import { isGun, isWeapon, type WeaponDef } from '../Weapons/defs.ts';
import { STAGES, TIERS } from './cup.ts';
import { DRILLS, gradeOf, type DrillId, type Outcome } from './drill.ts';
import type { Fighter } from './fighter.ts';
import { dressable, FINISHES, type Need } from './finery.ts';
import type { Match } from './match.ts';
import { HOW, type GameEvent } from './session.ts';
import { kindOf } from './terms.ts';

export { dressable, FINISHES, type Need } from './finery.ts';

/** Everything that is counted. */
export const DEEDS = ['kills', 'heads', 'deaths', 'assists', 'shots', 'hits', 'pistol', 'smg', 'rifle', 'sniper', 'shotgun', 'lmg', 'blade', 'blast', 'walls', 'rounds', 'roundsWon', 'stars', 'aces', 'clutches', 'plants', 'defusals', 'matches', 'wins', 'races', 'trials', 'tasks', 'seconds'] as const;
export type Deed = (typeof DEEDS)[number];
export type Tally = Record<Deed, number>;
/** A task of a day, and how far it is. */
export interface Task { id: string; deed: Deed; of: number; have: number }
export interface Career {
  v: 1; xp: number; /** Strength in competitive matches. */ rating: number; /** How many of them have been played. */ placed: number; tally: Tally;
  /** Falls by each weapon, and matches won in each town. */ guns: Record<string, number>; towns: Record<string, number>; /** Longest row of falls without one of the own, and most falls in a match. */ streak: number; most: number; /** Most points in each exercise for the aim, with a mouse and with a finger. */ trials: Partial<Record<DrillId, [number, number]>>; /** Cups that have been won, from the easiest to the hardest. */ cups: number[];
  /** The day to which the tasks belong. */ day: string; tasks: Task[]; /** The finish that each weapon wears. */ wears: Record<string, string>; /** The player has looked at what is new since then. */ fresh: boolean;
}

const XP = values(data.xp), LEVEL = values(data.level), RANK = values(data.rank), STRENGTH = data.strength.value;
/** How strong a side of bots is taken to be, by the strength that was chosen for them. */
export const BOTS: readonly number[] = RANK.bots;
/** What a task of the day brings, and what more when all of them are done. */
export const XP_TASK = XP.task, XP_DAY = XP.day;
/** Names of the ranks, and the rating from which on each is given. */
export const RANKS = data.ranks as readonly { from: number; name: Text3 }[];
/** Matches before a rank is told. */
export const PLACING = RANK.placing;
export const GRADES = 3;
interface MedalDef { id: string; deed?: Deed; count?: 'towns' | 'streak' | 'trials'; steps: readonly number[]; name: Text3; line: Text3 }
export const MEDALS = data.medals as readonly MedalDef[];
/** Three shelves of tasks; every day takes one from each. */
const SHELVES = data.tasks as readonly (readonly { id: string; deed: Deed; of: number; line: Text3 }[])[];
export const TASKS = SHELVES.flat();

const none = (): Tally => Object.fromEntries(DEEDS.map((d) => [d, 0])) as Tally;
export const newCareer = (): Career => ({ v: 1, xp: 0, rating: RANK.start, placed: 0, tally: none(), guns: {}, towns: {}, streak: 0, most: 0, trials: {}, cups: TIERS.map(() => 0), day: '', tasks: [], wears: {}, fresh: false });

/** Makes a valid career of whatever was stored. */
export function careerOf(raw: unknown): Career {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Career, unknown>>, c = newCareer(), fine = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0, some = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
  for (const k of ['xp', 'rating', 'placed', 'streak', 'most'] as const) if (fine(r[k])) c[k] = Math.floor(r[k]);
  const t = some(r.tally); for (const d of DEEDS) if (fine(t[d])) c.tally[d] = Math.floor(t[d]);
  for (const [id, n] of Object.entries(some(r.guns))) if (isWeapon(id) && fine(n)) c.guns[id] = Math.floor(n); for (const [id, n] of Object.entries(some(r.towns))) if (MAP_IDS.includes(id) && fine(n)) c.towns[id] = Math.floor(n);
  if (Array.isArray(r.cups)) c.cups = c.cups.map((_, i) => { const n: unknown = (r.cups as unknown[])[i]; return fine(n) ? Math.floor(n) : 0; }); const b = some(r.trials); for (const id of DRILLS) { const x = b[id]; if (Array.isArray(x)) c.trials[id] = [0, 1].map((i) => (fine(x[i]) ? Math.floor(x[i]) : 0)) as [number, number]; }
  for (const [id, f] of Object.entries(some(r.wears))) if (dressable(id) && FINISHES.some((x) => x.id === f)) c.wears[id] = f as string;
  if (typeof r.day === 'string' && Array.isArray(r.tasks) && tasksOf(r.day).length) { today(c, r.day); for (const x of c.tasks) { const was = (r.tasks as (Partial<Task> | null)[]).find((y) => y?.id === x.id); if (was && fine(was.have)) x.have = Math.min(x.of, Math.floor(was.have)); } }
  c.fresh = r.fresh === true; return c;
}

/** The level of so much experience, how much of the next one is there, and how much it asks for. */
export function levelOf(xp: number): { level: number; into: number; of: number } {
  let level = 1, into = xp; for (;;) { const of = Math.min(LEVEL.most, LEVEL.first + LEVEL.more * (level - 1)); if (into < of) return { level, into, of }; into -= of; level++; }
}

/** The rank, how far the player is into it, and how long it is; nothing before enough matches were played. */
export function rankOf(c: Pick<Career, 'rating' | 'placed'>): { index: number; name: Text3; into: number; of: number } | null {
  if (c.placed < PLACING) return null; let index = 0; while (index + 1 < RANKS.length && c.rating >= RANKS[index + 1]!.from) index++; const r = RANKS[index]!, next = RANKS[index + 1]; return { index, name: r.name, into: Math.max(0, c.rating - r.from), of: next ? next.from - r.from : 0 };
}
/** How much a match of so many rounds against rivals of this strength changes the rating. */
export function swing(rating: number, theirs: number, won: boolean, goal: number): number {
  const hope = 1 / (1 + 10 ** ((theirs - rating) / 400)), d = (won ? 1 - hope : -hope) * RANK.step * (goal >= 13 ? 1 : 2 / 3); return won ? Math.max(1, Math.round(d)) : Math.min(-1, Math.round(d));
}

/** The date where the player is. */
export const dayOf = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** The tasks of a day. One follows after another on each shelf, so none comes back before all others were there. */
export function tasksOf(day: string): Task[] {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(day); if (!m) return []; const n = Math.round(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!) / 86_400_000); return SHELVES.map((s) => { const t = s[n % s.length]!; return { id: t.id, deed: t.deed, of: t.of, have: 0 }; });
}
/** Gives the tasks of this day, if it is another one than before. */
export function today(c: Career, day: string): void { if (c.day === day) return; c.day = day; c.tasks = tasksOf(day); }

/** The most points in an exercise, and the grade that they are worth. */
export function trialOf(c: Pick<Career, 'trials'>, id: DrillId, finger: boolean): { best: number; grade: number } { const best = c.trials[id]?.[finger ? 1 : 0] ?? 0; return { best, grade: gradeOf(id, best, finger) }; }
/** All grades of the exercises together, each with the hand that is better at it. */
const marksOf = (c: Career): number => DRILLS.reduce((s, id) => s + Math.max(trialOf(c, id, false).grade, trialOf(c, id, true).grade), 0);
/** Every medal: its grade, 0 before the first one, what has been done for it, and what the next grade asks for. */
export function medalsOf(c: Career): { id: string; grade: number; have: number; /** 0 with the last grade. */ next: number }[] {
  return MEDALS.map((m) => { const have = m.deed ? c.tally[m.deed] : m.count === 'towns' ? Object.values(c.towns).filter((n) => n > 0).length : m.count === 'trials' ? marksOf(c) : c.streak, grade = m.steps.filter((s) => have >= s).length; return { id: m.id, grade, have, next: m.steps[grade] ?? 0 }; });
}

/** The tier of the best cup that somebody has won; −1 for none. */
export const bestCup = (c: Career): number => c.cups.findLastIndex((n) => n > 0);
/** All finishes for this weapon, whether they are open, and how far that is. */
export function finishesOf(c: Career, gun: string): { id: string; open: boolean; have: number; of: number }[] {
  const { level } = levelOf(c.xp), rank = rankOf(c)?.index ?? -1; return FINISHES.map(({ id, need: n }) => { const [have, of] = n.level ? [level, n.level] : n.rank !== undefined ? [rank, n.rank] : n.tasks ? [c.tally.tasks, n.tasks] : n.cup !== undefined ? [Number(bestCup(c) >= n.cup), 1] : [c.guns[gun] ?? 0, n.gun!]; return { id, open: have >= of, have: Math.min(of, Math.max(0, have)), of }; });
}
/** The finish that this weapon wears now. */
export function wearOf(c: Career, gun: string): string | null { const id = c.wears[gun]; return id && dressable(gun) && finishesOf(c, gun).some((f) => f.id === id && f.open) ? id : null; }

/** Something to be told: a new level, a task or all of a day done, a medal, a finish (for one weapon only, or for all), another rank. */
export type News = { kind: 'level'; n: number } | { kind: 'task'; id: string } | { kind: 'day' } | { kind: 'medal'; id: string; grade: number } | { kind: 'finish'; id: string; gun: string | null } | { kind: 'rank'; index: number; up: boolean } | { kind: 'cup'; tier: number };
/** What a match has brought. */
export interface Result { won: boolean; /** Experience in all of it. */ xp: number; /** That of the player before. */ before: number; /** Change of the rating; null where it does not count. */ rating: number | null }

/** The kind under which falls by a weapon are counted. */
const shelfOf = (w: WeaponDef): Deed | null => (w.grenade ? 'blast' : w.class === 'melee' ? 'blade' : (DEEDS as readonly string[]).includes(w.class) ? (w.class as Deed) : null);

/** Writes into a career, and notes what that changes. */
class Book {
  /** What has not been told yet; whoever tells it takes it away. */ news: News[] = []; /** Something has changed since it was stored. */ dirty = false; readonly c: Career; protected day: () => string;
  constructor(c: Career, day: () => string) { this.c = c; this.day = day; today(c, day()); }
  /** Counts something, for the tasks of the day and the medals as well. */
  protected add(d: Deed, n = 1): void {
    const { c } = this; this.opens(() => { c.tally[d] += n; });
    if (d !== 'tasks') for (const t of c.tasks) if (t.deed === d && t.have < t.of) { t.have = Math.min(t.of, t.have + n); if (t.have < t.of) continue; this.news.push({ kind: 'task', id: t.id }); const had = c.tally.tasks; this.add('tasks'); this.opened((f) => !!f.need.tasks && had < f.need.tasks && c.tally.tasks >= f.need.tasks); this.gain(XP.task); if (c.tasks.every((x) => x.have >= x.of)) { this.news.push({ kind: 'day' }); this.gain(XP.day); } }
  }
  /** Tells the medals that a change has brought. */
  protected opens(change: () => void): void { const was = medalsOf(this.c); change(); medalsOf(this.c).forEach((m, i) => { if (m.grade > was[i]!.grade) this.news.push({ kind: 'medal', id: m.id, grade: m.grade }); }); }
  protected gain(xp: number): void { const { c } = this, was = levelOf(c.xp).level; c.xp += xp; const now = levelOf(c.xp).level; for (let n = was + 1; n <= now; n++) { this.news.push({ kind: 'level', n }); this.opened((f) => f.need.level === n); } }
  protected opened(which: (f: (typeof FINISHES)[number]) => boolean, gun: string | null = null): void { for (const f of FINISHES) if (which(f)) this.news.push({ kind: 'finish', id: f.id, gun }); }
}

/** What an exercise for the aim has brought: the points, and the most before; its grade, and the best one before; experience. */
export interface Prize { id: DrillId; points: number; before: number; grade: number; was: number; xp: number }
/** Writes down how somebody did in the exercises. */
export class Trials extends Book {
  score(o: Pick<Outcome, 'id' | 'points'>, finger: boolean): Prize {
    const { c } = this, { id, points } = o, from = c.xp, { best, grade: was } = trialOf(c, id, finger), grade = gradeOf(id, points, finger); if (points > best) { this.dirty = true; this.opens(() => { const b = (c.trials[id] ??= [0, 0]); b[finger ? 1 : 0] = points; }); }
    if (grade) { this.dirty = true; this.add('trials'); this.gain(XP.trial); for (let g = was; g < grade; g++) this.gain(XP.grade[g]!); } return { id, points, before: best, grade, was, xp: c.xp - from };
  }
}

/** Watches a match and writes down what the player does in it. */
export class Ledger extends Book {
  /** Set when the match is over. */ result: Result | null = null; private m: Match; private from: number; /** When this match has begun, seconds of the session. */ private since: number; /** The match counts no more: it is over, or was left. */ closed = false; /** Falls in this match, in this round and since the own last one. */ private falls = 0; private inRound = 0; private row = 0; /** A shot that has not hit anybody yet. */ private open = false; /** The player was the last of their side against two or more. */ private alone = false;
  constructor(c: Career, m: Match, day: () => string) { super(c, day); this.m = m; this.from = c.xp; this.since = m.time; }

  on(e: GameEvent): void {
    const { m, c } = this, { me } = m; if (e.type === 'restart') { if (e.anew) this.fresh(); return; } if (m.warm || m.absent) return; const siege = m.siege !== null;
    switch (e.type) {
      case 'kill': {
        if (e.who === me) { this.add('deaths'); this.row = 0; break; } const foe = !me.team || e.who.team !== me.team; if (!foe) break; if (e.aid === me) { this.add('assists'); this.earn(XP.assist * (siege ? XP.once : 1), e.who); } if (e.by !== me) break;
        this.add('kills'); this.falls++; this.inRound++; this.row++; this.opens(() => { c.streak = Math.max(c.streak, this.row); }); c.most = Math.max(c.most, this.falls); if (e.head) this.add('heads'); if (e.how & HOW.WALL) this.add('walls');
        if (e.w) { const { id } = e.w, n = (c.guns[id] = (c.guns[id] ?? 0) + 1); if (dressable(id)) this.opened((f) => f.need.gun === n, id); const d = shelfOf(e.w); if (d) this.add(d); } if (siege && this.inRound === 5) this.add('aces'); this.earn((XP.kill + (e.head ? XP.head : 0)) * (siege ? XP.once : 1), e.who); break;
      }
      case 'shot': if (isGun(e.w)) { this.add('shots'); this.open = true; } break;
      case 'hit': if (this.open && !e.mate) { this.add('hits'); this.open = false; } break;
      case 'last': if (e.who === 'me') this.alone = m.people.filter((f) => f.team !== me.team && f.dead <= 0).length >= 2; break;
      case 'bomb': if (e.who === me && e.what === 'planted') { this.add('plants'); this.earn(XP.plant); } else if (e.who === me && e.what === 'defused') { this.add('defusals'); this.earn(XP.defusal); } break;
      case 'siege': if (e.stage === 'ready' || e.stage === 'hunt') { this.inRound = e.stage === 'ready' ? 0 : this.inRound; if (e.stage === 'ready') this.alone = false; } else if (e.stage === 'over') this.over(e.ours === true); break;
      case 'round': if (e.phase === 'end') this.end(); break;
      default: return;
    }
    this.dirty = true;
  }
  private fresh(): void { this.falls = this.inRound = this.row = 0; this.alone = this.open = this.closed = false; this.result = null; this.from = this.c.xp; this.since = this.m.time; today(this.c, this.day()); }
  private over(ours: boolean): void { this.add('rounds'); if (ours) { this.add('roundsWon'); this.earn(XP.round); if (this.alone) this.add('clutches'); } if (this.m.siege!.best?.who === this.m.me.id) { this.add('stars'); this.earn(XP.star); } this.inRound = 0; this.alone = false; }
  /** The match is over. */
  private end(): void {
    const { m, c } = this, won = m.winner === m.me || (m.me.team > 0 && m.winner === m.me.team), town = m.map.meta.id, time = m.time - this.since; this.closed = true; this.add('matches'); this.add('seconds', Math.round(time)); if (won) { this.add('wins'); this.opens(() => { c.towns[town] = (c.towns[town] ?? 0) + 1; }); if (m.rules.mode === 'race') this.add('races'); }
    this.earn(XP.end * (1 + time / 600) + (won ? XP.win : 0)); if (won && m.clash?.stage === STAGES - 1) { const { tier } = m.clash, had = bestCup(c); c.cups[tier]!++; this.news.push({ kind: 'cup', tier }); this.opened((f) => f.need.cup !== undefined && f.need.cup > had && f.need.cup <= tier); this.gain(TIERS[tier]!.xp); } const rating = this.ranked ? this.rate(won) : null; this.result = { won, xp: c.xp - this.from, before: this.from, rating };
  }
  /** The rank depends on this match. */
  private get ranked(): boolean { const k = kindOf(this.m.rules); return this.m.siege !== null && (k === 'match' || k === 'pairs'); }
  /** The rating after a match that was won or lost, and how much it has changed. */
  private rate(won: boolean): number {
    const { m, c } = this, was = rankOf(c)?.index, before = c.rating, foes = this.rivals, theirs = foes.reduce((s, f) => s + (m.bot(f) ? BOTS[m.rules.level] ?? c.rating : c.rating), 0) / (foes.length || 1); c.rating = Math.max(0, before + swing(before, foes.length ? theirs : before, won, m.rules.goal) * (c.placed < PLACING ? 3 : 1)); c.placed++;
    const now = rankOf(c)?.index; if (now !== undefined && now !== was) { this.news.push({ kind: 'rank', index: now, up: was === undefined || now > was }); this.opened((f) => f.need.rank !== undefined && f.need.rank > (was ?? -1) && f.need.rank <= now); } return c.rating - before;
  }
  /** Whoever leaves now has lost: some rounds have been played, and the others are ahead. */
  get risk(): boolean { const { m } = this, s = m.siege; return !!s && this.ranked && !this.closed && !m.warm && m.phase === 'play' && s.wins[0] + s.wins[1] >= RANK.leave && s.wins[2 - m.me.team]! > s.wins[m.me.team - 1]!; }
  /** The player goes away. */
  leave(): void { if (this.risk) { this.rate(false); this.dirty = true; } this.closed = true; }

  /** Everybody against whom the player plays. */
  private get rivals(): Fighter[] { const { m } = this; return m.people.filter((f) => !m.me.team || f.team !== m.me.team); }
  /** Experience for what was done to somebody, or to all rivals: more against stronger bots. */
  private earn(xp: number, to?: Fighter): void { const { m } = this, l = to ? [to] : this.rivals, k = l.reduce((s, f) => s + (m.bot(f) ? STRENGTH[m.rules.level] ?? 1 : 1), 0) / (l.length || 1); this.gain(Math.round(xp * (k || 1))); }
}
