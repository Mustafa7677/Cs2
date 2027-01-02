/** Kinds of a match with the bomb, and the numbers that are not the same in all of them. */
import { BOMB, MONEY } from '../Config/index.ts';
import kinds from '../Config/kinds.json' with { type: 'json' };
import { values } from '../Config/params.ts';
import type { MapData, Site } from '../Maps/types.ts';

/** The usual match, a light one for beginners, two against two on a single site, and one in which the bomb ticks from the beginning of a round. */
export type Kind = 'match' | 'light' | 'pairs' | 'retake';
/** All of them, the usual one first. */
export const KINDS: readonly Kind[] = ['match', 'light', 'pairs', 'retake'];
export interface Terms {
  /** Rounds that win the match, how many overtimes there may be, and rounds in each half of one. */ goal: number; overtimes: number; extra: number;
  /** Seconds before a round, seconds to plant the bomb, and for how many of them the stall stays open. */ ready: number; round: number; open: number;
  /** Money at the beginning of a half and of an overtime, and the most that somebody may have. */ start: number; last: number; most: number;
  /** People on both sides together. */ seats: number; /** Vest, helmet and tools cost nothing. */ geared: boolean; /** Only one site is in use. */ lone: boolean;
  /** The bomb ticks from the beginning, with three people around it; four others have to take the site back. Everybody gets their weapons, and there is no money. */ laid: boolean; /** Seconds for which the result of a round is shown, and of the break before the sides change. */ shown: number; half: number;
}
const USUAL: Terms = { goal: 13, overtimes: Infinity, extra: BOMB.extra, ready: BOMB.ready, round: BOMB.round, open: MONEY.open, start: MONEY.start, last: MONEY.last, most: MONEY.most, seats: BOMB.seats, geared: false, lone: false, laid: false, shown: BOMB.shown, half: BOMB.half };
export const TERMS: Readonly<Record<Kind, Terms>> = { match: USUAL, light: { ...USUAL, ...values(kinds.light) }, pairs: { ...USUAL, ...values(kinds.pairs) }, retake: { ...USUAL, ...values(kinds.retake) } };
/** What rules say about it; they name a kind only when it is not the usual one. */
export interface Named { kind?: Exclude<Kind, 'match'> }
export const kindOf = (r: Named): Kind => r.kind ?? 'match';
export const termsOf = (r: Named): Terms => TERMS[kindOf(r)];
/** How many play on each side; of an odd number one more defends. */
export const seatsOf = (r: Named, side = 1): number => (side === 1 ? Math.floor : Math.ceil)(termsOf(r).seats / 2);

const LONE = values(kinds.sites) as Readonly<Record<string, string>>;
/** The site that is in use in this town when there is only one. */
export const loneSite = (town: string): Site['id'] => (LONE[town] === 'B' ? 'B' : 'A');
const ALONE = new WeakMap<MapData, readonly Site[]>();
/** The sites to which the bomb may be brought. */
export function sitesOf(map: MapData, r: Named): readonly Site[] { if (!termsOf(r).lone) return map.sites; let l = ALONE.get(map); if (!l) ALONE.set(map, (l = map.sites.filter((s) => s.id === loneSite(map.meta.id)))); return l; }
