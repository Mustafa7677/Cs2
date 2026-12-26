/**
 * Precomputes a level: light, visibility, navigation and radar (the work itself is in tools/bake/level.ts).
 * Usage: node tools/bake/bake.ts [map ...] [--draft]
 * Output: public/maps/<id>.qmap (gzip). Deterministic for a given map.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { Worker } from 'node:worker_threads';
import { gzipSync } from 'node:zlib';
import { packBaked } from '../../src/Maps/lightData.ts';
import { loadMap, MAP_IDS } from '../../src/Maps/registry.ts';
import type { Job, Shared } from './constants.ts';
import { bakeLevel, type Crew } from './level.ts';

const args = process.argv.slice(2), draft = args.includes('--draft'), ids = args.filter((a) => !a.startsWith('--')), T0 = Date.now();
const say = (s: string): void => console.log(`${((Date.now() - T0) / 1000).toFixed(1).padStart(6)} s  ${s}`);

/** As many worker threads as there are cores, all on one copy of the shared data. */
function threads(shared: Shared): Crew {
  const workers = Array.from({ length: Math.max(1, cpus().length) }, () => new Worker(new URL('./worker.ts', import.meta.url), { workerData: shared }));
  return {
    run: (job: Job) => Promise.all(workers.map((w) => new Promise<void>((ok, no) => { w.once('message', () => { w.removeListener('error', no); ok(); }); w.once('error', no); w.postMessage(job); }))).then(() => undefined),
    stop: () => Promise.all(workers.map((w) => w.terminate())).then(() => undefined),
  };
}

for (const id of ids.length ? ids : MAP_IDS) {
  const out = await bakeLevel(loadMap(id), { draft, start: threads, say });
  const file = gzipSync(packBaked(out), { level: 9 }); mkdirSync('public/maps', { recursive: true }); writeFileSync(`public/maps/${id}.qmap`, file); say(`public/maps/${id}.qmap  ${(file.length / 1048576).toFixed(2)} MB`);
}
