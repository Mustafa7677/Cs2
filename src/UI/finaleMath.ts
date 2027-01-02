/** What is written over the end of a match. */
import type { Entrant } from '../Game/cup.ts';
import type { Honour, Winner } from '../Game/honours.ts';
import type { Fighter } from '../Game/fighter.ts';
import { HOW } from '../Game/session.ts';
import { ATTACK } from '../Game/siege.ts';
import type { Clash } from '../Game/teams.ts';
import type { Clip, Deed } from '../Replay/reel.ts';
import { signsOf } from './boardMath.ts';
import { clubOf, hopeOf } from './cupMath.ts';
import type { SignName } from './signs.ts';
import { say, type TextKey } from './text.ts';

/** How a match stands that is over. */
export interface Closing { readonly me: { readonly team: number; readonly kills: number; readonly name: string }; readonly winner: { readonly name: string; readonly kills: number } | number | null; readonly sides: readonly number[]; readonly siege: { readonly wins: readonly number[] } | null; readonly table: readonly unknown[]; /** It was a match of a cup. */ readonly clash?: Pick<Clash, 'stage' | 'rival'> | null }
export interface Head { /** The word itself, and who has won. */ word: string; line: string; won: boolean; /** Numbers of both sides, the own one first; or the line under the word where everybody plays alone. */ score: readonly { n: number; side: number; /** The team in a cup. */ club: Entrant | null }[]; below: string; /** Whose colours it wears. */ side: number }

/** What is said about the number that speaks for somebody. */
const NUMBER: Record<Honour, TextKey> = { captain: 'downs', best: 'downs', eagle: 'downs', torrent: 'harm', eye: 'headed', pillar: 'helped', shield: 'fellTimes', first: 'downs', second: 'downs', third: 'downs' };
const TITLE: Record<Honour, TextKey> = { captain: 'honourCaptain', best: 'honourBest', eagle: 'honourEagle', torrent: 'honourTorrent', eye: 'honourEye', pillar: 'honourPillar', shield: 'honourShield', first: 'honourFirst', second: 'honourSecond', third: 'honourThird' };

export function headOfEnd(m: Closing): Head {
  const w = m.winner, { team } = m.me; if (typeof w === 'number') { const won = w === team, own = team || w, at = (side: number): number => (m.siege ? m.siege.wins : m.sides)[side - 1] ?? 0; return { word: say(won ? 'victory' : 'defeat'), line: m.clash ? hopeOf(m.clash, won) : say(w === ATTACK ? 'attWin' : 'defWin'), won, score: [own, 3 - own].map((side, i) => ({ n: at(side), side, club: clubOf(m.clash, !i) })), below: '', side: w }; }
  const won = w === (m.me as unknown), place = m.table.indexOf(m.me) + 1; return { word: won ? say('victory') : place > 0 ? say('atPlace', place) : say('defeat'), line: won ? say('youWin') : say('nameWins', w?.name || say('friend')), won, score: [], below: say('downs', m.me.kills), side: 0 };
}
/** Pixels left free between two plates. */
const FREE = 4;
/** How wide plates may be whose middles stand at these places, in pixels, so that no two of them reach each other: each takes half of what lies between it and the nearest one. */
export const platesOf = (at: readonly number[]): number[] => at.map((a, i) => Math.min(...at.flatMap((b, j) => (j === i ? [] : [Math.abs(a - b) - FREE]))));
/** The title of somebody and the number that speaks for it; nothing for whoever is praised for nothing. */
export const praiseOf = (w: Winner): { title: string; number: string } => (w.honour ? { title: say(TITLE[w.honour]), number: say(NUMBER[w.honour], w.n) } : { title: '', number: '' });

/** Somebody who falls in the film of the best moment, with what and how; or the bomb that is made harmless in it. */
export interface Credit { what: Deed['what']; w: string | null; signs: SignName[]; name: string; side: number; me: boolean }
/** Whose moment it is; `odds`: so many stood against them when they were the last one of their side, 0 for no wonder. */
export interface Credits { name: string; side: number; me: boolean; odds: number; falls: Credit[] }
/** `people`: everybody who is there now. Whoever has left is still a friend. */
export function creditsOf({ hero, cast, falls }: Clip, people: readonly Pick<Fighter, 'id' | 'name' | 'kind' | 'team'>[]): Credits {
  const real = (id: number): (typeof people)[number] | undefined => people.find((f) => f.id === id), called = (id: number, name = ''): string => { const f = real(id); return f?.name || name || say(f?.kind === 'me' ? 'you' : 'friend'); }, mine = (id: number): boolean => real(id)?.kind === 'me', { id, name, team } = cast[hero]!, most = Math.max(0, ...falls.map((d) => (d.alone ? d.against : 0)));
  return { name: called(id, name), side: team, me: mine(id), odds: most > 1 ? most : 0, falls: falls.map((d) => ({ what: d.what, w: d.w?.id ?? null, signs: [...(d.how & HOW.BLIND ? ['blind' as const] : []), ...signsOf(d.how, d.head)], name: d.who ? called(d.who, cast.find((a) => a.id === d.who)?.name) : '', side: team ? 3 - team : 0, me: mine(d.who) })) };
}
