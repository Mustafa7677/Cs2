/** A weapon by itself before the camera, for the page on which its ornament is chosen. */
import * as THREE from 'three';
import { euler, Xf } from '../Animation/xf.ts';
import { weaponModel } from '../Models/weapons/index.ts';
import { DEG, forwardVec } from '../Physics/vec.ts';
import { PartMeshes, rawMesh } from '../Rendering/partMeshes.ts';
import type { CameraState, GameRenderer } from '../Rendering/renderer.ts';
import type { ViewRig } from '../Rendering/viewRig.ts';

/** What is shown, how it is turned (degrees; 0: the muzzle to the right, its right side to the camera), and where on the screen, in shares of it from the upper left corner. */
export interface Stand { gun: string; finish: string | null; yaw: number; pitch: number; x: number; y: number; w: number; h: number }
/** Angle of the lens; the weapon fills so much of its place; the smallest height for which there has to be room, units. */
const LENS = 30, FILL = 0.86, LOW = 9;
/** Parts that are only seen while the hands work. */
const HIDDEN = new Set(['shell', 'flash', 'round']);
/** How far before the camera the light is taken, HU. */
const LIGHT = 70;
/** Darkens the town behind the weapon: it lies between the town and the nearest slice of depth, which belongs to what the hands hold. */
const DIM = { vs: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,-.915,1.); }', fs: 'precision highp float; layout(location=0) out vec4 o; void main(){ o=vec4(0.,0.,0.,.86); }' };

/** Half of its length and height, and its middle. */
export function boundsOf(id: string): { long: number; high: number; x: number; z: number } {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [name, { kit: { pos } }] of weaponModel(id).parts) { if (HIDDEN.has(name)) continue; for (let i = 0; i < pos.length; i += 3) { x0 = Math.min(x0, pos[i]!); x1 = Math.max(x1, pos[i]!); z0 = Math.min(z0, pos[i + 2]!); z1 = Math.max(z1, pos[i + 2]!); } }
  return { long: (x1 - x0) / 2, high: (z1 - z0) / 2, x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
}
/** Where the middle of a weapon has to be so that it fits into its place: before the camera, to the left and up, units. */
export function placeFor(b: { long: number; high: number }, s: Pick<Stand, 'x' | 'y' | 'w' | 'h'>, aspect: number): { far: number; left: number; up: number } {
  const half = Math.tan((LENS / 2) * DEG), far = b.long * 0.3 + Math.max(b.long / (half * aspect * s.w * FILL), Math.max(LOW / 2, b.high) / (half * s.h * FILL)); return { far, left: -(s.x + s.w / 2 - 0.5) * 2 * half * aspect * far, up: -(s.y + s.h / 2 - 0.5) * 2 * half * far };
}

export class Showcase {
  private g: GameRenderer; private rig: ViewRig; private mat; private dusk: THREE.Mesh; private gun: PartMeshes | null = null; private id = ''; private b = { long: 1, high: 1, x: 0, z: 0 };
  constructor(g: GameRenderer, rig: ViewRig) { this.g = g; this.rig = rig; this.mat = g.mats.objectMaterial({ VIEWMODEL: 1, NO_FOG: 1 });
    const all = new THREE.BufferGeometry(), m = Object.assign(g.mats.make(DIM.vs, DIM.fs, {}, {}), { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); all.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.dusk = rawMesh(all, m); this.dusk.renderOrder = 1000;
  }
  /** Puts the weapon before the camera; the hands of the player are not there meanwhile. */
  draw(cam: CameraState, dt: number, mid: number, s: Stand): void {
    const { g, rig } = this; if (s.gun !== this.id) { this.clear(); this.id = s.gun; this.b = boundsOf(s.gun); this.gun = new PartMeshes(rig.shape(s.gun), this.mat); g.viewScene.add(this.gun.group); g.scene.add(this.dusk); } g.mats.ornaments.put(this.mat, s.gun, s.finish);
    const { b } = this, p = placeFor(b, s, g.aspect), d = forwardVec(cam.pitch, cam.yaw); g.lightObject(this.mat, cam.x + d.x * LIGHT, cam.y + d.y * LIGHT, cam.z + d.z * LIGHT);
    EYE.pos(cam.x, cam.y, cam.z).rot(euler(0, cam.pitch, cam.yaw)); TURN.pos(p.far, p.left, p.up).rot(euler(0, s.pitch, s.yaw - 90)); SELF.pos(-b.x, 0, -b.z).rot([0, 0, 0, 1]); AT.mul(HALF.mul(EYE, TURN), SELF); for (const name of this.gun!.meshes.keys()) this.gun!.place(name, AT, !HIDDEN.has(name));
    // the eye stays used to the town as it is; where it has not seen that yet, it sees it once
    const { post } = g; this.dusk.visible = post.hold = !post.fresh; rig.group.visible = false; g.render({ ...cam, viewFov: LENS }, dt, true, mid); rig.group.visible = true; post.hold = false;
  }
  clear(): void { if (!this.gun) return; this.g.viewScene.remove(this.gun.group); this.g.scene.remove(this.dusk); this.gun = null; this.id = ''; }
}
const EYE = new Xf(), TURN = new Xf(), SELF = new Xf(), HALF = new Xf(), AT = new Xf();
