/** Who stands before everybody at the end of a match, and what each of them is praised for. */
import type { Fighter } from './fighter.ts';

/** The captain who gets a cup; the best of a side; then whoever brings down many, does much harm, aims well, helps the others, hardly ever falls; the places where everybody plays alone. */
export type Honour = 'captain' | 'best' | 'eagle' | 'torrent' | 'eye' | 'pillar' | 'shield' | 'first' | 'second' | 'third';
/** `n` is the number that speaks for it. Nobody is praised for nothing. */
export interface Winner { f: Fighter; honour: Honour | null; n: number }
export interface Ended { readonly all: readonly Fighter[]; /** In the order of what they have reached. */ readonly table: readonly Fighter[]; readonly winner: Fighter | number | null }

const PLACES = ['first', 'second', 'third'] as const;
/** So many falls make a share of hits on the head worth speaking of. */
const SOME = 3;
/** How good somebody is at something, in any measure, and the number that is shown for it. */
const MERITS: readonly { key: Honour; good(f: Fighter): number; n(f: Fighter): number }[] = [
  { key: 'eagle', good: (f) => f.kills, n: (f) => f.kills },
  { key: 'torrent', good: (f) => f.dealt, n: (f) => Math.round(f.dealt) },
  { key: 'eye', good: (f) => (f.kills >= SOME ? f.heads / f.kills : 0), n: (f) => f.heads },
  { key: 'pillar', good: (f) => f.assists, n: (f) => f.assists },
  { key: 'shield', good: (f) => 1 / (1 + f.deaths), n: (f) => f.deaths },
];
/** What somebody was worth to their side. */
const worth = (f: Fighter): number => f.kills + f.dealt / 100 + f.assists / 3 + f.stars * 1.5;

/** At most `most` of those who have won; whoever comes first stands in the middle: the best of them, or the captain of a side when there is something to be handed over to one. */
export function winnersOf(m: Ended, most: number, captain?: Fighter): Winner[] {
  const { winner: w } = m; if (w === null) return [];
  if (typeof w !== 'number') return [w, ...m.table.filter((f) => f !== w)].slice(0, Math.min(most, PLACES.length)).map((f, i) => ({ f, honour: PLACES[i]!, n: f.kills }));
  const side = m.all.filter((f) => f.team === w), [best, ...rest] = [...side].sort((a, b) => worth(b) - worth(a) || a.id - b.id); if (!best) return []; const first: Winner = { f: best, honour: 'best', n: best.kills };
  if (!captain || !rest.includes(captain)) return [first, ...praise(rest.slice(0, most - 1), side)]; return [{ f: captain, honour: 'captain' as const, n: captain.kills }, first, ...praise(rest.filter((f) => f !== captain).slice(0, Math.max(0, most - 2)), side)].slice(0, most);
}
/** Gives everybody something of their own, so that all of it together is as true as it can be. */
function praise(l: readonly Fighter[], side: readonly Fighter[]): Winner[] {
  const top = MERITS.map((m) => Math.max(...side.map(m.good))), good = l.map((f) => MERITS.map((m, i) => (top[i]! > 0 ? m.good(f) / top[i]! : 0))); let most = -1, found: number[] = [];
  const go = (i: number, sum: number, taken: number[]): void => { if (i === l.length) { if (sum > most + 1e-9) { most = sum; found = [...taken]; } return; } for (let k = 0; k < MERITS.length; k++) if (!taken.includes(k)) go(i + 1, sum + good[i]![k]!, [...taken, k]); }; go(0, 0, []);
  return l.map((f, i) => { const k = found[i]!, m = MERITS[k]!; return good[i]![k]! > 0 ? { f, honour: m.key, n: m.n(f) } : { f, honour: null, n: 0 }; });
}
