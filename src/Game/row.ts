/** How many the player brings down one after another: in a round with the bomb all of it counts, elsewhere only who falls soon after the last one. */
import { foes, type Fighter } from './fighter.ts';
import type { GameEvent } from './session.ts';

/** Seconds within which the next one has to fall where there are no rounds. */
const SOON = 4.5;
/** What is known about the match. */
export interface Ground { readonly me: Fighter; readonly all: readonly Fighter[]; readonly siege: object | null; /** Before the first round. */ readonly warm: boolean }
/** One more has fallen. */
export interface Feat { /** The how manieth of this row. */ n: number; head: boolean; /** Nobody of the other side is left whom somebody else has brought down. */ all: boolean }

export class Row {
  n = 0; private at = -99;
  /** `t`: seconds of the game. What has become of the row if somebody has just been added to it. */
  on(e: GameEvent, g: Ground, t: number): Feat | null {
    const round = !!g.siege && !g.warm; switch (e.type) {
      case 'siege': if (e.stage !== 'over' && e.stage !== 'ticking' && e.stage !== 'hunt') this.n = 0; return null;
      case 'restart': this.n = 0; return null;
      // in a round a fire that is still burning may bring down one more
      case 'died': if (!round) this.n = 0; return null;
      case 'kill': { if (e.by !== g.me || !foes(g.me, e.who)) return null; if (!round && t - this.at > SOON) this.n = 0; this.n++; this.at = t; return { n: this.n, head: e.head, all: round && this.n > 1 && this.n >= g.all.filter((f) => foes(g.me, f)).length }; }
      default: return null;
    }
  }
}
