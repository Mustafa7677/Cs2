/** What is written over the end of a match. */
import type { Honour, Winner } from '../Game/honours.ts';
import { ATTACK } from '../Game/siege.ts';
import { say, type TextKey } from './text.ts';

/** How a match stands that is over. */
export interface Closing { readonly me: { readonly team: number; readonly kills: number; readonly name: string }; readonly winner: { readonly name: string; readonly kills: number } | number | null; readonly sides: readonly number[]; readonly siege: { readonly wins: readonly number[] } | null; readonly table: readonly unknown[] }
export interface Head { /** The word itself, and who has won. */ word: string; line: string; won: boolean; /** Numbers of both sides, the own one first; or the line under the word where everybody plays alone. */ score: readonly { n: number; side: number }[]; below: string; /** Whose colours it wears. */ side: number }

/** What is said about the number that speaks for somebody. */
const NUMBER: Record<Honour, TextKey> = { best: 'downs', eagle: 'downs', torrent: 'harm', eye: 'headed', pillar: 'helped', shield: 'fellTimes', first: 'downs', second: 'downs', third: 'downs' };
const TITLE: Record<Honour, TextKey> = { best: 'honourBest', eagle: 'honourEagle', torrent: 'honourTorrent', eye: 'honourEye', pillar: 'honourPillar', shield: 'honourShield', first: 'honourFirst', second: 'honourSecond', third: 'honourThird' };

export function headOfEnd(m: Closing): Head {
  const w = m.winner, { team } = m.me; if (typeof w === 'number') { const won = w === team, own = team || w, at = (side: number): number => (m.siege ? m.siege.wins : m.sides)[side - 1] ?? 0; return { word: say(won ? 'victory' : 'defeat'), line: say(w === ATTACK ? 'attWin' : 'defWin'), won, score: [own, 3 - own].map((side) => ({ n: at(side), side })), below: '', side: w }; }
  const won = w === (m.me as unknown), place = m.table.indexOf(m.me) + 1; return { word: won ? say('victory') : place > 0 ? say('atPlace', place) : say('defeat'), line: won ? say('youWin') : say('nameWins', w?.name || say('friend')), won, score: [], below: say('downs', m.me.kills), side: 0 };
}
/** Pixels left free between two plates. */
const FREE = 4;
/** How wide plates may be whose middles stand at these places, in pixels, so that no two of them reach each other: each takes half of what lies between it and the nearest one. */
export const platesOf = (at: readonly number[]): number[] => at.map((a, i) => Math.min(...at.flatMap((b, j) => (j === i ? [] : [Math.abs(a - b) - FREE]))));
/** The title of somebody and the number that speaks for it; nothing for whoever is praised for nothing. */
export const praiseOf = (w: Winner): { title: string; number: string } => (w.honour ? { title: say(TITLE[w.honour]), number: say(NUMBER[w.honour], w.n) } : { title: '', number: '' });
