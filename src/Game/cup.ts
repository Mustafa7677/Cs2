/**
 * A cup: eight teams, one of them that of the player, meet in pairs, and whoever wins three matches in a row has won it. The weak ones come first; the two
 * strongest wait in the other half. What the others do among themselves is only reckoned. All of it is plain data, so that it can be kept and gone on with.
 */
import data from '../Config/cup.json' with { type: 'json' };
import { values } from '../Config/params.ts';
import { Rng } from '../Engine/random.ts';
import { clamp } from '../Physics/vec.ts';
import { targetOf } from './format.ts';
import type { Rules } from './match.ts';
import { BOT_NAMES, type Cast } from './names.ts';
import { TEAMS, teamOf, type Team, type TeamId } from './teams.ts';

const C = values(data.cup);
/** Matches that win a cup, and the rounds that win each of them. */
export const STAGES = 3, GOALS: readonly number[] = C.goals;
/** The cups, from the easiest to the hardest: strength of the bots in each match, and the experience that it brings. */
export const TIERS: readonly { levels: readonly number[]; xp: number }[] = [C.bronze, C.silver, C.gold].map((levels, i) => ({ levels, xp: C.xp[i]! }));
/** The towns in which it is played. */
export const CUP_TOWNS: readonly string[] = data.towns;
/** The team of the player. */
export const OWN = 'own';
export type Entrant = TeamId | typeof OWN;
export type Score = [number, number];
export interface Cup { v: 1; tier: number; seed: number; /** From the top of the tree to its bottom; two neighbours meet first. */ draw: Entrant[]; /** For each stage that is over the rounds of both teams of every pair. */ scores: Score[][] }

export function newCup(tier: number, seed: number): Cup {
  const r = new Rng(seed), by = [...TEAMS].sort((a, b) => a.strength - b.strength).map((t) => t.id), [first, ...weak] = r.shuffle(by.slice(0, 3)), mid = r.shuffle([...weak, ...by.slice(3, 5)]), flip = <T>(l: T[]): T[] => (r.chance(0.5) ? l : [l[1]!, l[0]!]);
  const half = (l: Entrant[][]): Entrant[] => flip(l.map(flip)).flat(); return { v: 1, tier, seed, draw: flip([half([[OWN, first!], [mid[0]!, mid[1]!]]), half([[by[5]!, mid[2]!], [by[6]!, mid[3]!]])]).flat(), scores: [] };
}
/** Who is there at a stage; null where that is not known yet. */
function there(c: Cup, stage: number): (Entrant | null)[] { let l: (Entrant | null)[] = [...c.draw]; for (let s = 0; s < stage; s++) l = Array.from({ length: l.length / 2 }, (_, i) => { const x = c.scores[s]?.[i]; return x ? l[i * 2 + (x[0] > x[1] ? 0 : 1)]! : null; }); return l; }
/** Who meets whom at a stage. */
export const pairsOf = (c: Cup, stage: number): [Entrant | null, Entrant | null][] => { const l = there(c, stage); return Array.from({ length: l.length / 2 }, (_, i) => [l[i * 2]!, l[i * 2 + 1]!]); };
/** The stage that comes next, or `STAGES` when it is over. */
export const stageOf = (c: Cup): number => c.scores.length;
export const championOf = (c: Cup): Entrant | null => there(c, STAGES)[0] ?? null;
export const stateOf = (c: Cup): 'open' | 'won' | 'lost' => (!there(c, stageOf(c)).includes(OWN) ? 'lost' : stageOf(c) < STAGES ? 'open' : 'won');
/** Whom the player meets next. */
export function rivalOf(c: Cup): Team | null { if (stateOf(c) !== 'open') return null; const o = pairsOf(c, stageOf(c)).find((p) => p.includes(OWN))!.find((p) => p !== OWN); return o ? teamOf(o) : null; }

/** What comes of it when two of the others meet. */
function meet(r: Rng, a: Entrant, b: Entrant, goal: number): Score {
  const k = (id: Entrant): number => (id === OWN ? 4 : teamOf(id).strength), p = clamp(0.5 + (k(a) - k(b)) * C.edge, 0.15, 0.85), s: Score = [0, 0]; for (let n = 1; ; n++) { const i = r.chance(p) ? 0 : 1; if (++s[i] >= targetOf(n, goal)) return s; }
}
const luck = (c: Cup, stage: number, k: number): Rng => new Rng((c.seed * 31 + stage * 7919 + k * 104729 + 11) >>> 0);
/** The player's match is over, and with it the stage. Whoever has lost sees how the others play it to its end. */
export function play(c: Cup, ours: number, theirs: number): void {
  if (stateOf(c) !== 'open' || ours === theirs) return; do { const n = stageOf(c), r = luck(c, n, 1); c.scores.push(pairsOf(c, n).map(([a, b]): Score => (a === OWN ? [ours, theirs] : b === OWN ? [theirs, ours] : meet(r, a!, b!, GOALS[n]!)))); } while (stateOf(c) === 'lost' && stageOf(c) < STAGES);
}

/** Two towns in which the rival does not want to play; never the one that they like. */
export function refusedOf(c: Cup): string[] { const o = rivalOf(c); return o ? luck(c, stageOf(c), 2).shuffle(CUP_TOWNS.filter((t) => t !== o.town)).slice(0, 2) : []; }
/** The player chooses the town, so the rival chooses the side: here the player begins. */
export const sideFor = (c: Cup): number => 3 - (rivalOf(c)?.begins ?? 2);
/** Who plays the next match. The mates stay the same through the whole cup. */
export function castFor(c: Cup): Cast | null { const o = rivalOf(c); return o && { mates: new Rng(c.seed).shuffle([...BOT_NAMES]).slice(0, 4), rivals: [...o.players], clash: { tier: c.tier, stage: stageOf(c), rival: o.id, star: o.star, manner: o.manner } }; }
/** How the next match is played. */
export const rulesFor = (c: Cup, friendly = false): Rules | null => (stateOf(c) === 'open' ? { mode: 'bomb', bots: 9, level: TIERS[c.tier]!.levels[stageOf(c)]!, goal: GOALS[stageOf(c)]!, warm: true, ...(friendly && { friendly }) } : null);

/** Makes a cup of whatever was stored, or null. */
export function cupOf(raw: unknown): Cup | null {
  const c = raw as Partial<Record<keyof Cup, unknown>> | null, whole = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0; if (!c || typeof c !== 'object' || c.v !== 1 || !whole(c.tier) || !TIERS[c.tier] || !whole(c.seed) || !Array.isArray(c.draw) || !Array.isArray(c.scores) || c.scores.length > STAGES) return null;
  const all: readonly unknown[] = [OWN, ...TEAMS.map((t) => t.id)]; if (c.draw.length !== 8 || new Set(c.draw).size !== 8 || !c.draw.every((x) => all.includes(x))) return null; if (!c.scores.every((l, i) => Array.isArray(l) && l.length === 4 >> i && l.every((x) => Array.isArray(x) && x.length === 2 && x.every(whole) && x[0] !== x[1]))) return null;
  const o: Cup = { v: 1, tier: c.tier, seed: c.seed, draw: [...(c.draw as Entrant[])], scores: (c.scores as Score[][]).map((l) => l.map(([a, b]): Score => [a, b])) }; return stateOf(o) === 'lost' && stageOf(o) < STAGES ? null : o;
}
