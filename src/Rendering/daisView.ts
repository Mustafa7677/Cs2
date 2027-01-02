/** Draws the steps on which the winners of a match stand, and the goblet of a cup in the hands of their captain. */
import type * as THREE from 'three';
import { euler, Xf } from '../Animation/xf.ts';
import type { Dais, Spot, Stand } from '../Client/podium.ts';
import { daisModel } from '../Models/dais.ts';
import { gobletModel, HIGH } from '../Models/goblet.ts';
import { forwardVec } from '../Physics/vec.ts';
import { kitGeometry, type LayerOf } from './meshBuffers.ts';
import { rawMesh, setXf } from './partMeshes.ts';
import type { GameRenderer } from './renderer.ts';

export class DaisView implements Dais {
  private g: GameRenderer; private layer: LayerOf; private mesh: THREE.Mesh | null = null; private mat: THREE.RawShaderMaterial | null = null; private depth: THREE.RawShaderMaterial | null = null; private goblet: THREE.Mesh | null = null; private shine: THREE.RawShaderMaterial | null = null;
  constructor(g: GameRenderer, layer: LayerOf) { this.g = g; this.layer = layer; }
  show([x, y, z, way]: Spot, l: readonly Stand[], side: number, ranked: boolean, cup: number | null): void {
    this.hide(); const d = forwardVec(0, way), feet = l.map((s) => ({ side: s.side, off: (s.x - x) * d.x + (s.y - y) * d.y, up: s.up })); this.mat ??= this.g.mats.objectMaterial(); this.depth ??= this.g.mats.depth({}, {});
    const m = (this.mesh = rawMesh(kitGeometry(daisModel(feet, side, ranked), this.layer), this.mat)); m.userData.cast = true; m.userData.depth = this.depth; setXf(m, new Xf().pos(x, y, z).rot(euler(0, 0, way - 90))); this.g.lightObject(this.mat, x - d.x * 30, y - d.y * 30, z + 14); this.g.dynamic.add(m);
    if (cup === null) return; this.shine ??= this.g.mats.objectMaterial(); const o = (this.goblet = rawMesh(kitGeometry(gobletModel(cup), this.layer), this.shine)); o.userData.cast = true; o.userData.depth = this.depth; o.visible = false; this.g.dynamic.add(o);
  }
  hold(at: Xf): void { const o = this.goblet; if (!o) return; o.visible = true; setXf(o, at); this.g.lightObject(this.shine!, at.x, at.y, at.z + HIGH / 2, true); }
  hide(): void { for (const m of [this.mesh, this.goblet]) if (m) { this.g.dynamic.remove(m); m.geometry.dispose(); } this.mesh = this.goblet = null; }
  dispose(): void { this.hide(); for (const m of [this.mat, this.depth, this.shine]) m?.dispose(); this.mat = this.depth = this.shine = null; }
}
