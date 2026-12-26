/**
 * Works out the light, the ways of the bots and the radar of a town drawn in the map editor, in the browser, with the same
 * code as tools/bake/bake.ts. Pages on GitHub cannot share memory between workers, so all of it runs here, in one worker:
 * the shared buffers of the baker are plain buffers then, and its jobs run one after another.
 * In: { layout }. Out: { say, share } while it works, then { done: bytes } or { error }.
 */
import { packBaked } from '../Maps/lightData.ts';
import { buildTown, sane } from './layout.ts';

const g = globalThis as unknown as { SharedArrayBuffer?: unknown }; if (typeof g.SharedArrayBuffer === 'undefined') g.SharedArrayBuffer = ArrayBuffer;
/** How much of the work each step is, from a town of the editor's size: the first pass over the trim is the longest. */
const SHARE: Record<string, number> = { tree: 0.02, navigation: 0.03, settle: 0.4, direct: 0.42, 'gather x13': 0.48, 'gather x17': 0.57, 'gather x70': 0.9, pvs: 0.95, radar: 0.96, throws: 1 };
const post = (m: unknown, t: Transferable[] = []): void => (self as unknown as { postMessage(m: unknown, t: Transferable[]): void }).postMessage(m, t);

self.onmessage = async (e: MessageEvent<{ layout: unknown }>) => {
  try {
    const [{ bakeLevel }, { lightWorker }] = await Promise.all([import('../../tools/bake/level.ts'), import('../../tools/bake/light.ts')]);
    const map = buildTown(sane(e.data.layout));
    const out = await bakeLevel(map, {
      draft: true,
      say: (s) => { const k = Object.keys(SHARE).find((q) => s.includes(q)); if (k) post({ say: s, share: SHARE[k] }); },
      start: (S) => { const run = lightWorker(S); return { run: async (job) => { run(job); }, stop: async () => {} }; },
    });
    const bytes = packBaked(out); post({ done: bytes, radar: { size: out.radar.size, upper: out.radar.upper } }, [bytes.buffer]);
  } catch (err) { post({ error: String((err as Error)?.message ?? err) }); }
};
