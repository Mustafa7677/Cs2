import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { PostChain, type Pass } from '../Rendering/post.ts';

const shared = Object.fromEntries(['uShadowMap', 'uShadowMat', 'uInvVP', 'uCam', 'uSunDir', 'uSunCol', 'uTime'].map((k) => [k, { value: null }]));
const chain = (): PostChain => new PostChain(1200, 460, { ao: true, shafts: true, bloom: true, fxaa: true }, shared, new THREE.Texture());

/** Every picture that the chain owns at this moment. */
const owned = (c: PostChain): THREE.WebGLRenderTarget[] => Object.values(c).flatMap((v) => (Array.isArray(v) ? v : [v])).filter((v): v is THREE.WebGLRenderTarget => v instanceof THREE.WebGLRenderTarget);

describe('the last passes over the picture', () => {
  it('keep their programs when the size of the picture changes, for making them anew takes longer than a frame', () => {
    const c = chain(), passes = Object.values((c as unknown as { p: Record<string, Pass> }).p), gone = vi.fn(), old = c.hdr, freed = vi.fn(); for (const p of passes) p.mat.addEventListener('dispose', gone); old.addEventListener('dispose', freed); c.fx.hurt = 0.5; c.grade.exposure = 1.3;
    c.resize(900, 345); expect(gone).not.toHaveBeenCalled(); expect(freed).toHaveBeenCalledTimes(1); expect(Object.values((c as unknown as { p: Record<string, Pass> }).p)).toEqual(passes); expect([c.w, c.h, c.hdr.width, c.hdr.height]).toEqual([900, 345, 900, 345]); expect(c.fx.hurt).toBe(0.5); expect(c.grade.exposure).toBe(1.3);
  });
  it('leave no picture of the old size behind on the graphics card', () => {
    const c = chain(), old = owned(c), freed = new Set<THREE.WebGLRenderTarget>(); for (const t of old) t.addEventListener('dispose', () => freed.add(t)); expect(old.length).toBeGreaterThan(14); c.resize(900, 345); const now = new Set(owned(c)), lost = old.filter((t) => !freed.has(t) && !now.has(t)); expect(lost.length).toBe(0);
    const last = owned(c), back = new Set<THREE.WebGLRenderTarget>(); for (const t of last) t.addEventListener('dispose', () => back.add(t)); c.dispose(); expect(last.filter((t) => !back.has(t)).length).toBe(0);
  });
  it('keep the small picture of light and shade small: a sixty-fourth of the points', () => { const c = chain(), base = (c as unknown as { base: THREE.WebGLRenderTarget[] }).base; for (const t of base) { expect(t.width * t.height).toBeLessThanOrEqual((1200 * 460) / 62); expect(t.texture.format).toBe(THREE.RGFormat); } });
  it('give everything back in the end', () => { const c = chain(), freed = vi.fn(); c.resize(800, 300); c.hdr.addEventListener('dispose', freed); c.dispose(); expect(freed).toHaveBeenCalledTimes(1); });
});
