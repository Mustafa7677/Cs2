/**
 * Bodies in their clothes. Same space as Animation/figure.ts: X ahead, Y left, Z up, standing upright with the arms hanging
 * off the body. The attackers wear a waistcoat with a hood over a shirt and a chest rig, the defenders a shirt, a plate
 * carrier and pads.
 */
import { UPPER_ARM } from '../../Animation/arms.ts';
import { BONE, REST } from '../../Animation/figure.ts';
import type { N3 } from '../../Animation/xf.ts';
import { v3 } from '../../Physics/vec.ts';
import type { RGB } from '../meshKit.ts';
import { cone, ellipsoid, flatCone, roundBox, smax, smin, type Field } from '../sdf.ts';
import { WEAR, type Look } from '../wear.ts';
import { ahead, along, armOf, aside, at, bump, front, hem, horns, KNEE, laid, legOf, neck, plaque, rigid, round, roundArm, S, strokes, trunk, vest, type Sculptor } from './sculptor.ts';

const shaded = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

// ---------------------------------------------------------------- what is under the clothes
const chest: Field = (x, y, z) => { let d = flatCone(x, y, z, [0, 0, 42.4], [0.1, 0, 48.2], 5.5, 5.9, [1, 0, 0], 0.8); d = smin(d, flatCone(x, y, z, [0.2, 0, 50.2], [-0.3, 0, 55.2], 6.3, 6.6, [1, 0, 0], 0.74), 2.4); d = smin(d, cone(x, Math.abs(y), z, [-0.7, 1.2, 60.4], [-0.6, 6.3, 57.7], 1.8, 2.3), 1.6); return smin(d, cone(x, y, z, [-0.7, 0, 57.4], [-0.1, 0, 62.6], 2.9, 2.3), 1.6); };
const hips: Field = (x, y, z) => ellipsoid(x, y, z, [-0.4, 0, 39.4], [5.2, 6.5, 5.4]);
const body: Field = (x, y, z) => smin(chest(x, y, z), hips(x, y, z), 2.6);
const bareLeg = (k: 1 | -1): Field => (x, y, z) => {
  const Y = y * k; let d = cone(x, Y, z, [0, 3.7, 37.2], [0.35, 3.95, KNEE + 0.4], 4.1, 2.7); d = smin(d, ellipsoid(x, Y, z, [-1.7, 3.8, 36.4], [4, 3.8, 4.6]), 1.4);
  d = smin(d, cone(x, Y, z, [0.35, 3.95, KNEE + 0.4], [-0.35, 3.95, 5.4], 2.45, 1.75), 1.1); d = smin(d, ellipsoid(x, Y, z, [-1.1, 3.95, 13.9], [2.2, 2.2, 5.2]), 1); return smin(d, hips(x, y, z), 1.6);
};

/** Trousers with pockets, boots with laces. */
function legs(s: Sculptor, look: Look): void {
  const A = look === 'att', { legs: cloth, boot } = WEAR[look], top = A ? 11.2 : 12.2, loose = (x: number, z: number): number => 0.46 + 0.6 * bump(z, top + 1.7, 2.4) + 0.2 * S(-x / 3) * bump(z, 30, 6) + 0.16 * bump(z, KNEE + 3.6, 2);
  s.sides((i, k) => {
    const bare = bareLeg(k), y0 = i ? -1 : -10.4, w = legOf(i), around = round(0.1, 3.9 * k, 3.6, 1, i * 11), q = k * 7.3;
    const folded: Field = (x, y, z) => { const e = 0.1 + 0.34 * bump(z, KNEE - 1.6, 3.2) + 0.34 * bump(z, top + 1.6, 2.6) + 0.22 * bump(z, 36, 3.2); return bare(x, y, z) - loose(x, z) - e * (s.pleat(x * 0.34 + q, y * 0.34, z * 0.62 + Math.abs(y) * 0.1) * 0.75 + s.pleat(x * 0.7, y * 0.7 + q, z * 1.15) * 0.3); };
    s.soft((x, y, z) => smax(folded(x, y, z), Math.max(top - 1 - z, -y * k - 0.05, z - 43), 0.2), [-7.4, y0, top - 1.4], [7.4, y0 + 11.4, 44], 0.36, 1750, { mat: 'camo', tint: cloth }, w, around);
    // pocket on the thigh, with a flap
    const dark = shaded(cloth, 0.93), box = (z0: number, a: number, h: number): Field => (x, y, z) => Math.max(plaque(x + 0.5, z - z0, a, h, 0.45), 4.6 - y * k);
    s.soft(laid(folded, 0.45, box(27, 2.45, 3.1)), [-4, i ? 4 : -10.4, 23], [3, i ? 10.4 : -4, 31], 0.3, 220, { mat: 'camo', tint: dark }, w, aside());
    s.soft(laid(folded, 0.68, box(29.3, 2.65, 1.05)), [-4, i ? 4 : -10.4, 27.6], [3, i ? 10.4 : -4, 31], 0.26, 150, { mat: 'camo', tint: dark, wear: 0.3 }, w, aside());
    // ---- boot
    const shoe: Field = (x, y, z) => { const Y = y * k; let d = cone(x, Y, z, [-0.5, 3.95, top], [-0.4, 3.95, 4.3], 2.3, 2.1); d = smin(d, flatCone(x, Y, z, [-1.9, 3.95, 2.3], [4.2, 4.1, 1.75], 2.1, 1.85, [0, 0, 1], 0.92), 1.7); return smin(d, ellipsoid(x, Y, z, [5.1, 4.1, 1.55], [2.35, 1.9, 1.6]), 0.8); };
    const lace = (x: number, z: number): number => z - 0.85 * Math.max(0, x - 1.6), sole: RGB = A ? [1.5, 1.15, 0.8] : [0.62, 0.64, 0.68];
    s.soft((x, y, z) => smax(shoe(x, y, z) + s.pleat(x * 0.6, y * 0.6, z * 0.9) * 0.1 * bump(z, 6, 2.4), Math.max(0.7 - z, z - top), 0.14), [-5.2, y0, 0.3], [8.4, y0 + 11.4, top + 0.6], 0.34, 720, { mat: 'leather', tint: boot, wear: 0.34 }, w, round(0, 3.9 * k, 3));
    s.soft(laid(shoe, 0.14, (x, _y, z) => Math.max(z - 2.5 - Math.max(0, x - 3) * 0.2, 0.8 - z, 3.9 - x)), [3.4, y0, 0.5], [8.6, y0 + 11.4, 4], 0.28, 130, { mat: 'leather', tint: shaded(boot, 0.62), wear: 0.5 }, w, round(0, 3.9 * k, 3));
    s.soft(laid(shoe, 0.16, (x, y, z) => { const t = lace(x, z), u = (((t - 3.1) % 1.35) + 1.35) % 1.35; return Math.max(Math.min(u, 1.35 - u) - 0.2, 2.8 - t, t - top + 0.8, Math.abs(y * k - 4) - 1.1, 0.4 - x); }, 0.06), [0.2, y0, 2.4], [5.4, y0 + 11.4, top], 0.2, 300, { mat: 'nylon', tint: A ? [0.62, 0.46, 0.3] : [0.2, 0.21, 0.22] }, w, ahead());
    s.soft(laid(shoe, 0.2, (_x, _y, z) => Math.abs(z - top + 0.5) - 0.55), [-4, y0, top - 1.6], [3.4, y0 + 11.4, top + 0.5], 0.3, 110, { mat: 'nylon', tint: shaded(boot, A ? 1 : 0.6) }, w, round(-0.5, 3.95 * k, 2.6));
    s.soft(laid(shoe, 0.13, (x, _y, z) => Math.max(x + 1.75 - 0.9 * bump(z, 2, 2), z - 6.4, 0.9 - z)), [-5, y0, 0.6], [0, y0 + 11.4, 7], 0.26, 200, { mat: 'leather', tint: shaded(boot, 0.55), wear: 0.5 }, w, round(0, 3.9 * k, 3));
    s.soft(laid(shoe, 0.2, (x, y, z) => Math.max(Math.abs(y * k - 3.95) - 0.5, x + 1, 6 - z, z - top + 0.3)), [-4.4, y0, 5.6], [-0.6, y0 + 11.4, top], 0.24, 130, { mat: 'nylon', tint: shaded(boot, 0.8) }, w, ahead());
    s.soft(laid(shoe, 0.22, (x, y, z) => Math.max(Math.hypot(x + 0.5, (z - 7.4) * 1.05) - 1.35, 1 - Math.abs(y * k - 3.95))), [-2.6, y0, 5.4], [1.6, y0 + 11.4, 9.4], 0.26, 190, { mat: 'leather', tint: shaded(boot, 0.75), wear: 0.3 }, w, aside());
    const foot: Field = (x, y, z) => { const p = Math.max(-2.5, Math.min(5, x)); return Math.max(Math.hypot((x - p) * 0.92, y * k - 4.05) - (1.98 + 0.22 * Math.sin((p + 2) * 0.5)) + 0.08 * Math.max(0, Math.sin(x * 4.6)), Math.abs(z - 0.55) - 0.55, Math.hypot(x - 0.1, (z + 0.55) * 1.5) < 1.1 ? 0.2 : -9); };
    s.soft(foot, [-5.4, y0, -0.3], [8.2, y0 + 11.4, 1.4], 0.26, 300, { mat: 'polymer', tint: sole, wear: 0.3 }, rigid(i ? BONE.footL : BONE.footR), (x, _y, z) => [x, z]);
    if (A) s.soft(laid(folded, 0.14, (x, y, z) => Math.max(plaque(y * k - 3.95, z - KNEE - 0.4, 1.9, 2.5, 0.5), 0.6 - x)), [0, y0, KNEE - 3], [6.4, y0 + 11.4, KNEE + 4], 0.28, 190, { mat: 'cloth', tint: shaded(cloth, 0.62), wear: 0.3 }, w, ahead());
    else { // pads on the knees, each with two straps
      const pad: Field = (x, y, z) => { const a = y * k - 3.95, b = z - KNEE - 0.1, r = Math.hypot(a * 1.02, b * (b > 0 ? 0.78 : 0.86)); return smax(smax(bare(x, y, z) - 1.5 + 0.03 * r * r, -(bare(x, y, z) - 0.5), 0.1), Math.max(r - 2.75, 0.8 - x), 0.35); };
      s.soft((x, y, z) => { const a = y * k - 3.95, b = z - KNEE - 0.1; return pad(x, y, z) + 0.12 * Math.exp(-(((Math.hypot(a, b * 0.8) - 1.75) / 0.22) ** 2)) + 0.1 * Math.exp(-((b / 0.16) ** 2)) * S((Math.abs(a) - 0.2) / 0.4) * S((1.7 - Math.abs(a)) / 0.3); }, [-0.5, y0, KNEE - 4.2], [6.8, y0 + 11.4, KNEE + 4.4], 0.24, 520, { mat: 'polymer', tint: [1.05, 1.2, 1.35], wear: 0.5 }, w, ahead());
      for (const z0 of [KNEE + 1.7, KNEE - 1.6]) s.soft(laid(folded, 0.14, (x, _y, z) => Math.max(Math.abs(z - z0) - 0.5, x - 2.6)), [-5.6, y0, z0 - 1.2], [3.6, y0 + 11.4, z0 + 1.2], 0.28, 170, { mat: 'nylon', tint: [0.24, 0.27, 0.3] }, w, round(0, 3.9 * k, 3.4));
    }
  });
}

/** Shoulder to elbow. */
function sleeves(s: Sculptor, look: Look): void {
  const A = look === 'att', { sleeve } = WEAR[look], full = A ? 0.42 : 0.26;
  s.sides((i, k) => {
    const a = REST.shoulder, on = (d: number): N3 => [a[0], -a[1] + d * Math.SQRT1_2, a[2] - d * Math.SQRT1_2], mid = on(5.4), e = on(UPPER_ARM + 1), w = armOf(i), min: N3 = [-4.6, i ? 3 : -20, 44], max: N3 = [3.8, i ? 20 : -3, 62.4];
    const bare: Field = (x, y, z) => smin(smin(cone(x, y * k, z, [a[0], -a[1], a[2]], mid, 2.4, 2.1), cone(x, y * k, z, mid, e, 2.1, 1.55), 0.8), ellipsoid(x, y * k, z, [-0.6, 7.7, 56.7], [2.8, 2.3, 3.1]), 1);
    const folded: Field = (x, y, z) => { const [u, t] = along(y, z); return bare(x, y, z) - full - 0.16 * bump(u, 8.4, 2.6) - (0.12 + 0.46 * bump(u, 9.6, 2.6) + 0.18 * bump(u, 1.5, 2.2)) * (s.pleat(x * 0.5 + k * 3.1, t * 0.5, u * 0.95) * 0.75 + s.pleat(x * 1, t * 1 + k, u * 1.7) * 0.3); };
    s.soft(folded, min, max, 0.3, 1250, { mat: A ? 'cloth' : 'camo', tint: sleeve }, w, roundArm(1, i * 9));
    // a patch on the shoulder: the sun on a blue field, or a band of cloth
    const spot = (w0: number, h0: number, u0: number): Field => (x, y, z) => { const [u, t] = along(y, z); return Math.max(plaque(x + 0.6, u - u0, w0, h0, 0.15), 1 - t); }, lo: N3 = [-3.4, i ? 8 : -15, 51], hi: N3 = [2.2, i ? 15 : -8, 60];
    if (!A) { if (s.close) { s.soft(laid(folded, 0.1, spot(1.5, 1.05, 4.6), 0.05), lo, hi, 0.15, 260, { mat: 'nylon', tint: [0.1, 0.78, 1.25] }, w, roundArm()); s.soft(laid(folded, 0.16, (x, y, z) => { const [u, t] = along(y, z); return Math.max(Math.hypot(x + 0.6, u - 4.5) - 0.55, 1 - t); }, 0.04), lo, hi, 0.12, 110, { mat: 'nylon', tint: [2.3, 1.6, 0.18] }, w, roundArm()); } }
    else if (i) s.soft(laid(folded, 0.14, (_x, y, z) => Math.abs(along(y, z)[0] - 5.2) - 0.8), min, max, 0.24, 210, { mat: 'cloth', tint: [1.15, 0.2, 0.12] }, w, roundArm());
  });
}

/** Strokes of the letters on the backs; height 1, left edge at 0. */
const LETTERS: Record<string, readonly (readonly [number, number, number, number])[]> = {
  'Қ': [[0, 0, 0, 1], [0, 0.45, 0.55, 1], [0.12, 0.55, 0.6, 0], [0.6, 0, 0.6, -0.2]], 'А': [[0, 0, 0.32, 1], [0.32, 1, 0.64, 0], [0.13, 0.33, 0.51, 0.33]], 'М': [[0, 0, 0, 1], [0, 1, 0.36, 0.35], [0.36, 0.35, 0.72, 1], [0.72, 1, 0.72, 0]], 'Л': [[0, 0, 0.3, 1], [0.3, 1, 0.64, 1], [0.64, 1, 0.64, 0]],
};
/** The strokes of a word for somebody who reads it from behind, centred at this height. */
function word(text: string, z: number, h: number): [number, number][][] {
  const wide = [...text].map((c) => Math.max(...LETTERS[c]!.flatMap((l) => [l[0], l[2]])) * h), gap = h * 0.3; let y = (wide.reduce((a, b) => a + b, 0) + gap * (text.length - 1)) / 2;
  return [...text].flatMap((c, i) => { const from = y; y -= wide[i]! + gap; return LETTERS[c]!.map(([a, b, d, e]): [number, number][] => [[from - a * h, z + (b - 0.5) * h], [from - d * h, z + (e - 0.5) * h]]); });
}

function defender(s: Sculptor): void {
  const { coat } = WEAR.def, slate: RGB = [0.36, 0.43, 0.52], deep: RGB = [0.25, 0.3, 0.37], black: RGB = [0.16, 0.18, 0.2], e = s.edge(0.16);
  const shirt: Field = (x, y, z) => body(x, y, z) - 0.3, folded: Field = (x, y, z) => shirt(x, y, z) - 0.24 * (0.4 + bump(z, 44.5, 3)) * (s.pleat(x * 0.4, y * 0.4, z * 0.75) * 0.8 + s.pleat(x * 0.9 + 3, y * 0.9, z * 1.4) * 0.3);
  s.soft((x, y, z) => smax(folded(x, y, z), Math.max(39.5 - z, z - 61.2), 0.3), [-7.6, -10.4, 39], [7.6, 10.4, 62], 0.4, 1000, { mat: 'cloth', tint: coat }, trunk, round(0, 0, 6));
  // ---- carrier: two curved plates, a wide belt around the sides, straps over the shoulders
  const mid = (way: 1 | -1, y: number, z: number): number => (way > 0 ? 5.75 : 5.95) - 0.052 * y * y - 0.013 * (z - 51) ** 2, half = (way: 1 | -1, z: number): number => (z < 52.6 ? 5.2 : 5.2 - (z - 52.6) * (way > 0 ? 0.44 : 0.32));
  const plate = (way: 1 | -1, top: number): Field => (x, y, z) => smax(Math.abs(x * way - mid(way, y, z)) - 0.68, Math.max(Math.abs(y) - half(way, z), 45 - z, z - top), 0.45);
  for (const [way, top] of [[1, 57], [-1, 58.2]] as const) s.soft(plate(way, top), way > 0 ? [2, -6, 44.4] : [-7.4, -6, 44.4], way > 0 ? [7.4, 6, 57.8] : [-2, 6, 59], 0.3, 640, { mat: 'molle', tint: slate, wear: 0.15 }, vest, ahead());
  // binding around the front plate
  if (!s.far) s.soft((x, y, z) => Math.hypot(x - mid(1, y, z) - 0.45, Math.max(Math.abs(y) - half(1, z), 45 - z, z - 57)) - 0.24, [2, -6, 44.4], [7.4, 6, 57.8], 0.22, 520, { mat: 'nylon', tint: deep }, vest, ahead());
  s.soft(laid(shirt, 0.72, (_x, y, z) => Math.max(Math.abs(z - 48) - 2.1, 3.6 - Math.abs(y)), 0.2), [-7, -9.4, 45.2], [7, 9.4, 50.8], 0.32, 560, { mat: 'molle', tint: deep }, vest, round(0, 0, 6.6));
  s.sides((_i, k) => {
    const strap: Field = (x, y, z) => Math.max(Math.abs(y * k - 4 - (z - 57) * 0.05) - 1.15, 55 - z); s.soft(laid(shirt, 0.72, strap, 0.25), [-7.4, k > 0 ? 2 : -6.4, 54.4], [7.4, k > 0 ? 6.4 : -2, 62.8], 0.3, 360, { mat: 'nylon', tint: slate }, trunk, (x, _y, z) => [x, z]);
    s.soft(laid(shirt, 1, (x, y, z) => Math.max(strap(x, y, z) + 0.25, 58.4 - z, Math.abs(x + 0.6) - 2.3), 0.3), [-4, k > 0 ? 2 : -6.4, 57.6], [3, k > 0 ? 6.4 : -2, 63.2], 0.3, 170, { mat: 'nylon', tint: deep }, trunk, (x, _y, z) => [x, z]);
  });
  // ---- three magazines on the front
  const face = (y: number, z: number): number => mid(1, y, z) + 0.68;
  for (const y of [-3.15, 0, 3.15]) s.hard(at(vest, 0, 0, 48), (k) => k.at(face(y, 48) - 0.05, y, 45.6, () => k.rot('z', (Math.atan(0.104 * y) * 180) / Math.PI, () => {
    k.with({ mat: 'nylon', tint: slate }, () => k.box(-0.3, -1.42, 0, 1.25, 1.42, 4, e * 1.6)); k.with({ mat: 'molle', tint: deep }, () => k.box(1.2, -1.2, 0.5, 1.34, 1.2, 3.3, 0));
    k.with({ mat: 'polymer', tint: [0.75, 0.8, 0.88] }, () => k.at(0.05, 0, 2.6, () => k.rot('y', 4, () => { k.box(0, -1.16, 0, 0.95, 1.16, 3.1, e); if (s.close) { k.box(-0.06, -1.24, 2.75, 1.02, 1.24, 3.25, 0.1); for (const b of [-0.5, 0, 0.5]) k.box(0.93, b - 0.09, 0.6, 1, b + 0.09, 2.7, 0); } })));
    k.with({ mat: 'nylon', tint: black }, () => { k.box(0.9, -0.3, 3.6, 1.4, 0.3, 3.85, 0); k.box(1.26, -0.3, 1.9, 1.42, 0.3, 3.8, 0); });
  })), false);
  // flat pocket on the breast with the horns on it, a torch on the strap
  s.hard(at(vest, 0, 0, 54), (k) => k.at(face(0, 53.8) - 0.1, 0, 53.8, () => { k.with({ mat: 'nylon', tint: deep }, () => k.box(-0.3, -2.7, -1.45, 0.6, 2.7, 1.45, e * 1.5)); k.with({ mat: 'nylon', tint: black }, () => k.box(0.5, -2.45, -0.95, 0.68, 2.45, 1, 0)); k.with({ mat: 'nylon', tint: [1.9, 1.55, 0.7] }, () => { for (const y of [-1.25, 1.25]) strokes(k, horns(1.5, s.close ? 9 : 5).map((l) => l.map(([a, b]): [number, number] => [a + y, b])), 0.17, () => 0.68, 1); }); }));
  s.hard(at(trunk, 4.6, 4.2, 57), (k) => k.at(front(shirt, 4.1, 57.2) + 1.15, 4.15, 55.2, () => { k.with({ mat: 'polymer', tint: [0.6, 0.62, 0.66] }, () => { k.cyl(0.46, -0.3, 2.3, s.close ? 12 : 7, e * 0.6); k.at(0, 0, 2.3, () => k.cyl(0.58, 0, 0.7, s.close ? 12 : 7, e * 0.6)); }); k.with({ mat: 'darkglass', tint: [2, 2, 2] }, () => k.at(0, 0, 3, () => k.cyl(0.44, 0, 0.04, 10))); }));
  // radio on the left of the back, its aerial behind the shoulder
  s.hard(at(vest, 0, 6, 51), (k) => { k.with({ mat: 'nylon', tint: deep }, () => k.at(-3.6, 7.2, 48.6, () => k.rot('z', 18, () => k.box(-1.5, -0.9, 0, 1.5, 0.95, 4.4, e * 1.5)))); k.with({ mat: 'polymer', tint: [0.7, 0.74, 0.8] }, () => k.at(-3.6, 7.2, 53, () => { k.cbox(0, 0, 0.5, 2.3, 1.2, 1.1, e); k.at(-0.7, 0, 1, () => { k.cyl(0.24, 0, 0.9, 8); k.sweep([v3(0, 0, 0.8), v3(-0.25, 0.1, 4.5), v3(-0.8, 0.3, 8.6)], 0.11, 5); }); k.at(0.5, 0, 1, () => k.cyl(0.3, 0, 0.5, 8)); })); });
  // ---- flat pack with the name of the town on it
  s.soft((x, y, z) => roundBox(x, y, z, [-7.35, 0, 52.1], [1.2, 3.7, 4.5], 0.85) + 0.1 * s.pleat(x * 0.5, y * 0.5, z * 0.5) * S((Math.abs(z - 52) - 2) / 2), [-9.4, -4.6, 46.8], [-5, 4.6, 57.4], 0.34, 420, { mat: 'molle', tint: deep, wear: 0.15 }, vest, ahead());
  s.hard(vest, (k) => { k.with({ mat: 'nylon', tint: [0.13, 0.16, 0.2] }, () => k.box(-8.72, -3.3, 53.1, -8.2, 3.3, 55.4, 0)); k.with({ mat: 'nylon', tint: [2.3, 2.35, 2.4] }, () => strokes(k, word('ҚАМАЛ', 54.28, 1.35), 0.27, () => -8.72, -1, 0.03)); k.with({ mat: 'nylon', tint: black }, () => { for (const y of [-2.5, 2.5]) { k.box(-8.66, y - 0.3, 47.9, -8.2, y + 0.3, 53, 0); k.box(-8.86, y - 0.42, 50.2, -8.5, y + 0.42, 51, 0.05); } }); }, false);
  // ---- belt with pouches around, a pistol on the right thigh
  s.soft(laid(body, 0.95, (_x, _y, q) => Math.abs(q - 42.7) - 1, 0.15), [-7.6, -9, 41], [7.6, 9, 44.4], 0.3, 420, { mat: 'molle', tint: [0.2, 0.24, 0.29] }, trunk, round(0, 0, 6.8));
  s.hard(at(trunk, 0, 0, 42.7), (k) => { k.with({ mat: 'polymer', tint: [0.7, 0.72, 0.76] }, () => k.cbox(front(body, 0, 42.7) + 1.05, 0, 42.7, 0.4, 2.5, 1.7, e)); });
  const pouch = (deg: number, z: number, w: number, d: number, h: number): void => s.hard(at(trunk, 0, 0, 42.4), (k) => { const c = Math.cos((deg * Math.PI) / 180), n = Math.sin((deg * Math.PI) / 180), r = front((x, _y, q) => body(x * c, x * n, q), 0, z) + 0.75; k.at(r * c, r * n, z, () => k.rot('z', deg, () => { k.with({ mat: 'nylon', tint: slate }, () => k.cbox(d / 2, 0, 0, d, w, h, e * 2)); k.with({ mat: 'nylon', tint: deep }, () => k.cbox(d / 2 + 0.06, 0, h / 2 - 0.45, d + 0.2, w + 0.16, 1.2, e)); k.with({ mat: 'polymer', tint: [0.5, 0.52, 0.55] }, () => k.cbox(d + 0.2, 0, h / 2 - 0.8, 0.16, 0.7, 0.5, 0)); })); });
  pouch(50, 42, 2.9, 1.5, 3.2); pouch(98, 41.8, 2.9, 1.6, 3.7); pouch(150, 42.2, 3.3, 1.8, 3.5); pouch(208, 42.2, 3.3, 1.8, 3.5);
  const leg = bareLeg(-1), out = front((q, _y, z) => leg(0.2, -q, z), 0, 33); // distance of the outside of the thigh
  s.hard(at(trunk, 0, -7, 42), (k) => k.with({ mat: 'nylon', tint: deep }, () => k.cbox(0, -out - 0.5, 40.4, 2.2, 0.3, 5, 0)));
  s.hard(rigid(BONE.thighR), (k) => k.at(0.2, -out - 1.15, 34.2, () => { k.with({ mat: 'polymer', tint: [0.62, 0.68, 0.76] }, () => { k.extrude([[-1.5, 2.3], [-1.35, -3.6], [-0.7, -4.3], [1.1, -4.1], [1.5, -3.2], [1.7, 2.1], [0.9, 2.7]], -1, 0.72, { bevel: e * 1.6 }); k.cbox(0, 1, -1.2, 3.6, 0.35, 5, e); });
    k.with({ mat: 'polymer', tint: [0.9, 0.92, 0.95] }, () => { k.at(-0.55, -0.15, 2.1, () => k.rot('y', -24, () => k.cbox(0, 0, 1.55, 1.45, 1.05, 3.4, e * 1.6))); }); k.with({ mat: 'guncoat', tint: [0.7, 0.72, 0.76] }, () => k.cbox(0.15, -0.15, 2.85, 3.1, 0.95, 1, e)); }), false);
  s.soft(laid((x, y, z) => leg(x, y, z) - 0.72, 0.24, (_x, _y, z) => Math.abs(z - 32.2) - 0.55), [-6, -10.4, 31], [6, 0.4, 33.4], 0.3, 260, { mat: 'nylon', tint: [0.2, 0.23, 0.27] }, legOf(0), round(0.1, -3.9, 4.4));
  // cloth around the neck
  s.soft((x, y, z) => smax(Math.hypot((x + 0.5 - (z - 60) * 0.06) * 0.94, y) - 3.05 - 0.34 * s.pleat(x * 0.5, y * 0.5, z * 1.1), Math.max(58.2 - z, z - 64.2), 0.5), [-5, -4.6, 57.6], [4.6, 4.6, 65], 0.3, 420, { mat: 'knit', tint: [0.3, 0.35, 0.42] }, neck, round(-0.4, 0, 3.3));
}

function attacker(s: Sculptor): void {
  const { coat, sleeve } = WEAR.att, tan: RGB = [0.78, 0.58, 0.32], brown: RGB = [0.44, 0.31, 0.17], gold: RGB = [1.5, 0.98, 0.3], e = s.edge(0.16);
  // the shirt is seen at the sides and at the neck, the waistcoat over it reaches to the shoulders
  const shirt: Field = (x, y, z) => body(x, y, z) - 0.34, coatOf: Field = (x, y, z) => smin(body(x, y, z), cone(x, Math.abs(y), z, [-0.6, 3.6, 59.4], [-0.6, 7.7, 57.8], 2.2, 2.55), 1) - 0.58 - 0.5 * S((43 - z) / 6);
  const coatFolded: Field = (x, y, z) => coatOf(x, y, z) - (0.1 + 0.26 * bump(z, 42.5, 3.4) + 0.1 * bump(z, 56, 3)) * (s.pleat(x * 0.32 + 4, y * 0.32, z * 0.6 + Math.abs(y) * 0.12) * 0.75 + s.pleat(x * 0.7, y * 0.7 + 2, z * 1.1) * 0.3);
  const open = (y: number, z: number): number => Math.abs(y) - 0.25 - Math.max(0, z - 54) * 0.5;
  const coatCut: Field = (_x, y, z) => Math.max(38.9 - z, z - 61.2, Math.abs(y) - 8.15 + 0.5 * S((55 - z) / 3));
  s.soft((x, y, z) => smax(smax(coatFolded(x, y, z), coatCut(x, y, z), 0.25), -Math.max(open(y, z), 54 - z, 1 - x), 0.25), [-8, -10.6, 38.2], [8, 10.6, 62.2], 0.36, 1900, { mat: 'cloth', tint: coat }, hem, round(0, 0, 6.4));
  s.soft((x, y, z) => smax(shirt(x, y, z), Math.max(52 - z, z - 61, -x - 0.5, Math.abs(y) - 5), 0.2), [-1, -5.4, 51.6], [6.8, 5.4, 61.6], 0.36, 220, { mat: 'cloth', tint: sleeve }, trunk, ahead());
  // ribbed edge below, braid along the opening and the armholes, a zip
  s.soft((x, y, z) => smax(Math.abs(coatOf(x, y, z) + 0.12 * s.pleat(x * 0.3, y * 0.3, 2)) - 0.34, Math.abs(z - 39.3) - 1, 0.3), [-8.6, -10.2, 37.8], [8.6, 10.2, 41], 0.3, 620, { mat: 'knit', tint: shaded(coat, 0.6) }, hem, round(0, 0, 6.9));
  s.hard(hem, (k) => k.with({ mat: 'nylon', tint: gold }, () => {
    strokes(k, horns(5.2, s.close ? 12 : 6).map((l) => l.map(([a, b]): [number, number] => [a, b + 50.8])), 0.5, (y, z) => front(coatFolded, y, z, -1), -1);
    for (const q of [1, -1]) strokes(k, [Array.from({ length: s.close ? 23 : 9 }, (_, i, n = s.close ? 22 : 8): [number, number] => { const z = 40.2 + (i / n) * 19; return [q * (0.75 + Math.max(0, z - 54) * 0.5), z]; })], 0.46, (y, z) => front(coatFolded, y, z), 1, 0.05);
  }));
  // ---- hood that hangs on the back
  const hood: Field = (x, y, z) => { const ring = Math.hypot(Math.hypot((x + 0.9) * 0.95, y * 0.9) - 4, (z - 60.1 - x * 0.16) * 0.75) - 0.85, bag = ellipsoid(x, y, z, [-4.5, 0, 57.8], [1.8, 4, 3]); return smin(smax(ring, x - 2.4, 0.5), bag, 1.1) - 0.26 * s.pleat(x * 0.55, y * 0.45, z * 0.8); };
  s.soft(hood, [-7.4, -6.4, 53.6], [4, 6.4, 63.4], 0.34, 760, { mat: 'cloth', tint: shaded(coat, 0.78) }, trunk, round(-1, 0, 4.4));
  // ---- chest rig of canvas: a belly band, four pockets, two straps
  s.soft(laid(coatFolded, 0.3, (x, y, z) => Math.max(Math.abs(z - 47.6) - 2.6, Math.abs(y) - 6.7, -x - 1), 0.2), [-2, -8.8, 44.4], [8, 8.8, 51], 0.32, 420, { mat: 'nylon', tint: brown }, vest, round(0, 0, 6.6));
  s.soft(laid(coatFolded, 0.2, (x, _y, z) => Math.max(Math.abs(z - 47) - 0.65, x + 0.6), 0.1), [-8.4, -9.4, 45.8], [0.4, 9.4, 48.4], 0.27, 330, { mat: 'nylon', tint: brown }, vest, round(0, 0, 6.6));
  s.sides((_i, k) => s.soft(laid(coatFolded, 0.24, (x, y, z) => Math.max(Math.abs(y * k - 4.3 + Math.max(0, -x - 1) * 0.3) - 0.75, 48 - z), 0.1), [-8.4, k > 0 ? 0 : -7, 47.4], [8, k > 0 ? 7 : 0, 63], 0.27, 560, { mat: 'nylon', tint: brown }, trunk, (x, _y, z) => [x, z]));
  const face = (y: number): number => front(coatOf, y, 47.6) + 0.42, turn = (y: number): number => (Math.atan((face(y - 0.4) - face(y + 0.4)) / 0.8) * 180) / Math.PI;
  for (const [y, free] of [[-4.35, 0], [-1.45, 1], [1.45, 1], [4.35, 0]] as const) s.hard(at(vest, 0, 0, 48), (k) => k.at(face(y) - 0.05, y, 44.4, () => k.rot('z', turn(y), () => {
    k.with({ mat: 'nylon', tint: tan }, () => k.box(-0.4, -1.33, 0, 1.45, 1.33, free ? 5 : 5.9, e * 2.2));
    if (free) k.with({ mat: 'polymer', tint: [2.5, 0.95, 0.35] }, () => k.at(0.3, 0, 4.2, () => k.rot('y', -7, () => { k.box(0, -1.02, 0, 0.98, 1.02, 2.9, e); if (s.close) { k.box(-0.07, -1.1, 2.55, 1.06, 1.1, 3, 0.1); for (const b of [-0.45, 0.45]) k.box(0.95, b - 0.1, 0.4, 1.03, b + 0.1, 2.5, 0); } })));
    k.with({ mat: 'nylon', tint: brown }, () => { if (!free) k.box(-0.3, -1.42, 4, 1.62, 1.42, 6.05, e * 1.4); else k.box(1.39, -0.32, 2.6, 1.57, 0.32, 5.6, 0); k.box(1.41, -1.3, 1.1, 1.53, 1.3, 1.7, 0); });
    k.with({ mat: 'leather', tint: [0.4, 0.27, 0.17] }, () => k.at(1.65, 0, free ? 3.2 : 4.3, () => k.cbox(0, 0, 0, 0.24, 0.9, 0.34, e * 0.6)));
  })), false);
  // two hand grenades on the left strap, a knife on the right one
  s.hard(at(trunk, 4, 4, 55), (k) => { for (const z of [52.8, 55.4]) k.at(front(coatOf, 4.2, z) + 1, 4.2, z, () => { k.with({ mat: 'metalpaint', tint: [0.36, 0.38, 0.2] }, () => k.ball(0, 0, 0, 0.88, 0.88, 1.04, s.close ? 12 : 8, s.close ? 8 : 5)); k.with({ mat: 'bright', tint: [0.5, 0.48, 0.42] }, () => { k.at(0, 0, 0.9, () => k.cyl(0.34, 0, 0.62, 8)); k.box(0.3, -0.2, -0.6, 0.94, 0.2, 1.5, 0.05); }); }); });
  s.hard(at(trunk, 4, -4, 54), (k) => k.at(front(coatOf, -4.3, 53.6) + 0.7, -4.3, 53.6, () => { k.with({ mat: 'leather', tint: [0.3, 0.19, 0.12] }, () => k.extrude([[-0.28, -2.6], [0.3, -2.6], [0.34, 1], [-0.32, 1]], -0.62, 0.62, { bevel: e })); k.with({ mat: 'gunwood', tint: [0.8, 0.75, 0.7] }, () => k.cbox(0.02, 0, 2.2, 0.55, 0.8, 2.5, e * 1.4)); k.with({ mat: 'bright', tint: [1.1, 0.86, 0.45] }, () => k.cbox(0.02, 0, 0.98, 0.66, 1.3, 0.24, 0.05)); }));
  // bag at the belt behind, sash around the waist
  s.hard(at(hem, 0, 0, 41), (k) => k.at(-6, -3.2, 40.6, () => k.rot('z', 205, () => { k.with({ mat: 'nylon', tint: tan }, () => k.cbox(1, 0, 0, 2, 4, 4.2, e * 2.4)); k.with({ mat: 'nylon', tint: brown }, () => k.cbox(1.1, 0, 1.3, 2.2, 4.16, 1.8, e * 1.6)); })));
  // ---- scarf with a loose end on the chest
  const wrap: Field = (x, y, z) => { const q = z - 60.9 + x * 0.1, r = Math.hypot((x - 0.2) * 0.9, y * 0.95), coil = Math.hypot(r - 3.65 - 0.25 * Math.sin(Math.atan2(y, x) * 2 + 1), q * 0.62) - 1.1, drape = ellipsoid(x, y, z, [4, 0.4, 57.8], [1.4, 2.8, 3.1]); return smin(coil, smax(drape, -(x - 2.2), 0.6), 0.9) - 0.34 * s.pleat(x * 0.5 + 1, y * 0.42, z * 0.95 + Math.abs(y) * 0.25); };
  s.soft(wrap, [-5.8, -6, 53.4], [6.8, 6, 64], 0.3, 1000, { mat: 'fabric', tint: [0.56, 0.36, 0.13] }, neck, round(0.2, 0, 3.9, 2.4));
}

/** Everything below the chin and above the wrists. */
export function dress(s: Sculptor, look: Look): void { legs(s, look); sleeves(s, look); if (look === 'att') attacker(s); else defender(s); }
