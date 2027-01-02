/** What the pages say about a cup: who meets whom, the next match, and how it has ended. Only words, no picture. */
import { CUP_TOWNS, championOf, OWN, pairsOf, refusedOf, rivalOf, STAGES, stageOf, stateOf, TIERS, type Cup, type Entrant } from '../Game/cup.ts';
import { teamOf, type Clash, type TeamId } from '../Game/teams.ts';
import { say, type TextKey } from './text.ts';

/** Names of the matches, and of the cups from the easiest to the hardest. */
export const ROUNDS: readonly TextKey[] = ['quarter', 'semi', 'finalMatch'], GRAILS: readonly TextKey[] = ['cupBronze', 'cupSilver', 'cupGold'];
const LEVELS: readonly TextKey[] = ['easy', 'middling', 'hard', 'pro'], LOST: readonly TextKey[] = ['lostQuarter', 'lostSemi', 'lostFinal'], THROUGH: readonly TextKey[] = ['toSemi', 'toFinal', 'cupYours'];

export const teamName = (id: Entrant): string => (id === OWN ? say('ourTeam') : say(teamOf(id).name));
export const shortName = (id: Entrant): string => (id === OWN ? say('you') : say(teamOf(id).short));

/** One of two who meet; nothing is known of them before they have got there. */
export interface Line { id: Entrant | null; name: string; /** Rounds, once it has been played. */ score: number | null; won: boolean | null }
export interface Duel { lines: [Line, Line]; /** The next match of the player. */ next: boolean }
/** All pairs, stage by stage. */
export function treeOf(c: Cup): Duel[][] {
  const now = stateOf(c) === 'open' ? stageOf(c) : -1; return Array.from({ length: STAGES }, (_, s) => pairsOf(c, s).map((p, i): Duel => { const x = c.scores[s]?.[i], line = (k: 0 | 1): Line => { const id = p[k]; return { id, name: id ? shortName(id) : '', score: x ? x[k] : null, won: x ? x[k] > x[1 - k]! : null }; }; return { lines: [line(0), line(1)], next: s === now && p.includes(OWN) }; }));
}
/** The next match: which one it is and against whom. */
export function versusOf(c: Cup): { id: TeamId; stage: string; name: string; line: string; star: string; /** The strongest one first. */ players: string[] } | null { const r = rivalOf(c); return r && { id: r.id, stage: say(ROUNDS[stageOf(c)]!), name: say(r.name), line: say(r.line), star: r.star, players: [r.star, ...r.players.filter((p) => p !== r.star)] }; }
/** The towns for it; in some of them the rival does not want to play. */
export function groundsOf(c: Cup): { id: string; refused: boolean }[] { const no = refusedOf(c); return rivalOf(c) ? CUP_TOWNS.map((id) => ({ id, refused: no.includes(id) })) : []; }
/** How it has ended; nothing as long as it goes on. */
export function verdictOf(c: Cup): { won: boolean; head: string; line: string; champion: Entrant } | null {
  const state = stateOf(c), champion = championOf(c); if (state === 'open' || !champion) return null; if (state === 'won') return { won: true, head: say('cupYours'), line: say(GRAILS[c.tier]!), champion }; const at = Array.from({ length: STAGES }, (_, s) => pairsOf(c, s).some((p) => p.includes(OWN))).lastIndexOf(true); return { won: false, head: say(LOST[at]!), line: say('cupTheirs', teamName(champion)), champion };
}
/** Which team stands on a side; nothing where it is not about a cup. */
export const clubOf = (clash: Pick<Clash, 'rival'> | null | undefined, own: boolean): Entrant | null => (clash ? (own ? OWN : clash.rival) : null);
/** What a match of a cup means once it is over. */
export const hopeOf = (c: Pick<Clash, 'stage'>, won: boolean): string => say((won ? THROUGH : LOST)[c.stage]!);
/** The cups that one may play for; `cups`: how often the player has won each of them. */
export const grailsOf = (cups: readonly number[]): { name: string; strength: string; prize: string; won: number }[] => TIERS.map((t, i) => ({ name: say(GRAILS[i]!), strength: say('cupBots', ...[t.levels[0]!, t.levels[STAGES - 1]!].map((n) => say(LEVELS[n]!).toLowerCase())), prize: say('cupPrize', t.xp), won: cups[i] ?? 0 }));
/** What the first page says about it: the next match, how it has ended, or that one can play for it. */
export function questOf(c: Cup | null): { picture: { team: Entrant } | { tier: number; won: boolean }; head: string; line: string } {
  const v = c && versusOf(c), end = c && verdictOf(c); return v ? { picture: { team: v.id }, head: v.stage, line: v.name } : end ? { picture: { tier: c.tier, won: end.won }, head: end.head, line: say('newCup') } : { picture: { tier: TIERS.length - 1, won: true }, head: say('cup'), line: say('cupCard') };
}
/** When something of a stage comes into the tree if it is shown as it happens: who meets there, or (`score`) how it has ended. Null if it has been there before. */
export function toldAt(c: Cup, what: 'drawn' | 'played' | null, stage: number, score: boolean): number | null {
  if (what === 'drawn') return stage || score ? null : 0; if (!what || (score ? !c.scores[stage] : stage > c.scores.length || stage === STAGES)) return null; const own = Array.from({ length: c.scores.length }, (_, s) => pairsOf(c, s).some((p) => p.includes(OWN))).lastIndexOf(true), n = (stage - own) * 2 - (score ? 0 : 1); return n < 0 ? null : n;
}
