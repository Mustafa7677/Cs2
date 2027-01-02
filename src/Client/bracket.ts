/** The cup that the player is in. The browser keeps it, so that it can be gone on with on another day. */
import { cupOf, newCup, play, rivalOf, stageOf, type Cup } from '../Game/cup.ts';
import type { Match } from '../Game/match.ts';

type Box = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export class Bracket {
  cup: Cup | null; private box: Box; private key = 'qamal.cup';
  constructor(box: Box) { this.box = box; this.cup = this.stored(); }
  /** Nothing where nothing is stored, or where a page may not store anything. */
  private stored(): Cup | null { try { const t = this.box().getItem(this.key); return t ? cupOf(JSON.parse(t)) : null; } catch { return null; } }
  private save(): void { try { const b = this.box(); if (this.cup) b.setItem(this.key, JSON.stringify(this.cup)); else b.removeItem(this.key); } catch { /* it lasts until the page is closed */ } }
  /** Draws a new cup; the one before is given up. */
  begin(tier: number, seed: number): void { this.cup = newCup(tier, seed); this.save(); }
  drop(): void { this.cup = null; this.save(); }
  /** A match is over: writes down how it has ended, if it is the one for which the cup has waited. True if so. */
  on(m: Match): boolean { const { cup } = this, c = m.clash, s = m.siege; if (!cup || !c || !s || m.phase !== 'end' || c.tier !== cup.tier || c.stage !== stageOf(cup) || c.rival !== rivalOf(cup)?.id) return false; play(cup, s.wins[m.me.team - 1]!, s.wins[2 - m.me.team]!); this.save(); return true; }
}
