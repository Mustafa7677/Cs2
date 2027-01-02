/** The career of whoever plays here. The browser keeps it, and matches write into it as they go on. */
import { careerOf, dayOf, dressable, finishesOf, Ledger, newCareer, today, Trials, wearOf, type Career, type News, type Prize, type Result } from '../Game/career.ts';
import { Drill } from '../Game/drill.ts';
import { Match } from '../Game/match.ts';
import type { GameEvent, Session } from '../Game/session.ts';
import type { Wears } from '../Weapons/arms.ts';
import { WEAPONS } from '../Weapons/defs.ts';

type Box = () => Pick<Storage, 'getItem' | 'setItem'>;

export class Chronicle {
  career: Career; private box: Box; private key = 'qamal.career'; private now: () => Date; private ledger: Ledger | null = null; private match: Match | null = null; private drill: Drill | null = null; /** What the exercise has brought that is over now. */ prize: Prize | null = null; /** The player aims with a finger. */ finger = false; /** What has not been told yet. */ private news: News[] = [];
  constructor(box: Box, now = (): Date => new Date()) { this.box = box; this.now = now; this.career = this.stored() ?? newCareer(); today(this.career, this.day()); }
  private day = (): string => dayOf(this.now());
  /** Nothing where nothing is stored, or where a page may not store anything. */
  private stored(): Career | null { try { const t = this.box().getItem(this.key); return t ? careerOf(JSON.parse(t)) : null; } catch { return null; } }
  /** Stores what has changed, or everything in any case. */
  save(all = false): void { const l = this.ledger; if (!all && !l?.dirty) return; if (l) l.dirty = false; try { this.box().setItem(this.key, JSON.stringify(this.career)); } catch { /* it lasts until the page is closed */ } }
  /** Another page of the same browser may have added something meanwhile. */
  private renew(): void { if (this.ledger && !this.ledger.closed) return; this.career = this.stored() ?? this.career; today(this.career, this.day()); }

  /** What is played from now on. Whatever was played before just ends here: only `leave` tells that the player has gone away from it. */
  begin(s: Session): void { this.save(); this.match = s instanceof Match ? s : null; this.drill = s instanceof Drill ? s : null; this.prize = null; this.open(); }
  private open(): void { this.ledger = null; this.renew(); if (this.match) this.ledger = new Ledger(this.career, this.match, this.day); }
  on(e: GameEvent): void {
    const l = this.ledger; if (this.drill) { this.tried(this.drill, e); return; } if (!l) return; if (e.type === 'restart') { if (e.anew) { this.save(); this.open(); } return; }
    l.on(e); if (l.news.length) { this.news.push(...l.news.splice(0)); this.career.fresh = true; } if ((e.type === 'siege' && e.stage === 'over') || e.type === 'round') this.save();
  }
  /** An exercise is over, or begins anew. */
  private tried(d: Drill, e: GameEvent): void { if (e.type === 'restart') this.prize = null; if (e.type !== 'drill' || e.what !== 'over' || !d.result) return; this.renew(); const b = new Trials(this.career, this.day); this.prize = b.score(d.result, this.finger); if (b.news.length) { this.news.push(...b.news); this.career.fresh = true; } if (b.dirty) this.save(true); }
  /** Whoever leaves now has lost the match. */
  get risk(): boolean { return this.ledger?.risk ?? false; }
  /** What the match has brought, once it is over. */
  get result(): Result | null { return this.ledger?.result ?? null; }
  /** The player goes away from the match, or begins it anew. */
  leave(): void { const l = this.ledger; if (!l) return; l.leave(); if (l.news.length) { this.news.push(...l.news.splice(0)); this.career.fresh = true; } this.save(); }
  /** The next thing to be told. */
  next(): News | null { return this.news.shift() ?? null; }
  /** Somebody looks at the career, so nothing in it is new any more. */
  look(): Career { this.renew(); if (this.career.fresh) { this.career.fresh = false; this.save(true); } return this.career; }

  /** The finish on each weapon that has one. */
  get wears(): Wears { const w: Record<string, string> = {}; for (const gun of Object.keys(this.career.wears)) { const f = wearOf(this.career, gun); if (f) w[gun] = f; } return w; }
  private put(gun: string, finish: string | null): void { const c = this.career; if (!finish) delete c.wears[gun]; else if (dressable(gun) && finishesOf(c, gun).some((f) => f.id === finish && f.open)) c.wears[gun] = finish; }
  /** Puts a finish on a weapon, if it has been earned; null takes it away. */
  wear(gun: string, finish: string | null): void { this.renew(); this.put(gun, finish); this.save(true); }
  /** The same on everything for which it has been earned. */
  wearAll(finish: string | null): void { this.renew(); for (const w of WEAPONS) this.put(w.id, finish); this.save(true); }
}
