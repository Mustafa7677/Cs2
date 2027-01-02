import { describe, expect, it } from 'vitest';
import { ARM_L, ARM_R, BONE } from '../Animation/figure.ts';
import { DOWN, UP } from '../Animation/lift.ts';
import type { Xf } from '../Animation/xf.ts';
import type { Dais, Spot, Stand } from '../Client/podium.ts';
import { Podium, roomAt, shotOf, spotOf, standsOf, type Ending } from '../Client/podium.ts';
import { BOMB } from '../Config/index.ts';
import { Arena } from '../Game/arena.ts';
import { newFighter, type Fighter } from '../Game/fighter.ts';
import { RESULT } from '../Game/match.ts';
import { loadMap, MAP_IDS } from '../Maps/registry.ts';
import { daisModel } from '../Models/dais.ts';
import { HIGH } from '../Models/goblet.ts';
import { weaponModel } from '../Models/weapons/index.ts';
import { MATERIAL_NAMES } from '../Materials/library.ts';
import { MASK } from '../Physics/surfaces.ts';
import { DEG, forwardVec, v3, type V3 } from '../Physics/vec.ts';
import { MOST } from '../Replay/reel.ts';
import { platesOf } from '../UI/finaleMath.ts';
import { onScreen } from '../UI/matchMath.ts';
import { carried } from '../Weapons/arms.ts';
import { weapon } from '../Weapons/defs.ts';
import { CAM, Paper } from './paper.ts';

/** Shapes of windows: phones upright and on their side, a tablet, a screen, a wide screen; and how many have room in each. */
const SHAPES: readonly (readonly [number, number])[] = [[0.46, 3], [0.75, 3], [1.33, 5], [1.78, 5], [2.2, 5], [2.6, 5]];
type Shot = ReturnType<typeof shotOf>;
/** Place of a point in the picture: -1..1 from left to right and from below to above. */
function seenAt(c: Shot, aspect: number, p: V3): [number, number] {
  const f = forwardVec(c.pitch, c.yaw), u = forwardVec(c.pitch - 90, c.yaw), r = v3(Math.sin(c.yaw * DEG), -Math.cos(c.yaw * DEG), 0), d = v3(p.x - c.x, p.y - c.y, p.z - c.z), dot = (a: V3): number => a.x * d.x + a.y * d.y + a.z * d.z, t = Math.tan((c.fov / 2) * DEG); return [dot(r) / dot(f) / t / aspect, dot(u) / dot(f) / t];
}
/** Seconds after the winners have come into the picture; from ROW on all of them are in it. */
const ROW = 3.6, END = 22;

describe('the place where the winners stand', () => {
  it.each(MAP_IDS)('is in %s on even ground, with room for everybody and a free view from the camera', (id) => {
    const spot = spotOf(id)!, { world } = new Arena(loadMap(id)); expect(spot).toBeTruthy(); expect(roomAt(world, spot)).toBe(true);
    for (const [aspect, n] of SHAPES) { const l = standsOf(spot, n, false); for (let t = 0; t < END; t += 0.4) { const c = shotOf(spot, l, aspect, t), at = v3(c.x, c.y, c.z); expect(world.sweep(at, v3(at.x, at.y, at.z + 0.1), 8, 8, 8, MASK.SHOT).fraction, `camera in a wall at ${t} s`).toBe(1); for (const s of l) for (const h of [20, 44, 68]) expect(world.ray(at, v3(s.x, s.y, s.z + h), MASK.SHOT).hit, `${aspect} at ${t} s, ${s.side}`).toBe(false); } }
  });
  it('is none where a wall, a step or a hole is in the way', () => { const id = 'sarai', spot = spotOf(id)!, { world } = new Arena(loadMap(id)); expect(roomAt(world, [spot[0], spot[1], spot[2] + 3, spot[3]])).toBe(false); expect(roomAt(world, [spot[0], spot[1], spot[2], spot[3] + 180]) && roomAt(world, [spot[0] - 400, spot[1], spot[2], spot[3]])).toBe(false); });
  it('is unknown in a town that somebody has built', () => { expect(spotOf('own-1')).toBeNull(); });
});

describe('the winners', () => {
  const spot: Spot = [100, 200, 30, 40];
  it('stand in a row, the best of them in the middle and higher than the others', () => {
    for (let n = 1; n <= 5; n++) { const l = standsOf(spot, n, false); expect(l).toHaveLength(n); const by = [...l].sort((a, b) => a.side - b.side); for (let i = 1; i < n; i++) expect(by[i]!.side - by[i - 1]!.side).toBeGreaterThan(36); expect(Math.abs(l[0]!.side)).toBeLessThanOrEqual(Math.min(...l.map((s) => Math.abs(s.side))) + 1e-9); for (const s of l.slice(1)) expect(l[0]!.up).toBeGreaterThan(s.up + 3); expect(by[0]!.side + by[n - 1]!.side, 'as far to one side as to the other').toBeCloseTo(0, 6); for (const s of l) expect(s.z).toBeCloseTo(spot[2] + s.up, 6); }
  });
  it('stand on steps of their own where there is a first, a second and a third', () => { const [a, b, c] = standsOf(spot, 3, true); expect(a!.up).toBeGreaterThan(b!.up + 2); expect(b!.up).toBeGreaterThan(c!.up + 2); expect(b!.side).toBeLessThan(0); expect(c!.side).toBeGreaterThan(0); });
  it('look to the camera', () => { const l = standsOf(spot, 5, false), c = shotOf(spot, l, 1.78, 8); for (const s of l) { const to = Math.atan2(c.y - s.y, c.x - s.x) / DEG; expect(Math.abs(((s.yaw - to + 540) % 360) - 180)).toBeLessThan(22); } });
  it('are all in the picture from head to foot, with room for words above and below, whatever shape the window has', () => {
    for (const [aspect, most] of SHAPES) for (let n = 1; n <= most; n++) { const l = standsOf(spot, n, false); for (let t = ROW; t < END; t += 0.7) { const c = shotOf(spot, l, aspect, t); for (const s of l) { const top = seenAt(c, aspect, v3(s.x, s.y, s.z + 74)), low = seenAt(c, aspect, v3(s.x, s.y, spot[2])); expect(top[1], `head, ${aspect} ${n}`).toBeLessThan(0.66); expect(low[1], `feet, ${aspect} ${n}`).toBeGreaterThan(-0.72); expect(Math.abs(top[0]), `side, ${aspect} ${n}`).toBeLessThan(0.9); } } }
  });
  it('are as large as the window allows', () => { for (const [aspect, n] of SHAPES) { const l = standsOf(spot, n, false), c = shotOf(spot, l, aspect, 8), xs = l.map((s) => seenAt(c, aspect, v3(s.x, s.y, s.z + 44))[0]), tall = seenAt(c, aspect, v3(l[0]!.x, l[0]!.y, l[0]!.z + 74))[1] - seenAt(c, aspect, v3(l[0]!.x, l[0]!.y, l[0]!.z))[1]; expect(tall > 0.95 || Math.max(...xs) - Math.min(...xs) > 1.1, String(aspect)).toBe(true); } });
  it('have plates under their feet that never reach each other, from wherever the camera looks', () => {
    for (const [aspect, n, w] of [[1.78, 5, 1366], [825 / 319, 5, 825], [1.6, 2, 1280], [0.51, 3, 390], [1, 5, 620]] as const) { const l = standsOf(spot, n, false); for (let t = 3.6; t < 11; t += 0.5) { const c = { ...CAM, ...shotOf(spot, l, aspect, t) }, xs = l.map((s) => onScreen(c, aspect, v3(s.x, s.y, spot[2]))!.x * w), wide = platesOf(xs); xs.forEach((a, i) => xs.forEach((b, j) => { if (i < j) expect(Math.abs(a - b) - (wide[i]! + wide[j]!) / 2, `${w} px, ${n}, ${t} s`).toBeGreaterThanOrEqual(3); })); expect(Math.min(...wide), `${w} px, ${n}`).toBeGreaterThan(Math.min(78, w / n - 24)); } }
    expect(platesOf([400])[0]).toBe(Infinity); expect(platesOf([])).toEqual([]);
  });
  it('begin with the face of the best of them', () => { for (const [aspect, n] of SHAPES) for (const ranked of [false, true]) { const l = standsOf(spot, n, ranked), c = shotOf(spot, l, aspect, 0.5), [x, y] = seenAt(c, aspect, v3(l[0]!.x, l[0]!.y, l[0]!.z + 64)); expect(Math.abs(x)).toBeLessThan(0.3); expect(Math.abs(y)).toBeLessThan(0.6); const high = seenAt(c, aspect, v3(l[0]!.x, l[0]!.y, l[0]!.z + 74))[1] - seenAt(c, aspect, v3(l[0]!.x, l[0]!.y, l[0]!.z + 40))[1]; expect(high, 'from near').toBeGreaterThan(aspect > 1 ? 0.9 : 0.5); } });
  it('are seen by a camera that never jumps and never stands quite still', () => { const l = standsOf(spot, 5, false); let was = shotOf(spot, l, 1.78, 0); for (let t = 1 / 60; t < 12; t += 1 / 60) { const c = shotOf(spot, l, 1.78, t), far = Math.hypot(c.x - was.x, c.y - was.y, c.z - was.z); expect(far, `${t}`).toBeLessThan(3.2); expect(far).toBeGreaterThan(0.002); expect(Math.abs(c.fov - was.fov)).toBeLessThan(0.5); was = c; } });
});

/** Height of the uppermost face over a point of a model. */
function topAt(k: ReturnType<typeof daisModel>, x: number, y: number): number {
  const { pos, idx } = k; let top = -Infinity; for (let i = 0; i < idx.length; i += 3) { const at = (j: number): number[] => { const o = idx[i + j]! * 3; return [pos[o]!, pos[o + 1]!, pos[o + 2]!]; }, a = at(0), b = at(1), c = at(2), d = (b[1]! - c[1]!) * (a[0]! - c[0]!) + (c[0]! - b[0]!) * (a[1]! - c[1]!); if (Math.abs(d) < 1e-9) continue; const u = ((b[1]! - c[1]!) * (x - c[0]!) + (c[0]! - b[0]!) * (y - c[1]!)) / d, v = ((c[1]! - a[1]!) * (x - c[0]!) + (a[0]! - c[0]!) * (y - c[1]!)) / d; if (u >= 0 && v >= 0 && u + v <= 1) top = Math.max(top, u * a[2]! + v * b[2]! + (1 - u - v) * c[2]!); } return top;
}
describe('the steps', () => {
  const feet = (n: number, ranked: boolean): { side: number; off: number; up: number }[] => standsOf([0, 0, 0, 0], n, ranked).map((s) => ({ side: s.side, off: s.x, up: s.up }));
  it('carry everybody: under each foot there is ground at the height on which they stand', () => { for (const ranked of [false, true]) for (let n = 1; n <= (ranked ? 3 : 5); n++) { const l = feet(n, ranked), k = daisModel(l, ranked ? 0 : 1, ranked); for (const f of l) for (const [x, y] of [[0, 0], [7, 5], [-7, 5], [7, -6], [-7, -6]] as const) expect(topAt(k, f.side + x, f.off + y), `${n} ${ranked} ${f.side}`).toBeCloseTo(f.up, 1); } });
  it('are small enough to be built while the picture is dark, of materials that the game has', () => { for (const k of [daisModel(feet(5, false), 2, false), daisModel(feet(3, true), 0, true)]) { expect(k.vertexCount).toBeGreaterThan(300); expect(k.vertexCount).toBeLessThan(14000); for (const c of k.coats) expect(MATERIAL_NAMES as readonly string[]).toContain(c.mat); } });
  it('wear the colours of the side that has won', () => { const cloth = (side: number): string => JSON.stringify(daisModel(feet(5, false), side, false).coats.filter((c) => c.mat === 'carpet').map((c) => c.tint)); expect(new Set([cloth(0), cloth(1), cloth(2)]).size).toBe(3); });
});

const hand = (id: string, skin: string | null = null) => ({ ...carried(weapon(id)), skin });
const person = (id: number, team: number, items: string[], o: Partial<Fighter> = {}): Fighter => { const f = newFighter({ id, name: `N${id}`, team, look: team === 1 ? 'att' : 'def', kind: 'bot' }, ['tulki', 'qanjar']); f.arms.items = items.map((i) => hand(i)); f.arms.active = 0; return Object.assign(f, o); };
/** Ten people of whom the side 2 has won. */
function ending(left = 24, town = 'sarai'): Ending & { all: Fighter[]; left: number; winner: Fighter | number | null } { const all = [...[1, 2, 3, 4, 5].map((i) => person(i, 1, ['qasqyr', 'tulki', 'qanjar'])), ...[6, 7, 8, 9, 10].map((i) => person(i, 2, ['sunqar', 'tulki', 'qanjar'], { kills: i, dealt: i * 100 }))]; return { all, table: all, winner: 2, me: all[0]!, left, map: { meta: { id: town } } }; }
class Steps implements Dais { shown: readonly Stand[] | null = null; /** Which goblet is there, and where its foot has been. */ cup: number | null = null; way: Xf[] = []; show(_: Spot, l: readonly Stand[], _side: number, _ranked: boolean, cup: number | null): void { this.shown = l; this.cup = cup; } hold(at: Xf): void { this.way.push(at.clone()); } hide(): void { this.shown = this.cup = null; } }
const cam = (): typeof CAM => ({ ...CAM });
const run = (p: Podium, sec: number, c = cam(), aspect = 1.78): typeof CAM => { for (let t = 0; t < sec; t += 1 / 60) { p.frame(1 / 60); if (p.shown) p.draw(c, 1 / 60, aspect); } return c; };

describe('the end of a match', () => {
  it('first shows its last moment, slower than it was, then the winners, and then the table', () => {
    const q = new Paper(), d = new Steps(), p = new Podium(q, d), m = ending(); expect(p.on).toBe(false); p.begin(m, 1.78); expect([p.state, p.on, p.shown]).toEqual(['moment', true, false]); expect(p.pace).toBeLessThan(0.5); run(p, 2.2); expect(p.state).toBe('moment'); expect(p.pace, 'and back to its own time').toBe(1); expect(q.all.size).toBe(0);
    run(p, 1); expect([p.state, p.on, p.shown]).toEqual(['row', true, true]); expect(q.drawn.size).toBe(5); expect(d.shown).toHaveLength(5); expect(q.shades).toHaveLength(5); run(p, 8); expect(p.state).toBe('row'); run(p, 2); expect([p.state, p.on, p.shown], 'the winners stay behind the table').toEqual(['after', false, true]); expect(q.drawn.size).toBe(5);
    p.clear(); expect([p.state, p.on, p.shown]).toEqual(['rest', false, false]); expect(q.all.size).toBe(0); expect(q.shades).toHaveLength(0); expect(d.shown).toBeNull(); p.clear();
  });
  it('can be passed over, but not by a shot that was still meant for the match', () => { const p = new Podium(new Paper(), new Steps()); p.skip(); expect(p.state).toBe('rest'); p.begin(ending(), 1.78); run(p, 0.5); p.skip(); expect(p.state).toBe('moment'); run(p, 1.2); p.skip(); expect([p.state, p.shown]).toEqual(['after', true]); p.begin(ending(), 1.78); run(p, 3.3); p.skip(); expect(p.state, 'nor by one that was meant for the last moment').toBe('row'); run(p, 0.8); p.skip(); expect(p.state).toBe('after'); });
  it('shows the winners with what they have carried last, also if they have fallen and let go of it', () => {
    const q = new Paper(), p = new Podium(q, new Steps()), m = ending(), [a, b, c] = [m.all[9]!, m.all[8]!, m.all[7]!]; a.arms.items = [hand('burkit', 'dala'), hand('tulki'), hand('qanjar')]; b.arms.items = [hand('tulki'), hand('qanjar')]; p.note(m.all); a.dead = Infinity; a.arms.items = [hand('qanjar')]; p.note(m.all); c.arms.items = [hand('qanjar')]; p.begin(m, 1.78); run(p, 3.2);
    const held = [...q.drawn.values()]; expect(held[0]).toMatchObject({ id: 'burkit', finish: 'dala' }); expect(held.map((h) => h.id)).toContain('tulki'); expect(held.filter((h) => h.id === 'sunqar')).toHaveLength(3); expect(held.map((h) => h.id)).not.toContain('qanjar');
  });
  it('puts everybody on their place, and the best one lifts the weapon over the head', () => { const q = new Paper(), p = new Podium(q, new Steps()), l = standsOf(spotOf('sarai')!, 5, false); p.begin(ending(), 1.78); let most = 0; for (let i = 0; i < 60 * 7; i++) { p.frame(1 / 60); if (p.shown) { p.draw(cam(), 1 / 60, 1.78); most = Math.max(most, [...q.drawn.values()][0]!.gun.z - l[0]!.z); } } expect(most).toBeGreaterThan(70); [...q.drawn.values()].forEach((d, i) => { expect(d.at.x).toBeCloseTo(l[i]!.x, 3); expect(d.at.z).toBeCloseTo(l[i]!.z, 3); expect([d.gun.x, d.gun.y, d.gun.z].every(Number.isFinite)).toBe(true); }); });
  it('lets everybody be seen: nobody holds a hand or a weapon before their face, whatever they carry', () => {
    for (const id of ['qasqyr', 'tulki', 'jebe']) { const q = new Paper(), p = new Podium(q, new Steps()), m = ending(), hid = new Map<string, number>(); for (const f of m.all) f.arms.items = [hand(id), hand('qanjar')]; p.begin(m, 1.78); for (let i = 0; i < 60 * 11; i++) { p.frame(1 / 60); if (!p.shown) continue; p.draw(cam(), 1 / 60, 1.78); [...q.all].forEach(({ figure: f }, n) => { const e = f.eye(); for (const [what, b, at] of [['right', f.bones[ARM_R + 2]!, 3], ['left', f.bones[ARM_L + 2]!, 3], ['weapon', f.gun, 0]] as const) { const o = b.point(at, 0, 0); if (o[0]! > e.x && Math.hypot(o[1]! - e.y, o[2]! - e.z) < 6) { const k = `${id}: ${what} of ${n}`; hid.set(k, (hid.get(k) ?? 0) + 1 / 60); } } }); } expect([...hid].filter(([, sec]) => sec > 0.4), 'only on its way up or down').toEqual([]); }
  });
  it('keeps the stock off the cheek of whoever lifts the weapon, however long it is', () => {
    for (const id of ['qasqyr', 'ayu', 'bura', 'tarpan', 'naizagai']) { const q = new Paper(), p = new Podium(q, new Steps()), m = ending(), at: number[][] = []; for (const f of m.all) f.arms.items = [hand(id), hand('qanjar')]; for (const { kit } of weaponModel(id, 1).parts.values()) for (let i = 0; i < kit.pos.length; i += 9) at.push([kit.pos[i]!, kit.pos[i + 1]!, kit.pos[i + 2]!]); p.begin(m, 1.78); let up = 0, close = 0; for (let i = 0; i < 60 * 8; i++) { p.frame(1 / 60); if (!p.shown) continue; p.draw(cam(), 1 / 60, 1.78); if (i % 6) continue;
      const f = [...q.all][0]!.figure, h = f.bones[BONE.head]!, a = h.point(0.7, 0, 1.6), b = h.point(0.5, 0, 5.6); if (f.gun.z < f.eye().z + 6) continue; up += 0.1; const near = Math.min(...at.map((o) => { const w = f.gun.point(o[0]!, o[1]!, o[2]!), k = Math.max(0, Math.min(1, [0, 1, 2].reduce((s, j) => s + (w[j]! - a[j]!) * (b[j]! - a[j]!), 0) / 16.04)); return Math.hypot(...[0, 1, 2].map((j) => w[j]! - a[j]! - (b[j]! - a[j]!) * k)) - 4.5; })); if (near < 3.9) close += 0.1; } expect(up, id).toBeGreaterThan(2); expect(close, `${id}: seconds, only on its way up or down`).toBeLessThan(0.45); }
  });
  it('lets them stand upright', () => { const q = new Paper(), p = new Podium(q, new Steps()); p.begin(ending(), 1.78); run(p, 6); for (const { figure: f } of q.all) { const k = (a: number, b: number): number => f.bones[a]!.z - f.bones[b]!.z; expect(k(BONE.thighL, BONE.footL)).toBeGreaterThan(33.3); expect(f.eye().z).toBeGreaterThan(66); } });
  it('leads the camera', () => { const p = new Podium(new Paper(), new Steps()), c = cam(); p.begin(ending(), 1.78); run(p, 9, c); const s = spotOf('sarai')!, far = Math.hypot(c.x - s[0], c.y - s[1]); expect(far).toBeGreaterThan(120); expect(far).toBeLessThan(260); expect(c.fov).toBeGreaterThan(20); expect(c.roll).toBe(0); });
  it('has only as many as an upright window has room for', () => { const q = new Paper(), p = new Podium(q, new Steps()); p.begin(ending(), 0.5); run(p, 4, cam(), 0.5); expect(q.drawn.size).toBe(3); });
  it('is only its last moment where there is no place for them or nobody can be drawn', () => { for (const [q, town] of [[new Paper(), 'own-1'], [null, 'sarai']] as const) { const p = new Podium(q, new Steps()); p.begin(ending(24, town), 1.78); expect([p.state, p.on]).toEqual(['moment', true]); run(p, 3.3); expect([p.state, p.on, p.shown]).toEqual(['after', false, false]); } });
  it('goes straight to the table for whoever comes when it is nearly over', () => { const p = new Podium(new Paper(), new Steps()); p.begin(ending(6), 1.78); expect([p.state, p.on, p.shown]).toEqual(['after', false, false]); });
  it('knows who has won and whether the player is one of them', () => { const p = new Podium(new Paper(), new Steps()), m = ending(); p.begin(m, 1.78); expect(p.won).toBe(false); m.all[6]!.kills = 40; run(p, 3.2); expect(p.people.map((w) => w.f.id)[0], 'as the numbers stand when they come').toBe(7); m.winner = 1; p.begin(m, 1.78); expect(p.won).toBe(true); const alone = { ...m, winner: m.all[0]! }; p.begin(alone, 1.78); expect(p.won).toBe(true); expect(p.ranked).toBe(true); p.begin({ ...m, winner: m.all[3]! }, 1.78); expect(p.won).toBe(false); });
});
describe('the film of the best moment', () => {
  const made = (lasts = 6): { p: Podium; f: { over: boolean; lasts: number }; n: () => number } => { let n = 0; const p = new Podium(new Paper(), new Steps()), f = { over: false, lasts }; p.make = () => { n++; return f; }; return { p, f, n: () => n }; };
  it('comes after the last moment and before the winners, as long as it takes', () => {
    const { p, f, n } = made(); p.begin(ending(36), 1.78); run(p, 2.6); expect([p.state, n()], 'nothing is made before the last fall is complete').toEqual(['moment', 0]); run(p, 0.6); expect([p.state, p.on, p.shown, p.pace, n()]).toEqual(['film', true, false, 1, 1]); expect(p.film).toBe(f);
    run(p, 9); expect(p.state).toBe('film'); f.over = true; run(p, 0.05); expect([p.state, p.on, p.shown]).toEqual(['row', true, true]); expect(p.film).toBeNull(); expect(p.since, 'the picture has just changed').toBeLessThan(0.1); expect(p.people).toHaveLength(5); run(p, 8.7); expect(p.state).toBe('row'); run(p, 0.5); expect(p.state).toBe('after'); expect(n()).toBe(1); p.begin(ending(36), 1.78); expect([p.state, p.film]).toEqual(['moment', null]);
  });
  it('is passed over like everything else, one thing after the other', () => { const { p } = made(); p.begin(ending(36), 1.78); run(p, 1); p.skip(); expect(p.state).toBe('moment'); run(p, 0.6); p.skip(); expect(p.state).toBe('film'); p.skip(); expect(p.state, 'one press is not two').toBe('film'); run(p, 0.8); p.skip(); expect([p.state, p.film]).toEqual(['row', null]); p.skip(); expect(p.state).toBe('row'); run(p, 0.8); p.skip(); expect(p.state).toBe('after'); });
  it('is left out when there is none, or no time for it', () => { const a = new Podium(new Paper(), new Steps()); a.make = () => null; a.begin(ending(36), 1.78); run(a, 3.3); expect(a.state).toBe('row'); const { p } = made(11); p.begin(ending(20), 1.78); run(p, 3.3); expect([p.state, p.film]).toEqual(['row', null]); });
  it('is shown where nobody can stand as well', () => { const { p, f } = made(); p.begin(ending(36, 'own-1'), 1.78); run(p, 3.3); expect(p.state).toBe('film'); f.over = true; run(p, 0.05); expect([p.state, p.shown]).toEqual(['after', false]); });
  it('ends when nobody looks at it any more', () => { const { p } = made(); p.begin(ending(36), 1.78); p.drop(); expect(p.state).toBe('moment'); run(p, 3.3); expect(p.state).toBe('film'); p.drop(); expect([p.state, p.film]).toEqual(['row', null]); p.drop(); expect(p.state).toBe('row'); p.clear(); expect(p.film).toBeNull(); });
  it('fits into the time for which the end of a match is shown, in every kind of match', () => { for (const all of [BOMB.result, RESULT]) expect(all).toBeGreaterThan(3.1 + MOST + 9 + 6); });
  it('lets the picture grow dark only where another one follows', () => { const a = new Podium(new Paper(), new Steps()); a.begin(ending(36, 'own-1'), 1.78); expect(a.darkens).toBe(false); a.due = () => true; expect(a.darkens).toBe(true); const b = new Podium(new Paper(), new Steps()); b.begin(ending(), 1.78); expect(b.darkens).toBe(true); });
});
describe('the end of a cup', () => {
  const CLASH = { tier: 1, stage: 2, rival: 'eagles', star: 'X', manner: {} } as unknown as NonNullable<Ending['clash']>, final = (o: Partial<Ending> = {}): Ending & { all: Fighter[] } => ({ ...ending(36), winner: 1, clash: CLASH, ...o }) as Ending & { all: Fighter[] };
  it('gives the goblet to the captain, who stands in the middle with empty hands, whoever was the best', () => {
    const q = new Paper(), d = new Steps(), p = new Podium(q, d), m = final(); m.all[3]!.kills = 30; m.all[3]!.dealt = 3000; p.begin(m, 1.78); run(p, 3.2); expect(p.cup).toBe(1); expect(d.cup, 'of silver').toBe(1); expect(p.people.map((w) => w.f.id).slice(0, 2)).toEqual([1, 4]); expect(p.people.map((w) => w.honour).slice(0, 2)).toEqual(['captain', 'best']);
    const held = [...q.drawn.values()]; expect(held).toHaveLength(5); expect(held[0]!.id).toBe(''); expect(held.slice(1).map((h) => h.id)).toEqual(Array(4).fill('qasqyr')); expect(d.way.length).toBeGreaterThan(3);
  });
  it('lets them lift it over the head while everybody looks, and hold it before the breast behind the table', () => {
    const q = new Paper(), d = new Steps(), p = new Podium(q, d); p.begin(final(), 1.78); const high: [number, number][] = []; let t = 0; for (let i = 0; i < 60 * 14; i++) { p.frame(1 / 60); if (!p.shown) continue; p.draw(cam(), 1 / 60, 1.78); t = p.since; high.push([t, d.way.at(-1)!.z - p.stands[0]!.z]); }
    for (const [s, z] of high) if (s > UP && s < DOWN) expect(z, `${s} s`).toBeGreaterThan(74.5); expect(high[0]![1]).toBeLessThan(45); expect(high.at(-1)![1]).toBeLessThan(45); expect(p.state).toBe('after');
    const g = d.way.at(-1)!, s = p.stands[0]!; expect(Math.hypot(g.x - s.x, g.y - s.y), 'in the hands of the one in the middle').toBeLessThan(18);
  });
  it('has the whole goblet in the picture from its foot to its wheel as long as it is over the head, in every window and below the strip that says who has won', () => {
    for (const [aspect] of SHAPES) { const roof = aspect > 2 ? 0.69 : 0.8, d = new Steps(), p = new Podium(new Paper(), d), c = cam(); p.begin(final(), aspect); let most = 0; for (let i = 0; i < 60 * 10; i++) { p.frame(1 / 60); if (!p.shown) continue; p.draw(c, 1 / 60, aspect); if (p.since > DOWN) break; const g = d.way.at(-1)!; for (const [y, z] of [[0, HIGH], [12, 12], [-12, 12], [0, 0]] as const) { const o = g.point(0, y, z), [sx, sy] = seenAt(c, aspect, v3(o[0], o[1], o[2])); expect(Math.abs(sx), `${aspect} at ${p.since} s: side`).toBeLessThan(0.97); expect(sy, `${aspect} at ${p.since} s: above`).toBeLessThan(roof); expect(sy, `${aspect}: below`).toBeGreaterThan(-0.9); } const o = g.point(0, 0, 0), a = seenAt(c, aspect, v3(o[0], o[1], o[2])), w = g.point(0, 0, HIGH), b = seenAt(c, aspect, v3(w[0], w[1], w[2])); most = Math.max(most, b[1] - a[1]); } expect(most, `${aspect}: and large enough to be admired`).toBeGreaterThan(aspect > 1 ? 0.4 : 0.22); }
  });
  it('keeps the feet of all of them above their plates meanwhile', () => { for (const [aspect] of SHAPES) { const d = new Steps(), p = new Podium(new Paper(), d), c = cam(); p.begin(final(), aspect); for (let i = 0; i < 60 * 12; i++) { p.frame(1 / 60); if (!p.shown) continue; p.draw(c, 1 / 60, aspect); if (p.since < 4 || p.state !== 'row') continue; for (const s of p.stands) expect(seenAt(c, aspect, v3(s.x, s.y, s.z))[1], `${aspect} at ${p.since} s`).toBeGreaterThan(-0.68); } } });
  it('throws a handful when the winners come, and a second one when the goblet is up, in no other picture and in no other match', () => {
    const bursts = (m: Ending): number[] => { const p = new Podium(new Paper(), new Steps()), l: number[] = []; p.begin(m, 1.78); for (let i = 0; i < 60 * 14; i++) { p.frame(1 / 60); if (!p.shown) continue; p.draw(cam(), 1 / 60, 1.78); if (p.burst) l.push(p.since); } return l; };
    const cup = bursts(final()); expect(cup).toHaveLength(2); expect(cup[0]).toBeLessThan(0.1); expect(cup[1]).toBeGreaterThan(UP - 0.3); expect(cup[1]).toBeLessThan(UP + 0.3); expect(bursts(ending(36))).toHaveLength(1);
  });
  it('is like the end of every other match where the cup is not given away yet, or to somebody else, or where nobody plays for one', () => {
    for (const [why, m] of [['semi-final', final({ clash: { ...CLASH, stage: 1 } })], ['lost', final({ winner: 2 })], ['no cup', final({ clash: null })]] as const) { const q = new Paper(), d = new Steps(), p = new Podium(q, d); p.begin(m, 1.78); run(p, 4); expect(p.cup, why).toBeNull(); expect(d.cup, why).toBeNull(); expect(d.way, why).toHaveLength(0); expect([...q.drawn.values()].every((h) => h.id !== ''), why).toBe(true); expect(p.people.map((w) => w.honour), why).not.toContain('captain'); expect(p.people[0]!.honour, why).toBe('best'); }
  });
  it('leaves nothing of it for the next match', () => { const d = new Steps(), p = new Podium(new Paper(), d); p.begin(final(), 1.78); run(p, 4); p.clear(); expect(p.cup).toBeNull(); expect(d.cup).toBeNull(); d.way = []; p.begin(ending(36), 1.78); run(p, 4); expect(d.way).toHaveLength(0); });
});
