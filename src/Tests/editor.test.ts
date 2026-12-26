import { describe, expect, it } from 'vitest';
import { NavMesh } from '../Bots/navmesh.ts';
import { at, buildTown, cellMid, check, decode, encode, KIND, LEVEL, rects, reach, sane, starter, type Layout } from '../Editor/layout.ts';
import { packBaked, unpackBaked } from '../Maps/lightData.ts';
import { TEAM } from '../Maps/types.ts';
import { MASK } from '../Physics/surfaces.ts';
import { v3 } from '../Physics/vec.ts';
import { CollisionWorld } from '../Physics/world.ts';
import { bakeLevel } from '../../tools/bake/level.ts';
import { lightWorker } from '../../tools/bake/light.ts';

const copy = (L: Layout): Layout => JSON.parse(JSON.stringify(L)) as Layout;

describe('the map editor', () => {
  it('starts from a town that can be played at once', () => { expect(check(starter())).toEqual([]); });

  it('builds the town with walls, houses, both sites and room for ten on each side', () => {
    const L = starter(), map = buildTown(L), world = new CollisionWorld(map.brushes);
    expect(map.faces.length).toBeGreaterThan(500); expect(map.sites.map((s) => s.id).sort()).toEqual(['A', 'B']);
    for (const team of [TEAM.ATT, TEAM.DEF]) {
      const all = map.spawns.filter((s) => s.team === team); expect(all.length).toBeGreaterThanOrEqual(10);
      for (const { pos: p } of all) expect(world.overlaps(v3(p.x, p.y, p.z + 37), 16, 16, 36, MASK.PLAYER), `${team} ${p.x},${p.y}`).toBe(false);
    }
    // a raised square stands a level higher than the street below it
    const [x, y] = cellMid(L, 12, 6), down = world.sweep(v3(x, y, 400), v3(x, y, -200), 16, 16, 0, MASK.PLAYER);
    expect(400 - down.fraction * 600).toBeCloseTo(LEVEL, -1);
  });

  it('builds the same town twice, so that its light is found again', () => {
    const a = buildTown(starter()), b = buildTown(starter()); expect(a.meta.id).toBe(b.meta.id); expect(a.faces.length).toBe(b.faces.length); expect(a.props.map((p) => p.type)).toEqual(b.props.map((p) => p.type));
  });

  it('says when a site cannot be reached, and where', () => {
    const L = copy(starter()); for (let j = 9; j <= 14; j++) for (const i of [17, 18]) L.kind[at(L, i, j)] = KIND.HOUSE; for (let i = 14; i <= 16; i++) L.kind[at(L, i, 11)] = KIND.HOUSE;
    for (let i = 15; i <= 21; i++) L.kind[at(L, i, 3)] = KIND.HOUSE; for (let i = 15; i <= 21; i++) L.kind[at(L, i, 2)] = KIND.HOUSE;
    const p = check(L).map((q) => q.kk); expect(p.some((t) => t.includes('A алаңына жете алмайды'))).toBe(true);
  });

  it('lets one jump down off a ledge but not climb up without stairs', () => {
    const L = copy(starter()), up = reach(L, [12, 12]), down = reach(L, [12, 6]);
    expect(up[at(L, 12, 6)]).toBeGreaterThan(0);          // up the stairs from the middle
    expect(down[at(L, 12, 2)]).toBeGreaterThan(0);        // down off the square to the defenders
    L.kind[at(L, 12, 9)] = KIND.STREET; L.level[at(L, 12, 9)] = 0; expect(reach(L, [12, 12])[at(L, 12, 6)]).toBe(-1);
  });

  it('refuses stairs that do not lead from one level to the next', () => {
    const L = copy(starter()); L.dir[at(L, 12, 9)] = 3; expect(check(L).some((q) => q.kk.startsWith('Баспалдақ'))).toBe(true);
  });

  it('needs room for the spawns', () => {
    const L = copy(starter()); L.kind[at(L, 11, 17)] = KIND.HOUSE; expect(check(L).some((q) => q.kk.includes('Шабуылдаушылардың'))).toBe(true);
  });

  it('warns when the defenders come to a site after the attackers', () => {
    const L = copy(starter()); L.def = [12, 3]; L.att = [12, 16]; const s = { ...L, siteA: [16, 13, 18, 14] as Layout['siteA'] };
    expect(check(s).some((q) => q.soft && q.kk.includes('A алаңына'))).toBe(true);
  });

  it('covers every cell by exactly one rectangle', () => {
    const L = starter(), seen = new Uint8Array(L.w * L.h);
    for (const r of rects(L, (k) => String(L.kind[k]) + L.level[k])) for (let j = r.j0; j <= r.j1; j++) for (let i = r.i0; i <= r.i1; i++) { expect(seen[at(L, i, j)]).toBe(0); seen[at(L, i, j)] = 1; expect(String(L.kind[at(L, i, j)]) + L.level[at(L, i, j)]).toBe(r.key); }
    expect(seen.every((x) => x === 1)).toBe(true);
  });

  it('passes a town on as a short code, and refuses one that was tampered with', async () => {
    const L = starter(), code = await encode(L); expect(code.length).toBeLessThan(800); expect(await decode(code)).toEqual(L);
    await expect(decode('XX' + code.slice(2))).rejects.toThrow();
    expect(() => sane({ ...L, w: 500 })).toThrow(); expect(() => sane({ ...L, kind: L.kind.map(() => 9) })).toThrow(); expect(() => sane({ ...L, att: ['x', 1] })).toThrow(); expect(() => sane(null)).toThrow();
  });

  it('bakes the town in one worker, as a browser does, and its bots find the way to both sites', async () => {
    const real = globalThis.SharedArrayBuffer; (globalThis as { SharedArrayBuffer: unknown }).SharedArrayBuffer = ArrayBuffer;
    try {
      const L = starter(), map = buildTown(L);
      const out = await bakeLevel(map, { draft: true, say: () => {}, start: (S) => { const run = lightWorker(S); return { run: async (j) => { run(j); }, stop: async () => {} }; } });
      const baked = unpackBaked(packBaked(out)), nav = NavMesh.fromFile(baked.nav!);
      expect(baked.lmW * baked.lmH).toBeGreaterThan(1000); expect(baked.radar.size).toBe(512);
      for (const team of [TEAM.ATT, TEAM.DEF]) { const from = map.spawns.find((s) => s.team === team)!.pos; for (const s of map.sites) expect(nav.path(from, v3((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, s.z0 + 20)), `${team} to ${s.id}`).not.toBeNull(); }
    } finally { (globalThis as { SharedArrayBuffer: unknown }).SharedArrayBuffer = real; }
  }, 600_000);
});
