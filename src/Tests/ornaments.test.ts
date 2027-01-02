import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FINISHES } from '../Game/finery.ts';
import { covered, FINISH_LOOKS } from '../Models/finishes.ts';
import { Ornaments } from '../Rendering/ornaments.ts';

const LAYERS = ['gunmetal', 'bright', 'guncoat', ...Array.from({ length: 30 }, (_, i) => `x${i}`), 'polymer', 'plastic', 'gunwood'];
const setup = () => {
  const painted: string[] = [], o = new Ornaments(64, (n) => LAYERS.indexOf(n), (id, n) => { painted.push(`${id} ${n}`); return new Uint8Array(n * n * 4); });
  return { o, painted, m: { uniforms: { uFinish: { value: o.blank }, uFinishK: { value: new THREE.Vector2() }, uFinishM: { value: new THREE.Vector2() } } } as unknown as THREE.RawShaderMaterial };
};
const layers = (m: THREE.RawShaderMaterial): string[] => { const v = m.uniforms.uFinishM!.value as THREE.Vector2; return LAYERS.filter((_, i) => ((i < 32 ? v.x >> i : v.y >> (i - 32)) & 1) === 1); };

describe('the ornaments on the materials of weapons', () => {
  it('say how large they are, how rough, and which materials of that weapon they cover', () => {
    const { o, m } = setup(); o.put(m, 'qasqyr', 'kumis'); const k = m.uniforms.uFinishK!.value as THREE.Vector2; expect(1 / k.x).toBeCloseTo(FINISH_LOOKS.kumis!.size, 6); expect(k.y).toBe(FINISH_LOOKS.kumis!.rough); expect(layers(m).sort()).toEqual([...covered('qasqyr')].sort()); o.put(m, 'qanjar', 'kumis'); expect(layers(m)).toEqual(['bright']); o.put(m, 'tulki', 'kumis'); expect(layers(m)).toContain('gunmetal');
  });
  it('are painted once, when somebody wears them for the first time or shortly before', () => { const { o, m, painted } = setup(); o.prepare(['ot', 'ot', 'dala', 'nothing like this']); expect(painted).toEqual(['ot 64', 'dala 64']); o.put(m, 'qasqyr', 'ot'); o.put(m, 'tulki', 'dala'); o.put(m, 'tulki', 'ot'); expect(painted).toHaveLength(2); o.put(m, 'tulki', 'altyn'); expect(painted).toHaveLength(3); });
  it('go again from a weapon that wears none', () => { const { o, m } = setup(), k = m.uniforms.uFinishK!.value as THREE.Vector2; for (const none of [null, undefined, '', 'nothing like this']) { o.put(m, 'qasqyr', 'ot'); expect(k.x).toBeGreaterThan(0); o.put(m, 'qasqyr', none); expect(k.x).toBe(0); } });
  it('repeat without an end and have smaller pictures for far away', () => { const { o, m } = setup(); for (const { id } of FINISHES) { o.put(m, 'qasqyr', id); const t = m.uniforms.uFinish!.value as THREE.DataTexture; expect([t.wrapS, t.wrapT]).toEqual([THREE.RepeatWrapping, THREE.RepeatWrapping]); expect(t.generateMipmaps).toBe(true); expect(t.image.width).toBe(64); expect(t.version, 'goes to the graphics card').toBeGreaterThan(0); } });
});
