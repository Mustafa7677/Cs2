/** Draws the steps on which the winners of a match stand. */
import type * as THREE from 'three';
import { euler, Xf } from '../Animation/xf.ts';
import type { Dais, Spot, Stand } from '../Client/podium.ts';
import { daisModel } from '../Models/dais.ts';
import { forwardVec } from '../Physics/vec.ts';
import { kitGeometry, type LayerOf } from './meshBuffers.ts';
import { rawMesh, setXf } from './partMeshes.ts';
import type { GameRenderer } from './renderer.ts';

export class DaisView implements Dais {
  private g: GameRenderer; private layer: LayerOf; private mesh: THREE.Mesh | null = null; private mat: THREE.RawShaderMaterial | null = null; private depth: THREE.RawShaderMaterial | null = null;
  constructor(g: GameRenderer, layer: LayerOf) { this.g = g; this.layer = layer; }
  show([x, y, z, way]: Spot, l: readonly Stand[], side: number, ranked: boolean): void {
    this.hide(); const d = forwardVec(0, way), feet = l.map((s) => ({ side: s.side, off: (s.x - x) * d.x + (s.y - y) * d.y, up: s.up })); this.mat ??= this.g.mats.objectMaterial(); this.depth ??= this.g.mats.depth({}, {});
    const m = (this.mesh = rawMesh(kitGeometry(daisModel(feet, side, ranked), this.layer), this.mat)); m.userData.cast = true; m.userData.depth = this.depth; setXf(m, new Xf().pos(x, y, z).rot(euler(0, 0, way - 90))); this.g.lightObject(this.mat, x - d.x * 30, y - d.y * 30, z + 14); this.g.dynamic.add(m);
  }
  hide(): void { if (!this.mesh) return; this.g.dynamic.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; }
  dispose(): void { this.hide(); this.mat?.dispose(); this.depth?.dispose(); this.mat = this.depth = null; }
}
