/** Ornaments on weapons: each becomes a texture when somebody wears it for the first time, and is put on the material of what wears it. */
import * as THREE from 'three';
import { covered, FINISH_LOOKS, finishPixels } from '../Models/finishes.ts';

const texture = (data: Uint8Array<ArrayBuffer>, n: number): THREE.DataTexture => { const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType); Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: n > 1, anisotropy: 4, needsUpdate: true }); return t; };

export class Ornaments {
  /** What a material without an ornament looks at. */ readonly blank = texture(new Uint8Array(4), 1);
  private made = new Map<string, THREE.DataTexture>(); private masks = new Map<string, THREE.Vector2>(); private size: number; private layer: (name: string) => number; private paint: typeof finishPixels;
  /** `size`: points along one side of an ornament. */
  constructor(size: number, layer: (name: string) => number, paint = finishPixels) { this.size = size; this.layer = layer; this.paint = paint; }
  private of(id: string): THREE.DataTexture { let t = this.made.get(id); if (!t) this.made.set(id, (t = texture(this.paint(id, this.size), this.size))); return t; }
  /** Makes these now, so that nothing has to wait for them later. */
  prepare(ids: Iterable<string>): void { for (const id of ids) if (FINISH_LOOKS[id]) this.of(id); }
  /** The materials of a weapon that are painted over, as bits. */
  private mask(gun: string): THREE.Vector2 { let m = this.masks.get(gun); if (!m) { m = new THREE.Vector2(); for (const name of covered(gun)) { const l = this.layer(name); if (l < 32) m.x |= 1 << l; else m.y |= 1 << (l - 32); } this.masks.set(gun, m); } return m; }
  /** Puts an ornament on the material of a weapon, or takes it away. */
  put(m: THREE.RawShaderMaterial, gun: string, id: string | null | undefined): void {
    const f = id ? FINISH_LOOKS[id] : undefined, u = m.uniforms, k = u.uFinishK!.value as THREE.Vector2; if (!f) { k.x = 0; return; } k.set(1 / f.size, f.rough); u.uFinish!.value = this.of(id!); u.uFinishM!.value = this.mask(gun);
  }
  dispose(): void { this.blank.dispose(); for (const t of this.made.values()) t.dispose(); this.made.clear(); }
}
