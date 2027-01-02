/** What the display and the pages say about the exercises for the aim. Only words and numbers, no picture. */
import { trialOf, type Career, type Prize } from '../Game/career.ts';
import { drillOf, DRILLS, GRADES, gradeOf, stepsOf, type Drill, type DrillId, type FactKey, type Outcome } from '../Game/drill.ts';
import type { Metal } from './emblems.ts';
import type { SignName } from './signs.ts';
import { percent, points, say, type TextKey } from './text.ts';

export const TRIAL_SIGNS: Readonly<Record<DrillId, SignName>> = { zhamby: 'zhamby', blink: 'bolt', lure: 'lure', heads: 'head', volley: 'magazine', three: 'three' };
/** What a mark is made of by its grade; the first one is not earned yet. */
export const GRADE_METALS: readonly Metal[] = ['stone', 'bronze', 'silver', 'gold'];
const GRADE_WORDS: readonly TextKey[] = ['gradeBronze', 'gradeSilver', 'gradeGold'], FACTS: Readonly<Record<FactKey, TextKey>> = { hits: 'factHits', accuracy: 'accuracy', average: 'factMean', best: 'factBest', onTarget: 'factKept', heads: 'heads', rounds: 'factSets', row: 'factRow' };
/** Seconds before the end from which on the clock is red. */
const HURRY = 5;
export const trialName = (id: DrillId): string => say(drillOf(id).name);
/** What it is about, with the points that a miss costs, that a target brings at most, and that the trunk of a scarecrow costs. */
export const ruleOf = (id: DrillId): string => { const d = drillOf(id); return say(d.rule, d.miss, d.most, d.body ?? 0, d.most); };
const took = (ms: number): string => (ms > 0 ? say('ms', Math.round(ms)) : '–'), capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
export const gradeName = (grade: number): string => capital(say(GRADE_WORDS[grade - 1]!));
/** Names and values of what is told about an exercise that is over. */
export const factsOf = (o: Pick<Outcome, 'facts'>): [string, string][] => o.facts.map(({ key, n }) => [say(FACTS[key]), key === 'accuracy' || key === 'onTarget' ? percent(n) : key === 'average' || key === 'best' ? took(n) : String(n)]);

/** What the plate has to know of an exercise. */
export type Running = Pick<Drill, 'id' | 'state' | 'left' | 'points' | 'shots' | 'hits' | 'round' | 'average'>;
/** What stands in the plate: the points between two other numbers, how much of the exercise is left from 1 to 0, and the grade that the points are worth already. */
export interface Plate { points: string; leftWord: string; left: string; rightWord: string; right: string; share: number; hurry: boolean; grade: number }
export function plateOf(d: Running, finger: boolean): Plate {
  const { time, rounds, fars } = drillOf(d.id), { left, round } = d, grade = gradeOf(d.id, d.points, finger), all = { points: String(d.points), grade }, nth = (of: number): string => `${Math.min(of, round + 1)} / ${of}`;
  if (rounds) return { ...all, leftWord: say('trialSignal'), left: nth(rounds), rightWord: say('trialMean'), right: took(d.average), share: 1 - Math.min(1, round / rounds), hurry: false };
  const run = d.state === 'run' || d.state === 'over', sec = run ? left ?? time : time; return { ...all, leftWord: say('trialTime'), left: String(Math.ceil(sec - 1e-6)), ...(fars ? { rightWord: say('trialStraw'), right: nth(fars.length) } : { rightWord: say('accuracy'), right: d.shots ? percent((d.hits / d.shots) * 100) : '–' }), share: time ? sec / time : 0, hurry: run && sec < HURRY };
}

/** What stands on the sheet at the end. */
export interface Sheet { grade: number; points: string; word: string; record: string; /** More points than ever before. */ fresh: boolean; facts: [string, string][]; /** How much of each magazine has hit. */ shares: readonly number[]; next: string; xp: string }
export function sheetOf(p: Prize, o: Pick<Outcome, 'facts' | 'rounds'>, finger: boolean): Sheet {
  const top = Math.max(p.was, p.grade), fresh = p.points > p.before, more = (stepsOf(p.id, finger)[top] ?? 0) - p.points;
  return { grade: p.grade, points: String(p.points), word: points(p.points), record: !fresh ? (p.before ? say('recordIs', p.before) : '') : p.before ? say('newRecord', p.points - p.before) : say('firstScore'), fresh, facts: factsOf(o), shares: o.rounds ?? [], next: top >= GRADES ? say('goldHave') : say('toGrade', gradeName(top + 1), more, points(more)), xp: p.xp ? say('xpMore', p.xp) : '' };
}

/** An exercise to choose, with the most points that the player has had in it, and what they are worth. */
export interface Tile { id: DrillId; name: string; best: number; grade: number }
export const tilesOf = (c: Pick<Career, 'trials'>, finger: boolean): Tile[] => DRILLS.map((id) => ({ id, name: trialName(id), ...trialOf(c, id, finger) }));
