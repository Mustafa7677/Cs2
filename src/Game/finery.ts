/** Finishes that weapons can wear: how each of them is earned, which weapons can have one, and what bots have. */
import data from '../Config/career.json' with { type: 'json' };
import type { Text3 } from '../Maps/types.ts';
import type { Wears } from '../Weapons/arms.ts';
import { isGun, isWeapon, weapon, WEAPONS } from '../Weapons/defs.ts';

/** What opens a finish: a level, a rank, tasks that were done, falls by the weapon that shall wear it, or a cup of this tier or a higher one. */
export interface Need { level?: number; rank?: number; tasks?: number; gun?: number; cup?: number }
/** Pages tell each other the place in this list, so new ones only come at its end. */
export const FINISHES = data.finishes as readonly { id: string; need: Need; name: Text3 }[];
/** Only guns and the dagger can wear a finish. */
export const dressable = (id: string): boolean => isWeapon(id) && (isGun(weapon(id)) || weapon(id).class === 'melee');

/** The number of a finish for messages, 0 for none, and the other way round. */
export const finishNo = (id: string | null | undefined): number => (id ? FINISHES.findIndex((f) => f.id === id) + 1 : 0);
export const finishAt = (n: number): string | null => FINISHES[n - 1]?.id ?? null;

/** Share of the bots that have one. */
const DRESSED = 0.42, NONE: Wears = {};
const sets: readonly Wears[] = FINISHES.map((f) => Object.fromEntries(WEAPONS.filter((w) => dressable(w.id)).map((w) => [w.id, f.id])));
/** What a bot with this number wears: nothing, or one finish on everything that it has; the same on every page. */
export function botWears(id: number): Wears { const h = Math.imul(id ^ (id >>> 15), 0x2c1b3c6d), k = ((h ^ (h >>> 12)) >>> 0) / 2 ** 32; return k < DRESSED ? sets[Math.floor((k / DRESSED) * sets.length)]! : NONE; }
