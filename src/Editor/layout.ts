/**
 * The map editor's own town: a grid of cells seen from above. Every cell is a house, a street (ground under the sky), a covered
 * passage through houses, or stairs to the next level. The editor turns it into a Plan (src/Maps/plan.ts), so a drawn town
 * gets the same walls, windows, doors, roofs and dressing as the towns of the game, and the same checks: nobody walks out of it.
 * Rules of a good bomb map are checked here too: both teams reach both sites, and the defenders get to each site first.
 */
import type { RGB } from '../Models/meshKit.ts';
import { MapBuilder, type Skin } from '../Maps/builder.ts';
import { dress } from '../Maps/dress.ts';
import type { BuildStyle } from '../Maps/kit.ts';
import { Plan, type Dir } from '../Maps/plan.ts';
import { MAPS } from '../Maps/registry.ts';
import { TEAM, type EnvDef, type MapData, type MapMeta } from '../Maps/types.ts';

/** Size of a cell and height of a level, HU. A player is 72 HU tall; a level is a ledge one can just not jump onto. */
export const CELL = 64, LEVEL = 64, LEVELS = 3, MAX_SIDE = 40, MIN_SIDE = 12;
export const KIND = { HOUSE: 0, STREET: 1, HALL: 2, STAIRS: 3 } as const;
export type Kind = (typeof KIND)[keyof typeof KIND];
/** Uphill direction of stairs: east, north, west, south (north is up on the editor's screen). */
export const DIRS: readonly Dir[] = ['+x', '+y', '-x', '-y'];
/** Heights of houses above the highest level. */
export const HOUSE_H = [176, 256, 352] as const;
export const THEMES = ['syganaq', 'tortbaq', 'almaty', 'otyrar'] as const;
export type Theme = (typeof THEMES)[number];

export interface Layout {
  v: 1; name: string; w: number; h: number; theme: Theme;
  /** Per cell, row by row from the top (north) of the screen. */ kind: number[]; level: number[]; /** Stairs: index into DIRS. Houses: index into HOUSE_H. */ dir: number[];
  /** Front middle of each team's spawn, as a cell. */ att: [number, number]; def: [number, number];
  /** Bomb sites, as cell rectangles [i0, j0, i1, j1] inclusive. */ siteA: [number, number, number, number]; siteB: [number, number, number, number];
  /** Cells with a crate for cover. */ crates: [number, number][];
}

export const at = (L: Layout, i: number, j: number): number => j * L.w + i;
export const inside = (L: Layout, i: number, j: number): boolean => i >= 0 && j >= 0 && i < L.w && j < L.h;
export const walkable = (k: number): boolean => k === KIND.STREET || k === KIND.HALL || k === KIND.STAIRS;
/** West, south, east and north edges of a cell in the town. */
export function cellRect(L: Layout, i: number, j: number): [number, number, number, number] {
  const x0 = (i - L.w / 2) * CELL, y0 = (L.h / 2 - j - 1) * CELL; return [x0, y0, x0 + CELL, y0 + CELL];
}
export const cellMid = (L: Layout, i: number, j: number): [number, number] => { const r = cellRect(L, i, j); return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; };
/** Step of a direction on the grid: rows count downwards on the screen, so north is -1. */
export const STEP: Record<Dir, [number, number]> = { '+x': [1, 0], '-x': [-1, 0], '+y': [0, -1], '-y': [0, 1] };

/** A small town to start from: two sites, two lanes, a middle with a raised square and stairs, a covered way. */
export function starter(name = 'Менің қалам'): Layout {
  const w = 24, h = 20, L: Layout = { v: 1, name, w, h, theme: 'syganaq', kind: new Array(w * h).fill(KIND.HOUSE), level: new Array(w * h).fill(0), dir: new Array(w * h).fill(1), att: [12, 16], def: [12, 3], siteA: [17, 4, 20, 7], siteB: [3, 4, 6, 7], crates: [[18, 5], [4, 6], [11, 13]] };
  const paint = (i0: number, j0: number, i1: number, j1: number, kind: Kind = KIND.STREET, lv = 0): void => { for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = at(L, i, j); L.kind[k] = kind; L.level[k] = lv; } };
  paint(9, 1, 15, 3); paint(3, 2, 21, 3); paint(16, 4, 21, 8); paint(2, 4, 7, 8);          // the defenders, the ways to both sites, the sites
  paint(9, 15, 15, 18); paint(15, 15, 18, 16); paint(6, 15, 9, 16);                         // the attackers and their ways out
  paint(17, 9, 18, 14); paint(5, 9, 6, 14);                                               // the lanes to A and B
  paint(11, 10, 13, 14); paint(14, 11, 16, 11); paint(7, 11, 10, 11, KIND.HALL);            // the middle, its way to A, a covered way to B
  paint(11, 4, 13, 8, KIND.STREET, 1); paint(12, 9, 12, 9, KIND.STAIRS, 0);                 // a raised square above the defenders, stairs up from the middle
  L.dir[at(L, 12, 9)] = 1;   // uphill to the north
  for (let i = 9; i <= 15; i++) for (let j = 4; j <= 9; j++) if (i < 11 || i > 13) L.dir[at(L, i, j)] = 2; // tall houses round the square
  return L;
}

// ---------------------------------------------------------------- checks
export interface Problem { kk: string; cells?: [number, number][]; /** Only advice: the town can still be played. */ soft?: boolean }

const opposite = (d: Dir): Dir => (`${d[0] === '+' ? '-' : '+'}${d[1]}`) as Dir;
/** Height at which one leaves a cell through its side `d`, or enters it through that side; -1 across the side of stairs. */
function edge(L: Layout, q: number, d: Dir): number {
  if (L.kind[q] !== KIND.STAIRS) return L.level[q]!;
  const up = DIRS[L.dir[q]!]!; return d === up ? L.level[q]! + 1 : d === opposite(up) ? L.level[q]! : -1;
}
/** Where one can go from a cell in one move: on the same level, up or down stairs, or down off a ledge. */
function moves(L: Layout, i: number, j: number): [number, number][] {
  const out: [number, number][] = [], k = at(L, i, j);
  if (!walkable(L.kind[k]!)) return out;
  for (const d of DIRS) {
    const [di, dj] = STEP[d], ni = i + di, nj = j + dj; if (!inside(L, ni, nj)) continue;
    const n = at(L, ni, nj); if (!walkable(L.kind[n]!)) continue;
    const leave = edge(L, k, d), enter = edge(L, n, opposite(d));
    if (leave >= 0 && enter >= 0 && enter <= leave) out.push([ni, nj]);
  }
  return out;
}
/** Shortest number of moves from a cell to every cell. */
export function reach(L: Layout, from: [number, number]): Int32Array {
  const d = new Int32Array(L.w * L.h).fill(-1), q: [number, number][] = [from]; if (!inside(L, from[0], from[1]) || !walkable(L.kind[at(L, ...from)]!)) return d;
  d[at(L, ...from)] = 0;
  for (let h = 0; h < q.length; h++) { const [i, j] = q[h]!, c = d[at(L, i, j)]!; for (const [ni, nj] of moves(L, i, j)) { const n = at(L, ni, nj); if (d[n]! < 0) { d[n] = c + 1; q.push([ni, nj]); } } }
  return d;
}
function siteCells(r: Layout['siteA']): [number, number][] { const o: [number, number][] = []; for (let j = r[1]; j <= r[3]; j++) for (let i = r[0]; i <= r[2]; i++) o.push([i, j]); return o; }
const nearest = (L: Layout, d: Int32Array, cells: [number, number][]): number => cells.reduce((m, c) => { const v = inside(L, ...c) ? d[at(L, ...c)]! : -1; return v >= 0 && (m < 0 || v < m) ? v : m; }, -1);
/** Cells that a spawn of 4 × 3 places needs: the front row and two behind it, away from the town's middle. */
export function spawnCells(L: Layout, team: 'att' | 'def'): [number, number][] {
  const [i, j] = L[team], back = team === 'att' ? 1 : -1, o: [number, number][] = [];
  for (const dj of [0, back, 2 * back]) for (const di of [-1, 0, 1]) o.push([i + di, j + dj]);
  return o;
}

export function check(L: Layout): Problem[] {
  const p: Problem[] = [];
  if (L.w < MIN_SIDE || L.h < MIN_SIDE || L.w > MAX_SIDE || L.h > MAX_SIDE) p.push({ kk: `Қаланың өлшемі ${MIN_SIDE}-${MAX_SIDE} торкөз болуы керек.` });
  for (const t of ['att', 'def'] as const) {
    const cells = spawnCells(L, t), lv = inside(L, ...L[t]) ? L.level[at(L, ...L[t])] : 0, bad = cells.filter((c) => !inside(L, ...c) || L.kind[at(L, ...c)] !== KIND.STREET || L.level[at(L, ...c)] !== lv);
    if (bad.length) p.push({ kk: `${t === 'att' ? 'Шабуылдаушылардың' : 'Қорғаушылардың'} басталатын жеріне 3 × 3 бос көше керек (бір деңгейде, баспалдақсыз).`, cells: bad });
  }
  for (const [id, r] of [['A', L.siteA], ['B', L.siteB]] as const) {
    const cells = siteCells(r), bad = cells.filter((c) => !inside(L, ...c) || !walkable(L.kind[at(L, ...c)]!));
    if (r[2] - r[0] < 1 || r[3] - r[1] < 1) p.push({ kk: `${id} алаңы кемінде 2 × 2 торкөз болуы керек.`, cells });
    else if (bad.length * 2 > cells.length) p.push({ kk: `${id} алаңының жартысынан көбі үйдің ішінде қалды: алаң көшеде болуы керек.`, cells: bad });
  }
  for (const [n, c] of L.kind.entries()) if (c === KIND.STAIRS) {
    const i = n % L.w, j = Math.floor(n / L.w), up = DIRS[L.dir[n]!]!, [di, dj] = STEP[up], hi = [i + di, j + dj] as [number, number], lo = [i - di, j - dj] as [number, number], lv = L.level[n]!;
    const ok = (q: [number, number], want: number): boolean => inside(L, ...q) && walkable(L.kind[at(L, ...q)]!) && L.level[at(L, ...q)] === want;
    if (lv + 1 >= LEVELS || !ok(hi, lv + 1) || !ok(lo, lv)) p.push({ kk: `Баспалдақ бір деңгейден келесі деңгейге апаруы керек: төменгі ұшында ${lv}-деңгей, жоғарғы ұшында ${lv + 1}-деңгей.`, cells: [[i, j]] });
  }
  if (p.length) return p;
  const fromAtt = reach(L, L.att), fromDef = reach(L, L.def), a = siteCells(L.siteA), b = siteCells(L.siteB);
  const tA = nearest(L, fromAtt, a), tB = nearest(L, fromAtt, b), dA = nearest(L, fromDef, a), dB = nearest(L, fromDef, b);
  if (tA < 0) p.push({ kk: 'Шабуылдаушылар A алаңына жете алмайды.', cells: a });
  if (tB < 0) p.push({ kk: 'Шабуылдаушылар B алаңына жете алмайды.', cells: b });
  if (dA < 0) p.push({ kk: 'Қорғаушылар A алаңына жете алмайды.', cells: a });
  if (dB < 0) p.push({ kk: 'Қорғаушылар B алаңына жете алмайды.', cells: b });
  if (fromDef[at(L, ...L.att)]! < 0 && fromAtt[at(L, ...L.def)]! < 0) p.push({ kk: 'Екі команданың басы бір-бірімен жалғаспаған.' });
  if (p.length) return p;
  // бомба режимінің ережесі: қорғаушы алаңға шабуылдаушыдан ертерек жетеді, әйтпесе бомба әрдайым қойылып қалады
  if (dA >= tA) p.push({ kk: `Қорғаушылар A алаңына шабуылдаушылардан кеш жетеді (${dA} мен ${tA} қадам). Қорғаушылардың жолын қысқарт.`, soft: true });
  if (dB >= tB) p.push({ kk: `Қорғаушылар B алаңына шабуылдаушылардан кеш жетеді (${dB} мен ${tB} қадам).`, soft: true });
  if (Math.abs(tA - tB) > Math.max(tA, tB) * 0.6) p.push({ kk: `Шабуылдаушыларға бір алаң тым жақын (A: ${tA}, B: ${tB} қадам): екі алаңға жол шамамен тең болғаны дұрыс.`, soft: true });
  let walk = 0; for (const k of L.kind) if (walkable(k)) walk++;
  if (walk < 60) p.push({ kk: 'Қалада жүретін жер тым аз: кемінде 60 торкөз көше болсын.' });
  return p;
}

// ---------------------------------------------------------------- the town itself
const TURQ: RGB[] = [[0.4, 1.5, 2.1], [0.34, 1.24, 1.9], [0.56, 1.7, 2.1]], BARE: RGB[] = [[1.05, 0.84, 0.62], [0.84, 0.64, 0.46], [1.3, 1.04, 0.78]];
const roofSk: Skin = { mat: 'adobe', tint: [1.18, 1.02, 0.82], lm: 48 };
const base = { floorH: 124, spacing: 132, clutter: 'village' as const, roof: roofSk };
const STYLES: BuildStyle[] = [
  { ...base, wall: { mat: 'plaster', tint: [1.2, 1.08, 0.88], mat2: 'brick', wear: 0.22, plinth: { h: 38, mat: 'brick', tint: [1.6, 1.18, 0.78] } }, trim: { mat: 'brick', tint: [1.7, 1.26, 0.84] }, parapet: 24, cornice: 'dentil', window: { w: 42, h: 64, sill: 42, arch: 'round', fills: ['shutter', 'window', 'lattice'], frame: 'voussoir', tints: TURQ }, door: { w: 54, h: 108, arch: 'round', fill: 'door', frame: 'voussoir', tints: [...BARE, ...TURQ] } },
  { ...base, wall: { mat: 'adobe', tint: [1.4, 1.1, 0.74], mat2: 'brick', wear: 0.16, plinth: { h: 34, mat: 'sandstone', tint: [0.92, 0.87, 0.8] } }, trim: { mat: 'adobe', tint: [1.42, 1.14, 0.8] }, parapet: 26, cornice: 'step', window: { w: 38, h: 58, sill: 44, fills: ['lattice', 'shutter'], frame: 'wood', tints: BARE }, door: { w: 54, h: 104, fill: 'door', frame: 'wood', tints: BARE } },
  { ...base, wall: { mat: 'brick', tint: [1.62, 1.6, 1.18], plinth: { h: 36, mat: 'sandstone', tint: [0.96, 0.92, 0.85] } }, trim: { mat: 'brick', tint: [1.76, 1.72, 1.28] }, parapet: 26, cornice: 'tile', window: { w: 40, h: 72, sill: 42, arch: 'pointed', fills: ['lattice', 'shutter', 'lattice'], frame: 'stone', tints: TURQ }, door: { w: 56, h: 112, arch: 'pointed', fill: 'door', frame: 'stone', tints: TURQ } },
  { ...base, wall: { mat: 'plaster', tint: [1.2, 1.17, 1.1], mat2: 'adobe', wear: 0.14, plinth: { h: 32, mat: 'plaster', tint: [0.5, 0.86, 0.9] } }, trim: { mat: 'beam', tint: [1.2, 0.96, 0.72] }, parapet: 22, cornice: 'beams', window: { w: 42, h: 62, sill: 42, fills: ['shutter', 'window', 'shutter'], frame: 'wood', frameTint: [0.42, 0.8, 0.86], tints: TURQ }, door: { w: 54, h: 104, fill: 'door', frame: 'wood', frameTint: [0.42, 0.8, 0.86], tints: TURQ } },
];
const FLOORS: Skin[] = [{ mat: 'pavers', tint: [1.04, 0.97, 0.85] }, { mat: 'cobble', tint: [1.22, 1.1, 0.92] }, { mat: 'dirt', tint: [1.46, 1.22, 0.92] }];

/** A stable short id for a layout, so that its light can be kept and found again. */
export function townId(L: Layout): string {
  let h = 2166136261; const s = JSON.stringify(L); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return 'my' + (h >>> 0).toString(36);
}
export function metaOf(L: Layout): MapMeta {
  const env: EnvDef = { ...MAPS[L.theme]!.meta.env }, name = L.name.trim().slice(0, 40) || 'Менің қалам';
  return { id: townId(L), name: { kk: name, ru: name, en: name }, blurb: { kk: 'Карта редакторында салынған қала.', ru: 'Город, построенный в редакторе карт.', en: 'A town drawn in the map editor.' }, theme: MAPS[L.theme]!.meta.theme, env, modes: ['bomb', 'deathmatch', 'practice'] };
}

/** Greedy cover of equal cells by rectangles: rows first, then as far down as the whole row stays equal. */
export function rects(L: Layout, key: (k: number) => string | null): { i0: number; j0: number; i1: number; j1: number; key: string }[] {
  const used = new Uint8Array(L.w * L.h), out: { i0: number; j0: number; i1: number; j1: number; key: string }[] = [];
  for (let j = 0; j < L.h; j++) for (let i = 0; i < L.w; i++) {
    const k0 = at(L, i, j), kk = key(k0); if (used[k0] || kk === null) continue;
    let i1 = i; while (i1 + 1 < L.w && !used[at(L, i1 + 1, j)] && key(at(L, i1 + 1, j)) === kk) i1++;
    let j1 = j; for (;;) { const nj = j1 + 1; if (nj >= L.h) break; let all = true; for (let x = i; x <= i1; x++) { const q = at(L, x, nj); if (used[q] || key(q) !== kk) { all = false; break; } } if (!all) break; j1 = nj; }
    for (let y = j; y <= j1; y++) for (let x = i; x <= i1; x++) used[at(L, x, y)] = 1;
    out.push({ i0: i, j0: j, i1, j1, key: kk });
  }
  return out;
}

export function buildTown(L: Layout): MapData {
  const meta = metaOf(L), b = new MapBuilder(meta), style = STYLES[(THEMES.indexOf(L.theme) + 4) % STYLES.length]!;
  const p = new Plan(b, { wall: { mat: 'brick', tint: [1.5, 1.44, 1.06], plinth: { h: 40, mat: 'sandstone', tint: [0.92, 0.87, 0.8] } }, floor: { mat: 'pavers', tint: [0.98, 0.9, 0.78] }, ceil: { mat: 'brick', tint: [1.4, 1.34, 0.98] } });
  const box = (r: { i0: number; j0: number; i1: number; j1: number }): [number, number, number, number] => { const a = cellRect(L, r.i0, r.j1), c = cellRect(L, r.i1, r.j0); return [a[0], a[1], c[2], c[3]]; };
  const top = LEVEL * (LEVELS - 1);
  // streets, by level and by floor (the floor changes every few cells so that a long street does not look like one tile)
  for (const r of rects(L, (k) => (L.kind[k] === KIND.STREET ? `s${L.level[k]}` : null))) { const lv = +r.key.slice(1); p.ground(...box(r), lv * LEVEL, FLOORS[(r.i0 + r.j0 * 3 + lv) % FLOORS.length]!); }
  for (const r of rects(L, (k) => (L.kind[k] === KIND.STAIRS ? `t${L.level[k]}${L.dir[k]}` : null))) { const lv = +r.key[1]!, d = DIRS[+r.key[2]!]!; p.steps(...box(r), lv * LEVEL, (lv + 1) * LEVEL, d, { mat: 'sandstone', tint: [0.96, 0.92, 0.85] }); }
  for (const r of rects(L, (k) => (L.kind[k] === KIND.HALL ? `h${L.level[k]}` : null))) { const lv = +r.key.slice(1); p.hall(...box(r), lv * LEVEL, 144, { arch: 'pointed', rise: 48, frame: 'stone' }); }
  // houses: also over the covered ways, which the plan then hollows out of them
  for (const r of rects(L, (k) => (L.kind[k] === KIND.HOUSE || L.kind[k] === KIND.HALL ? `b${L.kind[k] === KIND.HOUSE ? L.dir[k]! % HOUSE_H.length : 1}` : null))) {
    const hk = +r.key.slice(1); p.house(...box(r), top + HOUSE_H[hk]!, STYLES[(r.i0 * 7 + r.j0 * 3) % STYLES.length] ?? style);
  }
  // a ring of houses around the town: nobody walks out of it, and its edge is a street of the town that goes on
  const [x0, y0] = cellRect(L, 0, L.h - 1), [, , x1, y1] = cellRect(L, L.w - 1, 0), R = 192, ring = top + HOUSE_H[2]!;
  p.house(x0 - R, y0 - R, x1 + R, y0, ring, style).house(x0 - R, y1, x1 + R, y1 + R, ring, style).house(x0 - R, y0, x0, y1, ring, style).house(x1, y0, x1 + R, y1, ring, style);
  p.build();
  for (const [i, j] of L.crates) if (inside(L, i, j) && L.kind[at(L, i, j)] === KIND.STREET) { const [x, y] = cellMid(L, i, j); b.prop('crate', x, y, L.level[at(L, i, j)]! * LEVEL, (i * 37 + j * 11) % 4 * 90); }
  // the game
  const sites = { A: L.siteA, B: L.siteB }, mid = (r: Layout['siteA']): [number, number] => { const a = cellRect(L, r[0], r[3]), c = cellRect(L, r[2], r[1]); return [(a[0] + c[2]) / 2, (a[1] + c[3]) / 2]; };
  for (const t of ['att', 'def'] as const) {
    const [i, j] = L[t], [x, y] = cellMid(L, i, j), z = L.level[at(L, i, j)]! * LEVEL, yaw = t === 'att' ? 90 : -90, team = t === 'att' ? TEAM.ATT : TEAM.DEF;
    // rows run backwards from the front: north for the attackers, who look north, and so on
    b.spawnGrid(team, x, y, z, yaw, 4, 3, 52);
    b.buyZone(team, x - CELL * 2.5, y - CELL * 2.5, z - 20, x + CELL * 2.5, y + CELL * 2.5, z + 260);
    b.callout(t === 'att' ? 'Шабуыл басы' : 'Қорғаныс басы', t === 'att' ? 'Старт атаки' : 'Старт защиты', t === 'att' ? 'Attack spawn' : 'Defence spawn', x - CELL * 2.5, y - CELL * 2.5, x + CELL * 2.5, y + CELL * 2.5);
  }
  for (const id of ['A', 'B'] as const) {
    const s = sites[id], a = cellRect(L, s[0], s[3]), c = cellRect(L, s[2], s[1]), lv = Math.min(...siteCells(s).map((q) => (inside(L, ...q) ? L.level[at(L, ...q)]! : 0)));
    b.site(id, a[0], a[1], lv * LEVEL, c[2], c[3], lv * LEVEL + 140);
    b.callout(`${id} алаңы`, `Точка ${id}`, `Site ${id}`, a[0], a[1], c[2], c[3]);
    const [mx, my] = mid(s); b.decal(`letter:${id}`, mx, my, lv * LEVEL + 0.6, { x: 0, y: 0, z: 1 }, 72, 72, { tint: [0.1, 0.42, 0.5], up: { x: 0, y: 1, z: 0 } });
  }
  const clear: [number, number, number][] = [...(['att', 'def'] as const).map((t) => [...cellMid(L, ...L[t]), 200] as [number, number, number]), ...[L.siteA, L.siteB].map((s) => [...mid(s), 120] as [number, number, number])];
  dress(b, p, { things: ['barrel', 'jar', 'sacks', 'pot_plant'], often: 1.2, weeds: ['grass', 'shrub'], green: 2, lamps: 0.5, wires: 0.3, coolers: 0, clear });
  return b.finish();
}

// ---------------------------------------------------------------- sharing: the whole town in a short line
const b64 = (u: Uint8Array): string => { let s = ''; for (const c of u) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (s: string): Uint8Array => { const t = atob(s.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(t, (c) => c.charCodeAt(0)); };
async function through(data: Uint8Array, s: CompressionStream | DecompressionStream): Promise<Uint8Array> { return new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(s)).arrayBuffer()); }
/** Cells as runs, so that a town of streets and houses packs into a few hundred characters. */
export async function encode(L: Layout): Promise<string> {
  const json = JSON.stringify(L); return 'Q1' + b64(await through(new TextEncoder().encode(json), new CompressionStream('deflate-raw')));
}
export async function decode(code: string): Promise<Layout> {
  if (!code.startsWith('Q1')) throw new Error('Бұл ҚАМАЛ картасының коды емес.');
  const L = JSON.parse(new TextDecoder().decode(await through(unb64(code.slice(2)), new DecompressionStream('deflate-raw')))) as Layout;
  return sane(L);
}
/** A layout from outside (a code, a file) checked for its shape, so that nothing in it can break the editor or the game. */
export function sane(x: unknown): Layout {
  const L = x as Layout, n = (v: unknown, lo: number, hi: number): boolean => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
  const cell = (c: unknown): boolean => Array.isArray(c) && c.length === 2 && n(c[0], 0, MAX_SIDE) && n(c[1], 0, MAX_SIDE), rect = (r: unknown): boolean => Array.isArray(r) && r.length === 4 && r.every((v) => n(v, 0, MAX_SIDE));
  if (!L || L.v !== 1 || !n(L.w, MIN_SIDE, MAX_SIDE) || !n(L.h, MIN_SIDE, MAX_SIDE) || !THEMES.includes(L.theme) || typeof L.name !== 'string') throw new Error('Картаның пішімі дұрыс емес.');
  const N = L.w * L.h;
  for (const [arr, hi] of [[L.kind, 3], [L.level, LEVELS - 1], [L.dir, 3]] as const) if (!Array.isArray(arr) || arr.length !== N || !arr.every((v) => n(v, 0, hi))) throw new Error('Картаның торкөздері бүлінген.');
  if (!cell(L.att) || !cell(L.def) || !rect(L.siteA) || !rect(L.siteB) || !Array.isArray(L.crates) || L.crates.length > 200 || !L.crates.every(cell)) throw new Error('Картаның белгілері бүлінген.');
  return { v: 1, name: L.name.slice(0, 40), w: L.w, h: L.h, theme: L.theme, kind: L.kind.slice(), level: L.level.slice(), dir: L.dir.slice(), att: [L.att[0], L.att[1]], def: [L.def[0], L.def[1]], siteA: [...L.siteA] as Layout['siteA'], siteB: [...L.siteB] as Layout['siteB'], crates: L.crates.map((c) => [c[0], c[1]] as [number, number]) };
}
