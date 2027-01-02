/**
 * Places for rounds that begin with a bomb that ticks already: where it may stand, from where the attackers keep it, and where
 * the defenders come from: out of sight, on different ways, about as far from it everywhere.
 */
import type { MapData } from '../Maps/types.ts';
import { MASK } from '../Physics/surfaces.ts';
import { DEG, v3, type V3 } from '../Physics/vec.ts';
import type { CollisionWorld } from '../Physics/world.ts';
import { groundOf, otherSite, SITE_IDS, type Lane, type Post, type SiteId } from './ground.ts';
import type { NavMesh } from './navmesh.ts';

/** x, y, z and the direction in which one looks. */
export type Row = readonly number[];
/** For a site: where the bomb may stand, from where it is kept, and groups of places from which others come, each on another way. */
export interface Outposts { bombs: Row[]; holds: Row[]; ways: Row[][] }

/** So far from the bomb the defenders begin, along their way, HU: at least, at most and best, and up to which way from it nobody may see them; first as in most towns, then as where a small one has no room for that. */
const FAR = [[1000, 1750, 1250, 950], [620, 1000, 900, 600], [620, 1000, 900, 420]] as const;
/** So many at one place, so far apart and so near to each other; so many places for those who keep the bomb, and for the bomb. */
const GROUP = 4, APART = 62, ROUND = 260, HOLDS = 7, BOMBS = 3;
/** Nobody keeps the bomb from farther away than that, along the way. */
const NEAR = 950;
const flat = (a: V3, b: V3): number => Math.hypot(a.x - b.x, a.y - b.y), eye = (p: V3, h = 60): V3 => v3(p.x, p.y, p.z + h), yaw = (a: V3, b: V3): number => Math.atan2(b.y - a.y, b.x - a.x) / DEG, tenth = (n: number): number => Math.round(n * 10) / 10, row = (p: V3, way: number): Row => [tenth(p.x), tenth(p.y), Math.round(p.z * 100) / 100, Math.round(way)];

interface Crowd { at: V3; rows: Row[]; ps: V3[] }
function outpostsOf(map: MapData, n: NavMesh, w: CollisionWorld, site: SiteId): Outposts {
  const g = groundOf(map, n, w), box = map.sites.find((s) => s.id === site)!, mid = v3((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, box.z0), k = site === 'A' ? 'a' as const : 'b' as const, o = otherSite(site) === 'A' ? 'a' as const : 'b' as const, free = (p: V3): boolean => !w.overlaps(v3(p.x, p.y, p.z + 36.05), 16.5, 16.5, 36, MASK.PLAYER);
  // areas are laid over narrow things too, from which somebody falls, and under the slopes that lie over steps
  const down = (p: V3): V3 => { const t = w.sweep(v3(p.x, p.y, p.z + 40), v3(p.x, p.y, p.z - 160), 16, 16, 36, MASK.PLAYER); return t.startSolid || t.fraction >= 1 ? p : v3(p.x, p.y, t.end.z - 36); };
  const bombs: V3[] = []; for (const p of [...g.places[site]].sort((a, b) => flat(a, mid) - flat(b, mid))) if (bombs.length < BOMBS && free(p) && bombs.every((q) => flat(p, q) > 130)) bombs.push(p); if (!bombs.length) bombs.push(g.places[site][0] ?? mid);
  const from = n.distances(bombs[0]!), way = (p: V3): number => { const a = n.find(p); return a ? from[a.id]! : Infinity; }, posts = g.posts.filter((q) => q[k] < NEAR && q[k] < q[o]).map((q) => ({ ...q, p: down(q.p) })).filter((q) => free(q.p)), lanes = [...g.guards[site], ...g.lanes[site]], groups: Crowd[] = [], walk = (p: V3): number => (n.path(p, bombs[0]!) ?? []).reduce((s, q, i, l) => s + flat(q, i ? l[i - 1]! : p), 0);
  // ---- from where the defenders come
  const meet = (l: Lane, [least, most, best, near0]: (typeof FAR)[number]): void => {
    const watch = [...posts.filter((q) => q[k] < near0).map((q) => eye(q.p)), ...bombs.flatMap((p) => [eye(p, 30), eye(p)])], sees = (p: V3): number => watch.filter((e) => w.visible(e, eye(p))).length, found: (Crowd & { k: number })[] = [];
    for (let i = l.way.length - 1; i >= 0; i--) {
      const p = l.way[i]!, len = way(p); if (len < least || len > most) continue; const near = n.areas.filter((a) => !a.crouch && flat(n.center(a), p) < ROUND + 200).flatMap((a) => { const nx = Math.max(1, Math.floor((a.x1 - a.x0) / 52)), ny = Math.max(1, Math.floor((a.y1 - a.y0) / 52)); return Array.from({ length: nx * ny }, (_, j) => { const x = a.x0 + ((a.x1 - a.x0) * ((j % nx) + 0.5)) / nx, y = a.y0 + ((a.y1 - a.y0) * (Math.floor(j / nx) + 0.5)) / ny; return down(v3(x, y, n.height(a, x, y))); }); }).filter((q) => flat(q, p) < ROUND && Math.abs(q.z - p.z) < 60 && Math.abs(way(q) - len) < 330 && way(q) > least - 90 && free(q) && !sees(q)).sort((a, b) => flat(a, p) - flat(b, p));
      const ps: V3[] = []; for (const q of near) if (ps.length < GROUP && ps.every((x) => flat(x, q) > APART) && walk(q) > least - 150) ps.push(q); if (ps.length < GROUP) continue; const ahead = l.way[Math.min(l.way.length - 1, i + 5)]!; found.push({ at: p, ps, rows: ps.map((q) => row(q, yaw(q, flat(q, ahead) > 60 ? ahead : bombs[0]!))), k: Math.abs(len - best) + sees(p) * 60 });
    }
    const one = found.sort((a, b) => a.k - b.k).find((x) => groups.every((y) => flat(x.at, y.at) > best * 0.42)); if (one) groups.push(one);
  };
  for (const far of FAR) for (const l of lanes) if (groups.length < (far === FAR[0] ? 4 : 2)) meet(l, far);
  // ---- from where the others keep it: not in sight of anybody who comes, each with another view
  const lid = bombs.map((p) => eye(p, 9)), gates = lanes.map((l) => l.gate), starts = groups.flatMap((x) => x.ps), rate = (q: Post): number => lid.filter((b) => flat(b, q.p) < 1200 && w.visible(eye(q.p), b)).length * 0.5 + Math.min(3, gates.filter((x) => flat(x, q.p) > 200 && flat(x, q.p) < 1500 && w.visible(eye(q.p), eye(x, 56))).length) * 0.5 + q.spot.cover - q[k] / 1400 - (flat(q.p, bombs[0]!) < 150 ? 1 : 0);
  const holds: Row[] = [], taken: V3[] = []; for (const q of posts.filter((x) => starts.every((s) => !w.visible(eye(x.p), eye(s)))).sort((a, b) => rate(b) - rate(a))) { if (holds.length >= HOLDS) break; if (taken.some((t) => flat(t, q.p) < 170)) continue; const to = gates.filter((x) => flat(x, q.p) > 200 && w.visible(eye(q.p), eye(x, 56))).sort((a, b) => flat(a, q.p) - flat(b, q.p))[taken.length % 2] ?? null; taken.push(q.p); holds.push(row(q.p, to ? yaw(q.p, to) : q.spot.yaw)); }
  const home = map.spawns.filter((s) => s.team === 2).map((s) => row(s.pos, s.yaw)); return { bombs: bombs.map((p) => row(p, yaw(p, mid))), holds: holds.length ? holds : bombs.map((p) => row(p, yaw(p, mid))), ways: groups.length ? groups.map((x) => x.rows) : [home] };
}
/** Of both sites. */
export const outposts = (map: MapData, n: NavMesh, w: CollisionWorld): Record<SiteId, Outposts> => Object.fromEntries(SITE_IDS.map((id) => [id, outpostsOf(map, n, w, id)])) as Record<SiteId, Outposts>;
