/** What is shown for everybody whom the player brings down in a row: an amulet to which every one of them adds a part, until it shines like the sun. */
import type { Feat } from '../Game/row.ts';
import { METALS } from './emblems.ts';
import { inner } from './signs.ts';
import { say } from './text.ts';

const [L, M, D, K] = METALS.gold, SKY = METALS.sky, RED = ['#e0564c', '#a32f31'] as const;
/** The parts are drawn from here on; the middle of the amulet is at 0 0. */
export const FEAT_BOX = '-62 -36 124 72';

const around = (count: number, from: number, to: number, wide: number): string => Array.from({ length: count }, (_, i) => { const a = (i / count) * Math.PI * 2, s = (Math.PI / count) * wide, far = i % 2 ? to : to - 4, q = (b: number, r: number): string => `${(Math.cos(b) * r).toFixed(2)} ${(Math.sin(b) * r).toFixed(2)}`; return `M${q(a - s, from)}L${q(a, far)} ${q(a + s, from)}z`; }).join('');
const lozenge = (x: number, y: number, r: number): string => `M${x} ${y - r}L${x + r} ${y} ${x} ${y + r} ${x - r} ${y}z`;
/** One form on both sides, the left one in the light. */
const both = (f: (light: boolean) => string): string => `<g transform="scale(-1 1)">${f(true)}</g>${f(false)}`;
const fill = (c: string, d: string): string => `<path fill="${c}" d="${d}"/>`, rim = (d: string): string => `<path fill="${K}" stroke="${K}" stroke-width="3.400" stroke-linejoin="round" d="${d}"/>`;
const stroke = (c: string, w: number, d: string): string => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" d="${d}"/>`;
/** A ram's horn that grows out of the side; `up`: 1 or -1. */
const horn = (up: number, c: string): string => { const y = (v: number): string => (v * -up).toFixed(1), d = `M11 ${y(10)}C17.500 ${y(13)} 19 ${y(26.5)} 31 ${y(26.5)}C42.500 ${y(26.5)} 45 ${y(12.5)} 36 ${y(11)}C29.500 ${y(10)} 27.500 ${y(17)} 32 ${y(18.6)}`; return stroke(K, 7.6, d) + stroke(c, 4.2, d); };
/** A small lozenge in four facets. */
const bead = (x: number, y: number, r: number): string => rim(lozenge(x, y, r)) + fill(L, `M${x} ${y - r}L${x - r} ${y}H${x}z`) + fill(M, `M${x} ${y - r}L${x + r} ${y}H${x}zM${x} ${y + r}L${x - r} ${y}H${x}z`) + fill(D, `M${x} ${y + r}L${x + r} ${y}H${x}z`);

/** What the first one begins, and what each of the next four adds to it, from the front to the back. */
const PARTS: readonly ((n: number, head: boolean) => string)[] = [
  (n, head) => { const [a, b] = n < 5 ? RED : [SKY[1], SKY[2]], r = 21, s = 14.6; return rim(lozenge(0, 0, r)) + fill(L, `M0 ${-r}L${-r} 0H${-s}L0 ${-s}z`) + fill(M, `M0 ${-r}L${r} 0H${s}L0 ${-s}zM0 ${r}L${-r} 0H${-s}L0 ${s}z`) + fill(D, `M0 ${r}L${r} 0H${s}L0 ${s}z`) + fill(a, `M0 ${-s}L${-s} 0 0 ${s}z`) + fill(b, `M0 ${-s}L${s} 0 0 ${s}z`) + `<g transform="translate(-9.600 -9.700) scale(.8)" fill="#fff" color="#fff">${inner(head ? 'head' : 'skull')}</g>`; },
  () => both((light) => horn(1, light ? L : M)),
  () => both((light) => horn(-1, light ? M : D)),
  () => both((light) => stroke(K, 6.4, 'M20 0H46') + stroke(light ? L : M, 3, 'M20 0H46') + bead(51, 0, 6.5)) + bead(0, -29, 4.2) + bead(0, 29, 4.2),
  () => `<path fill="${M}" fill-opacity=".92" stroke="${K}" stroke-width="1.200" d="${around(24, 19, 35.5, 1)}"/>`,
];
/** What belongs inside the picture; the newest part stands apart, so that it can grow out of the others. */
export const featMark = (n: number, head: boolean): string => { const k = Math.min(n, PARTS.length); return Array.from({ length: k }, (_, i) => `<g data-part="${i + 1}"${i + 1 === k ? ' class="fresh"' : ''}>${PARTS[i]!(k, head)}</g>`).reverse().join(''); };

const WORDS = ['feat2', 'feat3', 'feat4', 'feat5'] as const;
export const featWord = ({ n, all }: Feat): string => (all ? say('featAll') : n < 2 ? '' : n < 6 ? say(WORDS[n - 2]!) : say('featMore', n));
