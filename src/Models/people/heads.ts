/** Three heads for each side. The face is the same under all of them; what covers it differs, so that a team is not five twins. */
import type { N3 } from '../../Animation/xf.ts';
import { v3 } from '../../Physics/vec.ts';
import type { RGB } from '../meshKit.ts';
import { cone, ellipsoid, flatCone, smax, smin, wobble, type Field } from '../sdf.ts';
import { WEAR, type Look } from '../wear.ts';
import { above, ahead, bump, laid, dome, neck, onHead, plaque, round, S, type Sculptor } from './sculptor.ts';

const EYE = { x: 3.42, y: 1.27, z: 68.02, r: 0.52 } as const, LO: N3 = [-4.6, -4, 62], HI: N3 = [6, 4, 74];
const skull: Field = (x, y, z) => {
  const Y = Math.abs(y); let d = ellipsoid(x, y, z, [0.05, 0, 69], [3.95, 3.05, 4]); d = smin(d, ellipsoid(x, y, z, [1.45, 0, 66.6], [2.75, 2.4, 3.6]), 1.2);
  d = smin(d, cone(x, Y, z, [0.3, 2, 65.3], [3, 0.7, 63.9], 0.85, 0.75), 0.7); d = smin(d, ellipsoid(x, y, z, [3.5, 0, 63.9], [0.8, 0.9, 0.75]), 0.5); d = smin(d, ellipsoid(x, Y, z, [2.75, 1.72, 66.85], [1.15, 0.85, 0.7]), 0.6);
  d = smin(d, cone(x, Y, z, [3.72, 0.5, 69.02], [2.95, 2.05, 69.02], 0.46, 0.38), 0.5); d = smax(d, -ellipsoid(x, Y, z, [4.35, 1.28, 68.02], [0.9, 0.85, 0.5]), 0.35);
  d = smin(d, cone(x, y, z, [3.8, 0, 68.4], [4.78, 0, 66.4], 0.32, 0.43), 0.4); d = smin(d, ellipsoid(x, Y, z, [4.3, 0.42, 66.2], [0.46, 0.34, 0.3]), 0.2); d = smin(d, ellipsoid(x, y, z, [3.95, 0, 65.05], [0.46, 0.85, 0.36]), 0.3); return smin(d, ellipsoid(x, Y, z, [0.05, 3.05, 67.5], [0.8, 0.42, 1.15]), 0.25);
};
/** From the collar to the back of the head. */
const nape: Field = (x, y, z) => cone(x, y, z, [-0.7, 0, 58.5], [0.1, 0, 65.4], 2.7, 2.45);
const SKIN: RGB = [1.02, 0.96, 0.88], HAIR: RGB = [0.16, 0.12, 0.09];
const slot = (w: number, h: number, z0: number): Field => (x, y, z) => Math.max(plaque(y, z - z0, w, h, 0.55), 0.4 - x);
/** Turned backwards about a line from ear to ear and moved, so that goggles can sit on the brow. */
const moved = (f: Field, dx: number, dz: number, deg: number): Field => { const a = (deg * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a); return (x, y, z) => { const p = x - dx, q = z - dz - 68; return f(p * c + q * n, y, 68 - p * n + q * c); }; };

/** What is to be seen of the face between two heights, with the eyes and the brows. */
function face(s: Sculptor, low: number, high: number): void {
  const lid: Field = (x, y, z) => { const Y = Math.abs(y) - EYE.y, r = Math.hypot(x - EYE.x, Y, z - EYE.z) - EYE.r - 0.05, open = Math.max(Math.abs(z - EYE.z + 0.02) - 0.23 * Math.max(0, 1 - (Y / 0.66) ** 2), 3.5 - x); return smax(Math.abs(r) - 0.06, -open, 0.05); };
  s.soft((x, y, z) => smax(smin(skull(x, y, z), lid(x, y, z), 0.16), Math.max(low - z, z - high, -0.4 - x), 0.1), [-1, -4, low - 0.4], [6, 4, high + 0.4], 0.17, 900, { mat: 'skin', tint: SKIN }, onHead, round(0.4, 0, 3.6)); if (s.far) return;
  s.hard(onHead, (k) => { const n = s.close ? 14 : 8; for (const q of [1, -1]) k.at(EYE.x, EYE.y * q, EYE.z, () => { k.rot('y', 90, () => { k.with({ mat: 'marble', tint: [1.1, 1.06, 1.02] }, () => k.lathe([[EYE.r, 0], [EYE.r * 0.87, EYE.r * 0.5], [EYE.r * 0.5, EYE.r * 0.87]], n)); k.with({ mat: 'darkglass', tint: [3.2, 1.9, 1] }, () => k.lathe([[0.235, 0.475], [0.13, 0.518], [0, 0.535]], n)); k.with({ mat: 'polymer', tint: [0.12, 0.12, 0.12] }, () => k.lathe([[0.11, 0.53], [0, 0.545]], n)); }); }); });
  s.sides((_i, k) => s.soft((x, y, z) => cone(x, y * k, z * 1, [4.02, 0.52, 69.0], [3.34, 2.1, 69.16], 0.2, 0.1) + wobble(x * 6, y * 6, z * 3) * 0.05, [2.9, k > 0 ? 0 : -2.6, 68.4], [4.6, k > 0 ? 2.6 : 0, 69.8], 0.14, 120, { mat: 'knit', tint: HAIR }, onHead, ahead(2)));
}
/** A knitted mask over head, face and neck; `open`: where one looks out. */
function mask(s: Sculptor, tint: RGB, open: Field | null, top: number): void {
  const f: Field = (x, y, z) => smin(skull(x, y, z) - 0.17, nape(x, y, z) - 0.24, 0.8) - 0.1 * s.pleat(x * 0.6, y * 0.6, z * 1.1) * S((65.5 - z) / 2.5) - 0.02 * Math.sin(z * 9);
  s.soft((x, y, z) => { const d = smax(f(x, y, z), Math.max(58.9 - z, z - top), 0.1); return open ? smax(d, -open(x, y, z), 0.12) : d; }, [-4.8, -4, 58.5], [6, 4, top + 0.4], 0.27, top < 74 ? 820 : 1150, { mat: 'knit', tint }, neck, round(0.3, 0, 3.6, 1.2));
  if (open && !s.far) s.soft((x, y, z) => Math.hypot(f(x, y, z) - 0.02, open(x, y, z)) - 0.15, [0.2, -3.6, 66], [6, 3.6, 70.4], 0.18, 420, { mat: 'knit', tint: tint.map((v) => v * 0.85) as unknown as RGB }, onHead, ahead(1.2));
}
/** Goggles: a curved pane in a soft frame. */
function goggles(s: Sculptor, pane: RGB, frame: RGB, put: [number, number, number] | null, strapOn: Field, strapZ: (x: number) => number): void {
  const r: Field = (x, y) => Math.hypot((x - 0.3) / 1.06, y / 0.98) - 4.12, edge: Field = (x, y, z) => smax(plaque(Math.atan2(y, x - 0.3) * 4.1, z - 68.15, 3.5, 1.32, 0.8), -(Math.hypot(y * 1.05, (z - 66.5) * 0.95) - 0.85), 0.35), as = (f: Field): Field => (put ? moved(f, ...put) : f), lo: N3 = put ? [-1, -4.8, 69] : [-0.4, -4.8, 66], hi: N3 = put ? [7.4, 4.8, 76] : [6, 4.8, 70.4];
  s.soft(as((x, y, z) => smax(Math.abs(r(x, y, z) + 0.45) - 0.53, Math.max(edge(x, y, z) + 0.05, -x), 0.08)), lo, hi, 0.24, 360, { mat: 'darkglass', tint: pane }, onHead, ahead());
  s.soft(as((x, y, z) => smax(Math.hypot(Math.max(0, Math.abs(r(x, y, z) + 0.35) - 0.38), edge(x, y, z) - 0.02) - 0.24, -x, 0.05)), lo, hi, 0.19, 620, { mat: 'polymer', tint: frame, wear: 0.3 }, onHead, ahead());
  s.soft(laid(strapOn, 0.16, (x, y, z) => Math.max(Math.abs(z - strapZ(x)) - 0.62, x - 1.9), 0.08), [-7, -6, 65.4], [2.4, 6, 74.5], 0.26, 430, { mat: 'nylon', tint: frame.map((v) => v * 0.5) as unknown as RGB }, onHead, round(0, 0, 4.6));
}
function headset(s: Sculptor, tint: RGB, band: boolean): void {
  const n = s.close ? 0.14 : 0; s.hard(onHead, (k) => k.at(-0.35, 0, 67.35, () => { k.mirrorY(() => { k.with({ mat: 'polymer', tint: [0.5, 0.52, 0.55] }, () => k.cbox(0, 3.55, 0, 2.7, 0.8, 3.3, n * 2.4)); k.with({ mat: 'polymer', tint }, () => { k.cbox(0, 4.32, 0, 2.9, 1, 3.5, n * 3); k.cbox(0, 4.84, 0.1, 1.7, 0.24, 2.2, n); }); }); }));
  s.hard(onHead, (k) => { k.with({ mat: 'polymer', tint: [0.42, 0.44, 0.47] }, () => { k.sweep([v3(0.9, 4.5, 66.2), v3(2.6, 4.2, 65.2), v3(4.2, 3, 64.7), v3(4.95, 1.6, 64.8)], 0.11, 6); k.ball(5, 1.3, 64.82, 0.26, 0.4, 0.3, 8, 6); if (band) { const a: ReturnType<typeof v3>[] = []; for (let i = 0; i <= 14; i++) { const t = (i / 14) * Math.PI; a.push(v3(-0.35, Math.cos(t) * 4.1, 69 + Math.sin(t) * 5)); } k.sweep(a, 0.24, 6); } }); });
}
/** A helmet with cut-out ears, rails, a mount on the brow and straps. */
const shell: Field = (x, y, z) => ellipsoid(x, y, z, [-0.25, 0, 69.1], [5.05, 4.4, 5.15]), rim = (x: number): number => 70.75 + 0.45 * bump(x, 0.2, 2) - 3.1 * S((-x - 1.5) / 2.3);
function helmet(s: Sculptor, cover: RGB): void {
  const dark: RGB = [0.5, 0.53, 0.58];
  s.soft((x, y, z) => smax(shell(x, y, z), rim(x) - z, 0.1), [-6, -5.2, 66.8], [5.6, 5.2, 75], 0.3, 1050, { mat: 'camo', tint: cover }, onHead, dome(-0.25, 0, 69.1, 4.8));
  s.soft((x, y, z) => Math.hypot(shell(x, y, z) + 0.24, z - rim(x)) - 0.27, [-6, -5.2, 66.4], [5.6, 5.2, 72.4], 0.24, 460, { mat: 'polymer', tint: dark, wear: 0.3 }, onHead, round(0, 0, 4.6));
  s.sides((_i, k) => { s.soft(laid(shell, 0.26, (x, y, z) => Math.max(plaque(x + 0.3, z - 72.1 + 0.05 * (x + 0.3) ** 2, 2.9, 0.55, 0.2), 1 - y * k), 0.06), [-4, k > 0 ? 2.4 : -5.2, 70.4], [3.4, k > 0 ? 5.2 : -2.4, 73.4], 0.24, 240, { mat: 'polymer', tint: dark, wear: 0.4 }, onHead, (x, _y, z) => [x, z]);
    const strap = (a: N3, b: N3, t: number): void => s.soft((x, y, z) => flatCone(x, y * k, z, a, b, 0.42, 0.42, [0, 1, 0.2], 0.3), [Math.min(a[0], b[0]) - 0.7, Math.min(a[1] * k, b[1] * k) - 0.7, Math.min(a[2], b[2]) - 0.7], [Math.max(a[0], b[0]) + 0.7, Math.max(a[1] * k, b[1] * k) + 0.7, Math.max(a[2], b[2]) + 0.7], 0.2, t, { mat: 'nylon', tint: [0.2, 0.22, 0.25] }, onHead, (x, y, z) => [x + y, z]); strap([2.1, 3.55, 70.9], [2.7, 2.35, 64.5], 110); strap([-2.4, 3.6, 68.6], [2.7, 2.35, 64.4], 120); });
  s.soft(laid((x, y, z) => skull(x, y, z) - 0.28, 0.16, (x, y, z) => Math.max(Math.abs(z - 63.9 - 0.12 * (x - 3)) - 0.5, 1.6 - x), 0.08), [1, -3.4, 62.6], [5.2, 3.4, 65.2], 0.2, 200, { mat: 'nylon', tint: [0.2, 0.22, 0.25] }, onHead, ahead());
  s.soft(laid(shell, 0.1, (x, y, z) => Math.max(Math.abs(y) - 1.25, 73 - z, x - 2), 0.04), [-5, -1.6, 72.6], [2.4, 1.6, 75], 0.26, 150, { mat: 'nylon', tint: cover.map((v) => v * 0.62) as unknown as RGB }, onHead, above());
  s.hard(onHead, (k) => { const e = s.close ? 0.12 : 0; k.with({ mat: 'polymer', tint: dark }, () => { k.at(4.35, 0, 72.35, () => k.rot('y', -38, () => { k.cbox(0.05, 0, 0, 0.34, 1.9, 1.9, e); k.cbox(0.3, 0, 0.1, 0.4, 1.1, 1, e); })); k.at(-5, 0, 70.3, () => k.rot('y', 12, () => k.cbox(0, 0, 0, 0.9, 2.5, 2, e * 2))); k.at(-2.6, 2.4, 73.1, () => k.cbox(0, 0, 0.2, 1, 0.8, 0.5, e)); }); k.with({ mat: 'nylon', tint: [2, 2.1, 2.2] }, () => k.at(-5.5, 0, 70.6, () => k.rot('y', 12, () => k.cbox(0, 0, 0, 0.1, 1.7, 0.7, 0)))); });
}
function shades(s: Sculptor, pane: RGB): void {
  const r: Field = (x, y) => Math.hypot((x - 0.35) / 1.12, y / 0.94) - 3.72, one: Field = (x, y, z) => { const a = Math.abs(Math.atan2(y, x - 0.35) * 3.7); return plaque(a - 1.62, z - 68.1 + 0.1 * a, 1.45, 0.78, 0.5); };
  s.soft((x, y, z) => smax(Math.abs(r(x, y, z) + 0.3) - 0.4, Math.max(one(x, y, z), -x), 0.04), [0, -4, 66.8], [5.2, 4, 69.4], 0.17, 340, { mat: 'darkglass', tint: pane }, onHead, ahead());
  s.soft((x, y, z) => { const a = Math.abs(Math.atan2(y, x - 0.35) * 3.7); return Math.max(Math.min(Math.hypot(r(x, y, z), z - 68.92 + 0.1 * a) - 0.13, Math.hypot(r(x, y, z) + 0.12, z - 68.5) - 0.13 + (a > 0.5 ? 9 : 0)), a - 3.4, -x); }, [0, -4, 67.6], [5.4, 4, 69.6], 0.14, 260, { mat: 'polymer', tint: [0.4, 0.4, 0.42] }, onHead, ahead());
  s.hard(onHead, (k) => k.with({ mat: 'polymer', tint: [0.4, 0.4, 0.42] }, () => { for (const q of [1, -1]) k.sweep([v3(2.9, 3.05 * q, 68.7), v3(1, 3.5 * q, 68.6), v3(-0.6, 3.45 * q, 68.3)], 0.13, 5); }));
}
function cap(s: Sculptor, tint: RGB): void {
  const top: Field = (x, y, z) => ellipsoid(x, y, z, [-0.15, 0, 69.4], [4.6, 3.75, 4.35]) - 0.05 * Math.max(0, Math.cos(Math.atan2(y, x + 0.1) * 6)) ** 12 * -1;
  s.soft((x, y, z) => smax(top(x, y, z), 69.55 - 0.25 * S(-x / 3) - z, 0.14), [-5.4, -4.6, 68.6], [5.2, 4.6, 74.6], 0.3, 760, { mat: 'cloth', tint }, onHead, dome(-0.1, 0, 69.4, 4.2));
  s.soft((x, y, z) => smax(Math.abs(z - 69.95 + 0.13 * (x - 3.4) + 0.085 * y * y) - 0.13, Math.max(Math.hypot((x - 3) / 4.3, y / 3.35) - 1, 2.6 - x) * 2.4, 0.1), [2.2, -3.8, 67.6], [7.8, 3.8, 70.8], 0.22, 360, { mat: 'cloth', tint: tint.map((v) => v * 0.9) as unknown as RGB, wear: 0.25 }, onHead, (x, y) => [x, y]);
  s.hard(onHead, (k) => { k.with({ mat: 'nylon', tint: [0.18, 0.95, 1.35] }, () => k.at(4.02, 0, 71.35, () => k.rot('y', -24, () => k.cbox(0, 0, 0, 0.3, 2.3, 1.3, s.close ? 0.06 : 0)))); k.with({ mat: 'nylon', tint: [2.2, 1.55, 0.2] }, () => k.at(4.19, 0, 71.35, () => k.rot('y', 66, () => k.lathe([[0.42, 0], [0, 0.03]], 12)))); });
}

/** Cloth wound around head and face: everything but the eyes. */
function shawl(s: Sculptor, tint: RGB): void {
  const open = slot(2.55, 0.95, 68.2), hull: Field = (x, y, z) => { let d = ellipsoid(x, y, z, [-0.2, 0, 69.5], [4.75, 3.95, 4.5]); d = smin(d, skull(x, y, z) - 0.55, 0.8); d = smin(d, nape(x, y, z) - 0.9, 1.2); const a = Math.atan2(y, x); return d - 0.34 * s.pleat(x * 0.3 + 2, y * 0.3, z * 0.95 + Math.sin(a) * 1.3) - 0.1 * Math.sin(z * 2.2 + Math.sin(a + 0.6) * 3.2 + x * 0.5); };
  s.soft((x, y, z) => smax(smax(hull(x, y, z), 59.4 - z, 0.3), -open(x, y, z), 0.3), [-6.2, -5.6, 58.8], [6.8, 5.6, 75.4], 0.3, 1800, { mat: 'fabric', tint }, neck, round(0, 0, 4.4, 2.4));
  // two ends that hang behind the left shoulder
  for (const [a, b, t] of [[[-3.8, 2.2, 66.4], [-5.6, 3.9, 57.4], 260], [[-4.3, 0.6, 66], [-6.4, 1.3, 58.6], 220]] as [N3, N3, number][]) s.soft((x, y, z) => flatCone(x, y, z, a, b, 0.8, 1.5, [1, 0.2, 0.1], 0.3) - 0.1 * s.pleat(x, y * 0.9, z * 0.5), [-8.4, -1.6, 55.4], [-2.4, 6, 68], 0.3, t, { mat: 'fabric', tint }, neck, (_x, y, z) => [y * 2.4, z * 2.4]);
}
/** The winter hat of the steppe: a crown of cloth, fur on brow and ears. */
function tymaq(s: Sculptor, cloth: RGB): void {
  const fur: RGB = [0.5, 0.33, 0.2], hair = (x: number, y: number, z: number): number => 0.34 * wobble(x * 1.5, y * 1.5, z * 1.1) + 0.12 * wobble(x * 3.4, y * 3.4, z * 2.2);
  s.soft((x, y, z) => { const t = Math.max(0, z - 70.6) / 5.4, a = Math.atan2(y, x); return smax((Math.hypot(x * 0.96, y * 1.08) - 4.15 * Math.sqrt(Math.max(0, 1 - Math.min(1, t) ** 2.2)) + 0.1 * Math.abs(Math.cos(a * 3)) ** 8) * 0.75, 70 - z, 0.1); }, [-5.2, -4.8, 69.6], [5.2, 4.8, 76.6], 0.3, 620, { mat: 'cloth', tint: cloth }, onHead, dome(0, 0, 70, 4.4));
  s.soft((x, y, z) => { const r = Math.hypot(x * 0.95, y * 1.1) - 4.35; return Math.hypot(r, (z - 71.1 - x * 0.1) * 0.66) - 1.02 + hair(x, y, z); }, [-6.6, -6, 68.4], [6.8, 6, 74], 0.3, 1100, { mat: 'fur', tint: fur }, onHead, round(0, 0, 4.4));
  s.sides((_i, k) => s.soft((x, y, z) => flatCone(x, y * k, z, [-0.7, 3.95, 70.2], [0.5, 3.35, 64.2], 1.75, 1.15, [0, 1, 0.1], 0.46) + hair(x, y, z) * 0.9, [-3.6, k > 0 ? 1.6 : -6, 62], [3.4, k > 0 ? 6 : -1.6, 72], 0.3, 420, { mat: 'fur', tint: fur.map((v) => v * 0.9) as unknown as RGB }, onHead, (x, _y, z) => [x, z]));
  s.soft((x, y, z) => flatCone(x, y, z, [-3.9, 0, 69.6], [-4.3, 0, 63.2], 2.9, 2.5, [1, 0, 0.1], 0.3) + hair(x, y, z) * 0.9, [-6.6, -4, 60], [-2, 4, 73], 0.34, 360, { mat: 'fur', tint: fur.map((v) => v * 0.9) as unknown as RGB }, neck, (_x, y, z) => [y, z]);
}

/** Head number 0, 1 or 2. */
export function head(s: Sculptor, look: Look, n: 0 | 1 | 2): void {
  const { coat } = WEAR[look];
  if (look === 'def') {
    const cover: RGB = [0.3, 0.42, 0.58], black: RGB = [0.2, 0.22, 0.25], frame: RGB = [0.5, 0.52, 0.56];
    if (n === 2) { mask(s, black, (x, y, z) => Math.max(66.35 + 0.16 * Math.abs(y) - z, -0.6 - x), 68.6); face(s, 65.6, 70.2); shades(s, [1.1, 1.5, 2]); cap(s, [coat[0] * 1.25, coat[1] * 1.15, coat[2] * 1.05]); headset(s, [1.05, 1.12, 1.2], true); return; }
    helmet(s, cover); headset(s, [1.05, 1.12, 1.2], false);
    if (n === 0) { mask(s, black, null, 71.6); goggles(s, [3.4, 1.5, 0.35], frame, null, (x, y, z) => Math.min(shell(x, y, z), skull(x, y, z) - 1.15), (x) => 69.2 + 1.7 * S((1.6 - x) / 3)); } else { const o = slot(2.5, 0.92, 68.12); mask(s, black, o, 71.6); face(s, 66.6, 69.7); goggles(s, [0.9, 1.3, 1.7], frame, [0.35, 4.55, -19], shell, () => 71.5); }
    return;
  }
  if (n === 0) { const o = slot(2.5, 0.92, 68.12); mask(s, [0.34, 0.24, 0.17], o, 74); face(s, 66.6, 69.7); }
  else if (n === 1) { shawl(s, [0.36, 0.27, 0.17]); mask(s, [0.3, 0.22, 0.16], slot(2.9, 1.4, 68.1), 70); face(s, 66.4, 69.9); goggles(s, [3.6, 1.9, 0.5], [0.62, 0.52, 0.4], null, (x, y, z) => skull(x, y, z) - 1.35, () => 68.9); }
  else { mask(s, [1.02, 0.66, 0.26], (x, y, z) => Math.max(66.3 + 0.14 * Math.abs(y) - z, -0.9 - x), 69.4); face(s, 65.6, 70.6); shades(s, [1.5, 1, 0.5]); tymaq(s, [coat[0] * 1.1, coat[1] * 1.1, coat[2] * 1.1]); }
}
