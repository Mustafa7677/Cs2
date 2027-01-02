/** Draws what comes up in the exercises for the aim: discs on poles, which turn to the player and fly off when they are hit, and the lure on its way. */
import * as THREE from 'three';
import { axisAngle, basis, qmul, Xf } from '../Animation/xf.ts';
import type { Drill, Target } from '../Game/drill.ts';
import { discModel, lureModel, poleModel, SHOULDER, wingModel } from '../Models/mark.ts';
import type { MeshKit } from '../Models/meshKit.ts';
import { DEG, saturate, v3, type V3 } from '../Physics/vec.ts';
import { kitGeometry, type LayerOf } from './meshBuffers.ts';
import { rawMesh, setXf } from './partMeshes.ts';
import type { GameRenderer } from './renderer.ts';

/** Seconds in which a disc turns to the player, in which its pole goes away, and for which a disc that was hit is seen in the air. */
const TURN = 0.05, SINK = 0.16, AIR = 0.9, FALL = 800;
/** A disc that is there or was there. */
interface Item { disc: THREE.Mesh; pole: THREE.Mesh; mat: THREE.RawShaderMaterial; /** It stands at this place now. */ at: V3 | null; deep: number; /** Seconds since it came or went. */ t: number; here: boolean; /** Where a disc flies that was hit, and how it turns. */ v: V3 | null; spin: V3 }

export class DrillView {
  private g: GameRenderer; private layer: LayerOf; private geo = new Map<string, THREE.BufferGeometry>(); private depth: THREE.RawShaderMaterial | null = null; private items: Item[] = []; private lure: { body: THREE.Mesh; wings: [THREE.Mesh, THREE.Mesh]; mat: THREE.RawShaderMaterial } | null = null; private d: Drill | null = null; private a = v3(); private b = v3(); private t = 0;
  constructor(g: GameRenderer, layer: LayerOf) { this.g = g; this.layer = layer; }
  private kit(key: string, make: () => MeshKit): THREE.BufferGeometry { let x = this.geo.get(key); if (!x) this.geo.set(key, (x = kitGeometry(make(), this.layer))); return x; }
  private mesh(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh { const m = rawMesh(geo, mat); this.depth ??= this.g.mats.depth({}, {}); m.userData.cast = true; m.userData.depth = this.depth; m.frustumCulled = true; m.visible = false; this.g.dynamic.add(m); return m; }
  /** What is played from now on; null for anything else than an exercise. */
  show(d: Drill | null): void {
    this.d = d; this.clear(); if (!d) return; while (this.items.length < d.targets.length) { const mat = this.g.mats.objectMaterial(), geo = this.kit('disc 8', () => discModel(8)); this.items.push({ disc: this.mesh(geo, mat), pole: this.mesh(geo, mat), mat, at: null, deep: 0, t: 0, here: false, v: null, spin: v3() }); }
    if (!this.lure) { const mat = this.g.mats.objectMaterial(); this.lure = { body: this.mesh(this.kit('lure', lureModel), mat), wings: [this.mesh(this.kit('left', () => wingModel(1)), mat), this.mesh(this.kit('right', () => wingModel(-1)), mat)], mat }; }
  }
  /** Nothing of it is seen any more. */
  clear(): void { for (const i of this.items) { i.at = i.v = null; i.here = false; i.disc.visible = i.pole.visible = false; } const l = this.lure; if (l) for (const m of [l.body, ...l.wings]) m.visible = false; }
  /** A bullet has brought down a target at this point of it. */
  hit(id: number, p: V3): void { const n = this.d?.targets.findIndex((t) => t.id === id) ?? -1, i = this.items[n], e = this.d?.player.pos; if (!i?.at || !e) return; const a = i.at, l = Math.hypot(a.x - e.x, a.y - e.y) || 1, x = (a.x - e.x) / l, y = (a.y - e.y) / l, side = (p.x - a.x) * -y + (p.y - a.y) * x, up = p.z - a.z; i.v = v3(x * 190 - y * side * -6, y * 190 + x * side * -6, 130 + up * 5); i.spin = v3(side * 90, -500 - up * 60, side * 40); }
  /** After every tick. */
  tick(): void { const d = this.d; if (!d) return; const x = d.targets[0]; if (x && d.def.what === 'lure') { this.a = x.t < 0.02 ? { ...x.pos } : this.b; this.b = { ...x.pos }; } }
  private come(i: Item, x: Target): void { const r = x.r, h = Math.round((x.pos.z - x.foot!.z) * 2) / 2; i.at = { ...x.pos }; i.deep = h; i.t = 0; i.here = true; i.v = null; i.disc.geometry = this.kit(`disc ${r}`, () => discModel(r)); i.pole.geometry = this.kit(`pole ${r} ${h}`, () => poleModel(h, r)); this.g.lightObject(i.mat, x.pos.x, x.pos.y, x.pos.z); }
  /** `alpha`: place of the picture between the last two ticks; `dt`: seconds since the last one. */
  update(alpha: number, dt: number): void {
    const { d } = this; if (!d) return; this.t += dt; const e = d.player.pos;
    d.targets.forEach((x, n) => {
      const i = this.items[n]!; if (x.up && x.foot) { if (!i.here || i.at!.x !== x.pos.x || i.at!.y !== x.pos.y || i.at!.z !== x.pos.z) this.come(i, x); } else if (i.here) { i.here = false; i.t = 0; } i.t += dt; if (!i.at || (!i.here && i.t > (i.v ? AIR : SINK))) { i.at = null; i.disc.visible = i.pole.visible = false; return; }
      const a = i.at, face = Math.atan2(e.y - a.y, e.x - a.x) / DEG, yaw = axisAngle(0, 0, 1, face), sunk = i.here ? 0 : saturate(i.t / SINK); i.pole.visible = sunk < 1; i.disc.visible = true; setXf(i.pole, AT.pos(a.x, a.y, a.z - sunk * (i.deep + x.r)).rot(yaw));
      if (i.v) { const { t } = i; setXf(i.disc, AT.pos(a.x + i.v.x * t, a.y + i.v.y * t, a.z + i.v.z * t - (FALL * t * t) / 2).rot(qmul(yaw, qmul(axisAngle(0, 1, 0, i.spin.y * t), axisAngle(0, 0, 1, i.spin.x * t))))); } else setXf(i.disc, AT.pos(a.x, a.y, a.z - sunk * i.deep).rot(qmul(yaw, axisAngle(0, 0, 1, i.here ? 90 * (1 - saturate(i.t / TURN)) : 90 * sunk))));
    });
    const l = this.lure!, x = d.targets[0]!, on = d.def.what === 'lure' && x.up; for (const m of [l.body, ...l.wings]) m.visible = on; if (on) this.fly(alpha);
  }
  /** It leans into its way like a bird in a turn, its back to the player, and beats its wings. */
  private fly(alpha: number): void {
    const { a, b } = this, l = this.lure!, e = this.d!.player.pos, p = v3(a.x + (b.x - a.x) * alpha, a.y + (b.y - a.y) * alpha, a.z + (b.z - a.z) * alpha), v = [b.x - a.x, b.y - a.y, b.z - a.z] as const, still = Math.hypot(...v) < 1e-4, back = [e.x - p.x, e.y - p.y, e.z + 90 - p.z] as const, far = Math.hypot(...back), head = still ? ([-back[1], back[0], 0] as const) : v, k = (head[0] * back[0] + head[1] * back[1] + head[2] * back[2]) / (far * far);
    const q = basis([head[0] - back[0] * k, head[1] - back[1] * k, head[2] - back[2] * k], back), beat = Math.sin(this.t * 15) * 24 + 6; BODY.pos(p.x, p.y, p.z).rot(q); const size = this.d!.r / this.d!.def.r; setXf(l.body, BODY, size); this.g.lightObject(l.mat, p.x, p.y, p.z); for (const [n, s] of [[0, 1], [1, -1]] as const) setXf(l.wings[n], AT.mul(BODY, WING.pos(SHOULDER.x * size, SHOULDER.y * s * size, SHOULDER.z * size).rot(axisAngle(1, 0, 0, beat * s))), size);
  }
  dispose(): void { this.clear(); for (const i of this.items) { this.g.dynamic.remove(i.disc, i.pole); i.mat.dispose(); } const l = this.lure; if (l) { this.g.dynamic.remove(l.body, ...l.wings); l.mat.dispose(); } for (const x of this.geo.values()) x.dispose(); this.depth?.dispose(); this.items = []; this.lure = null; this.depth = null; this.geo.clear(); }
}
const AT = new Xf(), BODY = new Xf(), WING = new Xf();
