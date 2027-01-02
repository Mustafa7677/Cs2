/** The teams that take part in a cup beside that of the player: who they are, and in what manner they play. */
import type { Style } from '../Bots/plan.ts';
import data from '../Config/cup.json' with { type: 'json' };
import type { Text3 } from '../Maps/types.ts';

export type TeamId = 'horses' | 'snakes' | 'wolves' | 'rams' | 'falcons' | 'leopards' | 'eagles';
/** What a side of bots likes. */
export interface Manner {
  /** How much rather than others they attack in each of these ways. */ readonly styles: Readonly<Partial<Record<Style, number>>>; /** How often one of them has the long rifle when there is money for it, 0..1. */ readonly snipers: number;
  /** How much more than others they like to risk, −1..1. */ readonly daring: number; /** Guns that they like beside the usual rifles, and how often somebody wants one of them. */ readonly wishes: readonly string[]; readonly often: number;
}
export interface Team {
  readonly id: TeamId; readonly name: Text3; /** What they are called for short. */ readonly short: Text3; /** How they play, for whoever meets them. */ readonly line: Text3; /** 1..7. */ readonly strength: number; /** Where they like to play best, and the side on which they begin. */ readonly town: string; readonly begins: number;
  readonly players: readonly string[]; /** The best of them. */ readonly star: string; readonly manner: Manner;
}
export const TEAMS = data.teams as readonly Team[];
export const teamOf = (id: TeamId): Team => TEAMS.find((t) => t.id === id)!;
/** What a match of a cup has beside other matches: against whom it is, how far the cup has come, and how the others play. */
export interface Clash { readonly tier: number; /** 0: quarter-final, 1: semi-final, 2: final. */ readonly stage: number; readonly rival: TeamId; /** Name of the one among them who is better than the others. */ readonly star: string; readonly manner: Manner }
