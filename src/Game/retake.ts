/** Rounds that begin with a bomb that ticks already: where it stands and where everybody does. All of it follows from the town, the match and the round, so that every page of a room finds the same. */
import type { Outposts, Row } from '../Bots/outposts.ts';
import file from '../Config/retake.json' with { type: 'json' };
import { hashString, Rng } from '../Engine/random.ts';
import type { Site } from '../Maps/types.ts';

type Id = Site['id'];
export type Posts = Readonly<Record<Id, Outposts>>;
const TOWNS = file.towns as unknown as Readonly<Record<string, Posts>>;
/** The places that have been looked for in a town beforehand. */
export const townPosts = (town: string): Posts | null => TOWNS[town] ?? null;
/** `holds`: for those who keep the bomb, `comers`: for those who come, both in the order in which they are given out. `gates`: one place for each way by which somebody can come, whether they do so now or not. */
export interface Scene { site: Id; bomb: Row; holds: readonly Row[]; comers: readonly Row[]; gates: readonly Row[] }

/** How often those who come do so from two sides at once. */
const APART = 0.6;
export function sceneOf(l: Posts, town: string, match: number, round: number): Scene {
  // of two rounds one after another each site gets one, and nobody knows which comes first
  const dice = (n: string): Rng => new Rng(hashString(`${town} ${match} ${n}`)), first: Id = dice(`pair ${(round - 1) >> 1}`).chance(0.5) ? 'A' : 'B', site: Id = round % 2 ? first : first === 'A' ? 'B' : 'A', r = dice(`round ${round}`), o = l[site], [a, b = a] = r.shuffle([...o.ways]) as [Row[], Row[]?], two = b !== a && r.chance(APART);
  return { site, bomb: r.pick(o.bombs), holds: r.shuffle([...o.holds]), comers: b === a ? a : two ? a.flatMap((x, i) => (b[i] ? [x, b[i]] : [x])) : [...a, ...b], gates: o.ways.map((w) => w[0]!) };
}
