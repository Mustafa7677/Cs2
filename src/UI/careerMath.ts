/** What the pages say about a career: the rank and the way to the next one, tasks, numbers, and what opens a finish. Only words, no picture. */
import { GRAILS } from './cupMath.ts';
import { FINISHES, GRADES, levelOf, MEDALS, PLACING, rankOf, RANKS, TASKS, type Career, type Need, type News, type Result } from '../Game/career.ts';
import type { Text3 } from '../Maps/types.ts';
import { weapon } from '../Weapons/defs.ts';
import type { Metal } from './emblems.ts';
import type { SignName } from './signs.ts';
import { number, percent, say, type TextKey } from './text.ts';

/** A sentence of the tables with its number; for more than one it is the same. */
export const lineOf = (line: Text3, n: number): string => say(line, n);
/** The rank: its name, how far it is to the next one, and what that is called. */
export function ladderOf(c: Career): { index: number | null; name: string; note: string; /** 0 to 1. */ share: number } {
  const r = rankOf(c); if (!r) return { index: null, name: say('noRank'), note: say('placingLeft', PLACING - c.placed), share: c.placed / PLACING }; const next = RANKS[r.index + 1]; return { index: r.index, name: say(r.name), note: next ? say('nextRank', say(next.name)) : say('topRank'), share: next ? Math.min(1, r.into / r.of) : 1 };
}
/** The level and how much of the next one is there. */
export const levelLine = (xp: number): { name: string; note: string; share: number } => { const l = levelOf(xp); return { name: say('levelNo', l.level), note: `${l.into} / ${l.of}`, share: l.into / l.of }; };
export const taskLines = (c: Career): { text: string; have: string; share: number; done: boolean }[] => c.tasks.map((t) => { const def = TASKS.find((x) => x.id === t.id)!; return { text: lineOf(def.line, t.of), have: `${Math.min(t.have, t.of)}/${t.of}`, share: Math.min(1, t.have / t.of), done: t.have >= t.of }; });

const time = (seconds: number): string => { const m = Math.floor(seconds / 60), h = Math.floor(m / 60); return h ? say('hoursMins', h, m % 60) : say('mins', m); };
/** The numbers of a career, in the order in which they are shown. */
export function statsOf(c: Career): [TextKey, string][] {
  const t = c.tally, share = (a: number, b: number): string => (b ? percent((a / b) * 100) : '–'), best = Object.entries(c.guns).filter(([id]) => !weapon(id).grenade).sort((a, b) => b[1] - a[1])[0];
  return [['matchesWon', `${t.wins} / ${t.matches}`], ['fallsFor', t.deaths ? number(t.kills / t.deaths, 2) : '–'], ['accuracy', share(t.hits, t.shots)], ['heads', share(t.heads, t.kills)], ['longest', String(c.streak)], ['mostFalls', String(c.most)], ['favourite', best ? weapon(best[0]).name : '–'], ['timePlayed', time(t.seconds)]];
}

/** What a match has brought: the bar of the level from where it was to where it is, and the rank with what has changed about it, where the match counted for it. */
export function gainOf(r: Result, c: Career): { level: string; from: number; to: number; xp: string; rank: { index: number | null; name: string; change: string; up: boolean } | null } {
  const was = levelOf(r.before), now = levelOf(r.before + r.xp), l = ladderOf(c); return { level: say('levelNo', now.level), from: was.level === now.level ? was.into / was.of : 0, to: now.into / now.of, xp: say('xpMore', r.xp), rank: r.rating === null ? null : { index: l.index, name: l.name, change: l.index === null ? `${c.placed} / ${PLACING}` : `${r.rating > 0 ? '+' : '−'}${Math.abs(r.rating)}`, up: r.rating > 0 } };
}

/** How many cups of each metal somebody has won. */
export const cupsWon = (c: Career): { tier: number; n: number; line: string }[] => c.cups.map((n, tier) => ({ tier, n, line: `${say(GRAILS[tier]!)}: ${number(n, 0)}` }));
/** What has to be done for a finish. */
export const needOf = (n: Need): string => (n.level ? say('needLevel', n.level) : n.rank !== undefined ? say('needRank', say(RANKS[n.rank]!.name)) : n.tasks ? say('needTasks', n.tasks) : n.cup !== undefined ? say(n.cup > 1 ? 'needGold' : 'needSilver') : say('needGun', n.gun!));
export const finishName = (id: string): string => say(FINISHES.find((f) => f.id === id)!.name);
const GRADE_WORDS: readonly TextKey[] = ['gradeBronze', 'gradeSilver', 'gradeGold'];
export const medalName = (id: string, grade: number): string => { const name = say(MEDALS.find((m) => m.id === id)!.name); return grade ? `${name}, ${say(GRADE_WORDS[Math.min(GRADES, grade) - 1]!)}` : name; };

/** How something new is announced, and which picture belongs to it. */
export interface Told { head: string; line: string; picture: { rank: number } | { medal: string; grade: number } | { finish: string } | { cup: number } | { sign: SignName; metal: Metal } }
export function toldOf(n: News): Told {
  switch (n.kind) {
    case 'level': return { head: say('newLevel'), line: say('levelNo', n.n), picture: { sign: 'level', metal: 'gold' } };
    case 'task': { const t = TASKS.find((x) => x.id === n.id)!; return { head: say('taskDone'), line: lineOf(t.line, t.of), picture: { sign: 'check', metal: 'sky' } }; }
    case 'day': return { head: say('dayDone'), line: say('tomorrow'), picture: { sign: 'sun', metal: 'gold' } };
    case 'medal': return { head: say('newMedal'), line: medalName(n.id, n.grade), picture: { medal: n.id, grade: n.grade } };
    case 'finish': return { head: say('newFinish'), line: n.gun ? `${finishName(n.id)}: ${weapon(n.gun).name}` : finishName(n.id), picture: { finish: n.id } };
    case 'cup': return { head: say('cupWon'), line: say(GRAILS[n.tier]!), picture: { cup: n.tier } };
    default: return { head: say(n.up ? 'rankUp' : 'rankDown'), line: say(RANKS[n.index]!.name), picture: { rank: n.index } };
  }
}
