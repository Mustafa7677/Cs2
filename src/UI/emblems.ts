/**
 * Signs of rank and medals, cut like metal: every form has a lit left side and a shaded right one.
 * The ranks climb through four metals: a warrior's round shield in bronze, then silver with the horse-tail banners of those who lead, gold with sabres and a helmet, and the eight-pointed star with the wings of an eagle.
 */
import { MEDALS } from '../Game/career.ts';
import { inner, type SignName } from './signs.ts';

/** From the light to the shade; the last one is what lies behind. */
export type Shades = readonly [string, string, string, string];
const BRONZE: Shades = ['#eab98d', '#c5834f', '#84502f', '#3d2317'], SILVER: Shades = ['#f4f7fa', '#b9c4cf', '#75828e', '#333c46'], GOLD: Shades = ['#ffe9a8', '#f2bd40', '#aa7217', '#523508'], SKY: Shades = ['#b4f4ec', '#35bdb9', '#16737b', '#0a353d'], STONE: Shades = ['#6b7683', '#4a5460', '#363f49', '#1d232a'];
/** The metal of a medal by its grade; the first one is not earned yet. */
const GRADED = [STONE, BRONZE, SILVER, GOLD] as const;
export const METALS = { stone: STONE, bronze: BRONZE, silver: SILVER, gold: GOLD, sky: SKY } as const;
export type Metal = keyof typeof METALS;

export const n = (v: number): string => String(Math.round(v * 100) / 100), path = (fill: string, d: string, more = ''): string => `<path fill="${fill}" d="${d}"${more}/>`, line = (colour: string, w: number, d: string): string => `<path fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const MIRROR = ' transform="matrix(-1 0 0 1 64 0)"';
/** The right half of a form, in the shade, and its mirror image in the light. */
export const halves = (d: string, light: string, shade: string): string => path(shade, d) + path(light, d, MIRROR);
const turned = (deg: number, inside: string, x = 32, y = 34): string => `<g transform="rotate(${deg} ${x} ${y})">${inside}</g>`, flipped = (inside: string): string => `<g${MIRROR}>${inside}</g>`;
export const disc = (x: number, y: number, r: number, light: string, shade: string): string => path(light, `M${n(x)} ${n(y - r)}a${n(r)} ${n(r)} 0 000 ${n(r * 2)}z`) + path(shade, `M${n(x)} ${n(y - r)}a${n(r)} ${n(r)} 0 010 ${n(r * 2)}z`);
export const around = (count: number, f: (a: number, i: number) => string): string => Array.from({ length: count }, (_, i) => f((i / count) * Math.PI * 2 - Math.PI / 2, i)).join('');

/** A round shield with its boss; `studs` of them in the rim. */
function shield([l, m, d, k]: Shades, y: number, r: number, studs: number): string {
  return disc(32, y, r + 1.6, k, k) + disc(32, y, r, l, d) + disc(32, y, r * 0.8, m, `color-mix(in srgb, ${m} 62%, ${d})`) + line(k, 0.9, `M32 ${n(y - r * 0.8)}a${n(r * 0.8)} ${n(r * 0.8)} 0 110 ${n(r * 1.6)}a${n(r * 0.8)} ${n(r * 0.8)} 0 110-${n(r * 1.6)}`) + around(studs, (a) => `<circle cx="${n(32 + Math.cos(a) * r * 0.9)}" cy="${n(y + Math.sin(a) * r * 0.9)}" r="${n(r * 0.055)}" fill="${k}"/>`) + disc(32, y, r * 0.33, k, k) + disc(32, y, r * 0.27, l, m);
}
/** A pair of ram's horns on a shield, above and below its boss. */
const horns = (colour: string, y: number, r: number): string => { const s = r / 20, one = (up: number): string => { const q = (x: number, v: number): string => `${n(32 + x * s)} ${n(y + v * s * up)}`; return [1, -1].map((h) => line(colour, 1.7 * s, `M${q(0, -6.5)}C${q(0, -12)} ${q(4.5 * h, -15)} ${q(8 * h, -12.6)}C${q(10.6 * h, -10.5)} ${q(8.6 * h, -7)} ${q(6.2 * h, -8.2)}`)).join(''); }; return one(1) + one(-1); };
/** A spear upright behind the shield; `tail`: with the horse tail of a banner. */
const spear = ([l, m, d, k]: Shades, tail: string | null): string => path(k, 'M30 14h4v46h-4z') + path('#8a5b38', 'M30.800 14h2.400v46h-2.400z') + (tail ? path(k, 'M28.600 14.500h6.800l3.400 14.500-3.200-2.200-3.600 6-3.600-6-3.200 2.200z') + path(tail, 'M29.800 15.500h4.400l2.700 10.800-2.400-1.600-2.500 4.600-2.500-4.600-2.400 1.600z') : '') + path(k, 'M32-2.500l5.400 11L32 16.500l-5.400-8z') + path(l, 'M32 .5l-3.600 8L32 14z') + path(d, 'M32 .5l3.600 8L32 14z') + path(m, 'M29.600 13.200h4.800v2.600h-4.800z');
/** An arrow with its feathers. */
const arrow = ([l, m, d, k]: Shades): string => path(k, 'M30.200 8h3.600v52h-3.600z') + path('#a9774c', 'M31 8h2v52h-2z') + path(k, 'M32-1.500l5 11.500h-10z') + path(l, 'M32 2l-3 7h3z') + path(d, 'M32 2l3 7h-3z') + path(k, 'M27 50l5-4.500 5 4.500v13.500l-5-4-5 4z') + path('#c8433d', 'M28.200 50.700l2.800-2.500v9.600l-2.800 2.300z') + path('#8f2b2a', 'M35.800 50.700L33 48.200v9.600l2.800 2.300z') + path(m, 'M31 8.500h2v2h-2z');
/** A curved sabre from the lower left to the upper right. */
const sabre = ([l, m, d, k]: Shades): string => path(k, 'M15 55.500l3-3.200C32 43 43 28 50.500 4.500 54.500 26 44 47 23 58l-3.500 2z') + path(l, 'M20.500 53.500C34 44 44.500 29 50.300 10 48 30 38 45.500 22.500 55.500z') + path(d, 'M22.500 55.500C38 45.500 48 30 50.300 10c1.700 18-8 36-26 47z') + path(k, 'M12 50.500l4.500-4 12 13.500-4.500 4z') + path(m, 'M14 50.700l2.300-2 9.700 10.900-2.300 2z') + path(k, 'M11 60l6.500-6.500 3.500 3.500-6.500 6.500z') + path('#8a5b38', 'M12.700 60.200l5-5 2 2-5 5z');
/** A pointed helmet that stands on the shield. */
const helmet = ([l, m, d, k]: Shades, plume: string): string => path(k, 'M32-1.500l3.200 8.500C43 9.500 47 15.500 47 23.500v5H17v-5C17 15.500 21 9.500 28.800 7z') + path(plume, 'M32 .8c2.600 1.800 3 4.600 1 7.700h-2c-2-3.100-1.600-5.900 1-7.700z') + halves('M32 8.400c7.800.7 12.600 6.300 12.800 14.600H32z', l, d) + path(m, 'M30.600 8.400h2.800V23h-2.800z') + halves('M32 23.400h13.200v3.800H32z', m, d);
/** The wings of an eagle; `all`: with the long feathers too. */
const wings = ([l, m, d, k]: Shades, all: boolean): string => { const feather = (a: string, b: string): string => path(k, a, ` stroke="${k}" stroke-width="2.200" stroke-linejoin="round"`) + path(b, a), right = (c: readonly [string, string, string]): string => (all ? feather('M38 24L64 4.500 60.500 17 42 30.500z', c[0]) : '') + feather('M40 28.500L62 18.500 57 28.500 42 36z', c[1]) + feather('M41 35L57.500 30 51.500 39 41 42z', c[2]) + feather('M40 41.500L52 40.500 46.500 48 38 48z', c[0]); return right([m, d, m]) + flipped(right([l, m, l])); };
/** An eight-pointed star, two squares one over the other, cut into facets. */
const star = ([l, m, d, k]: Shades, y: number, r: number): string => { const q = (a: number, far: number): string => `${n(32 + Math.cos(a) * far)} ${n(y + Math.sin(a) * far)}`, e = Math.PI / 8, notch = r * 0.7654, edge = (by: number): string => `M${Array.from({ length: 16 }, (_, i) => q(i * e - Math.PI / 2, (i % 2 ? notch : r) + by)).join('L')}z`; return path(k, edge(2)) + around(8, (a) => path(Math.cos(a - e / 2) < 0.05 ? l : m, `M32 ${n(y)}L${q(a, r)} ${q(a - e, notch)}z`) + path(Math.cos(a + e / 2) < 0.05 ? m : d, `M32 ${n(y)}L${q(a, r)} ${q(a + e, notch)}z`)); };
/** Rays of the sun behind everything. */
const rays = ([l, m]: Shades, y: number, from: number, to: number, count: number): string => around(count, (a, i) => { const s = 0.5 * ((Math.PI * 2) / count) * 0.62, far = i % 2 ? to : to - 3, q = (b: number, r: number): string => `${n(32 + Math.cos(b) * r)} ${n(y + Math.sin(b) * r)}`; return path(i % 2 ? m : l, `M${q(a - s, from)}L${q(a, far)} ${q(a + s, from)}z`); });
const CRIMSON = '#c8433d', WHITE = '#e9edf1';

const RANK_MARKS: readonly (() => string)[] = [
  () => shield(BRONZE, 33, 21, 0),
  () => shield(BRONZE, 33, 22, 8) + horns(BRONZE[3], 33, 20),
  () => turned(-45, arrow(SILVER), 32, 33) + turned(45, arrow(SILVER), 32, 33) + shield(BRONZE, 33, 17.500, 12) + horns(BRONZE[3], 33, 16),
  () => spear(SILVER, CRIMSON) + shield(SILVER, 44, 15.500, 8) + horns(SILVER[3], 44, 14.500),
  () => turned(-31, spear(SILVER, CRIMSON), 32, 42) + turned(31, spear(SILVER, CRIMSON), 32, 42) + shield(SILVER, 44, 15.500, 12) + horns(SILVER[3], 44, 14.500),
  () => turned(-43, spear(SILVER, WHITE), 32, 42) + turned(43, spear(SILVER, WHITE), 32, 42) + spear(SILVER, CRIMSON) + shield(SILVER, 45, 15.500, 16) + horns(SILVER[3], 45, 14.500),
  () => sabre(SILVER) + flipped(sabre(SILVER)) + shield(GOLD, 35, 18, 12) + horns(GOLD[3], 35, 16.500),
  () => sabre(SILVER) + flipped(sabre(SILVER)) + shield(GOLD, 41, 17, 12) + helmet(GOLD, CRIMSON),
  () => rays(GOLD, 34, 20, 33, 32) + sabre(SILVER) + flipped(sabre(SILVER)) + shield(GOLD, 41, 17, 16) + helmet(SILVER, CRIMSON),
  () => wings(GOLD, false) + star(SKY, 33, 19) + disc(32, 33, 7.500, GOLD[3], GOLD[3]) + disc(32, 33, 6.200, GOLD[0], GOLD[1]),
  () => wings(GOLD, true) + star(SKY, 35, 18.500) + disc(32, 35, 9, GOLD[3], GOLD[3]) + horns(GOLD[1], 35, 9.500) + disc(32, 35, 3, GOLD[0], GOLD[1]) + `<g transform="translate(17.600 4.500) scale(.45)">${helmet(GOLD, CRIMSON)}</g>`,
  () => rays(GOLD, 32, 18, 33, 40) + wings(GOLD, true) + star(SKY, 34, 20.500) + star(GOLD, 34, 12) + disc(32, 34, 4.600, SKY[3], SKY[3]) + disc(32, 34, 3.400, SKY[0], SKY[1]) + `<g transform="translate(16 -2.500) scale(.5)">${helmet(GOLD, WHITE)}</g>`,
];
export const RANK_PICTURES = RANK_MARKS.length;
/** What belongs inside the picture of a rank; the first one is a sign for somebody who has none yet. */
export const rankMark = (index: number | null): string => (index === null ? shield(STONE, 33, 21, 0) : (RANK_MARKS[index] ?? RANK_MARKS[0]!)());

/** What each medal shows. */
const MEDAL_SIGNS: Readonly<Record<string, SignName>> = { fighter: 'skull', aim: 'head', victor: 'cup', star: 'star', ace: 'dice', alone: 'shield', herald: 'bomb', calm: 'pliers', blade: 'dagger', blast: 'blast', eagle: 'scope', pocket: 'pistol', walls: 'wall', race: 'steps', road: 'globe', row: 'flame', trials: 'target', diligent: 'check' };
/** A sun whose rays are its rim, and a sign in it. */
function sunMark([l, m, d, k]: Shades, name: SignName, ink: string, y: number): string {
  return around(24, (a) => { const s = 0.105, q = (b: number, r: number): string => `${n(32 + Math.cos(b) * r)} ${n(y + Math.sin(b) * r)}`; return path(Math.cos(a) < 0 ? l : m, `M${q(a - s, 24)}L${q(a, 30)} ${q(a + s, 24)}z`); }) + disc(32, y, 26, l, d) + disc(32, y, 22.500, k, k) + disc(32, y, 21.300, '#1b222a', '#141a21') + `<g transform="translate(18.500 ${n(y - 13.500)}) scale(1.125)" fill="${ink}" color="${ink}">${inner(name)}</g>`;
}
/** What belongs inside the picture of a medal: the sun with its sign, and a notch for every grade. */
export function medalMark(id: string, grade: number): string {
  const metal = GRADED[grade] ?? STONE, [l, , d, k] = metal; return sunMark(metal, MEDAL_SIGNS[id] ?? 'star', grade ? l : '#8a96a3', 30) + Array.from({ length: grade }, (_, i) => { const x = 32 + (i - (grade - 1) / 2) * 11; return path(k, `M${n(x)} 50.500l6.300 6.300-6.300 6.300-6.300-6.300z`) + path(l, `M${n(x)} 52.500v8.600l-4.300-4.300z`) + path(d, `M${n(x)} 52.500l4.300 4.300-4.300 4.300z`); }).join('');
}
export const MEDAL_PICTURES: readonly string[] = MEDALS.map((x) => x.id);

export const svg = (inside: string, kind: string): SVGSVGElement => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '-2 -4 68 70'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', kind); s.innerHTML = inside; return s; };
export const rankSign = (index: number | null): SVGSVGElement => svg(rankMark(index), 'emblem');
export const sunSign = (name: SignName, metal: Metal): SVGSVGElement => svg(sunMark(METALS[metal], name, METALS[metal][0], 31), 'emblem');
export const medalSign = (id: string, grade: number): SVGSVGElement => svg(medalMark(id, grade), `emblem medal${grade ? '' : ' none'}`);
