/** How people are drawn: the finer the larger they are to be seen, and everybody with a head of his own. */
import { DEG } from '../Physics/vec.ts';

/** For eyes close by, for everyday, for far away: how many of the triangles, and from how far on, HU, seen with an ordinary eye on a strong graphics card. */
export const DETAIL = [{ name: 'Near', share: 1, from: 0 }, { name: 'Mid', share: 0.4, from: 260 }, { name: 'Far', share: 0.15, from: 900 }] as const;
export type Detail = (typeof DETAIL)[number]['name'];
/** The ordinary eye, degrees from below to above. */
const EYE = 74;
/** A telescope brings people closer; a weaker graphics card (`lod` below 1) is content with less. */
export function detailOf(distance: number, fov: number, lod: number): Detail {
  const d = (distance * Math.tan((fov / 2) * DEG)) / Math.tan((EYE / 2) * DEG) / Math.max(0.05, lod); let name: Detail = 'Near'; for (const x of DETAIL) if (d >= x.from) name = x.name; return name;
}

export const HEADS = 3;
/** Which head somebody has: always the same one for the same person, and not the same for those who came one after the other. */
export const headOf = (id: number): number => ((Math.floor(id) % HEADS) + HEADS) % HEADS;
