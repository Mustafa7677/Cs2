/** A match that is kept as the client does it, for the checks of the best moment: every event, and a look after every tick. */
import { BOMB, DT } from '../Config/index.ts';
import type { Fighter } from '../Game/fighter.ts';
import { DEFEND } from '../Game/siege.ts';
import { v3, type V3 } from '../Physics/vec.ts';
import { Reel, type Clip } from '../Replay/reel.ts';
import { weapon } from '../Weapons/defs.ts';
import { Pilot } from './pilot.ts';

export class Take {
  readonly p: Pilot; readonly r: Reel; constructor(rules: ConstructorParameters<typeof Pilot>[0] = { bots: 9 }, seed = 3) { this.p = new Pilot(rules, seed); this.r = new Reel(this.p.m); const emit = this.p.m.emit; this.p.m.emit = (e) => { this.r.on(e); emit(e); }; }
  get m(): Pilot['m'] { return this.p.m; }
  /** `each` is done after every tick, before it is remembered. */
  wait(sec: number, buttons = 0, each: () => void = () => {}): this { for (let i = 0; i < Math.ceil(sec / DT - 1e-6); i++) { this.p.tick(buttons); each(); this.r.sample(); } return this; }
  go(): this { return this.wait(BOMB.ready + 0.1); }
  foes(side = DEFEND): Fighter[] { return this.p.side(side); }
  /** `by` brings somebody down. */
  fall(who: Fighter, by: Fighter, head = false, w = 'qasqyr'): this { who.safe = 0; who.armor = 0; this.m.hurt(who, 500, by, head ? 'head' : 'chest', weapon(w), v3(1, 0, 0)); return this; }
  /** The bomb lies there and ticks. */
  lay(p: V3): this { const { bomb } = this.m.siege!; Object.assign(bomb, { by: null, set: true, site: 'A', yaw: 30 }); Object.assign(bomb.p, p); return this; }
  /** The round comes to its end, and the next one begins. */
  next(side: number): this { for (const f of this.p.side(3 - side)) if (f.dead <= 0) { f.safe = 0; this.m.hurt(f, 500, null, 'chest', null, v3(1, 0, 0)); } return this.wait(BOMB.shown + 0.5).go(); }
  get best(): Clip { const c = this.r.best(); if (!c) throw new Error('nothing was kept'); return c; }
}
