/** Sculpts the organic models once and stores them as files: node tools/bake/models.ts [arms] [people]. Every mesh is made by a thread of its own. */
import { gzipSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { DETAIL, HEADS, type Detail } from '../../src/Models/detail.ts';
import { armWeights, sculptArm } from '../../src/Models/hand.ts';
import { packModel, SkinBuilder, skinToFile, type ModelFile, type PartRange } from '../../src/Models/modelFile.ts';
import { sculptPerson } from '../../src/Models/person.ts';
import type { Look } from '../../src/Models/wear.ts';
import { withoutHidden } from './hidden.ts';
import { shadeOf } from './shade.ts';

type Job = { arm: 'r' | 'l'; look: Look } | { detail: Detail; look: Look };
interface Made { name: string; file: ModelFile; told: string }
const LOOKS = ['att', 'def'] as const, tris = (l: readonly { mesh: { idx: number[] } }[]): number => l.reduce((a, p) => a + p.mesh.idx.length / 3, 0);

/** One arm for the eyes of the player himself. */
function arm(look: Look, side: 'r' | 'l'): Made {
  const t0 = Date.now(), b = new SkinBuilder(), pieces = sculptArm(look, side, 1);
  for (const p of pieces) b.add(p.mesh, p.mat, () => p.tint, p.wear, armWeights, (x, y, z, _nx, ny, nz) => (x < 0.2 ? [x * p.uv, Math.atan2(y, z) * 1.6 * p.uv] : Math.abs(nz) > 0.55 ? [x * p.uv, y * p.uv] : [x * p.uv, (z + (ny > 0 ? 3 : -3)) * p.uv]));
  const f = skinToFile(b.data(), side); return { name: `arms-${look}.bin`, file: { meta: { [side]: f.meta }, arrays: f.arrays }, told: `arm ${look} ${side}: ${tris(pieces)} triangles, ${pieces.length} pieces, ${Date.now() - t0} ms` };
}
/** One side for one distance; the nearest lies in a file of its own, which only strong devices load. Body and heads share their corners; where each of them begins in the list of triangles stands in `parts`. */
function person(look: Look, detail: Detail): Made {
  const t0 = Date.now(), b = new SkinBuilder(), all = sculptPerson(look, DETAIL.find((d) => d.name === detail)!.share), t1 = Date.now(), body = all.filter((p) => p.part === 'body'), parts: Record<string, PartRange> = {}, k = look + detail, heads = Array.from({ length: HEADS }, (_, i) => `head${i}`), made = new Map(['body', 'armR', 'armL', ...heads].map((n) => { const l = all.filter((p) => p.part === n); return [n, n === 'body' ? withoutHidden(l) : n.startsWith('head') ? withoutHidden(l, body) : l]; }));
  for (const [part, own] of made) {
    const from = b.idx.length, dark = shadeOf([...own, ...(part === 'body' ? made.get('head1')! : part.startsWith('head') ? made.get('body')! : [])]);
    for (const p of own) { const s = dark(p.mesh), { uv, wear, tint } = p; b.add(p.mesh, p.mat, (i) => tint.map((v) => v * s[i]!) as [number, number, number], typeof wear === 'number' ? wear : (i) => wear[i]!, p.bones, (_x, _y, _z, _a, _b, _c, i) => [uv[i * 2]!, uv[i * 2 + 1]!]); }
    parts[part] = [from, b.idx.length - from];
  }
  const f = skinToFile(b.data(), k), of = (n: string): number => tris(made.get(n)!);
  return { name: detail === 'Near' ? 'people-near.bin' : 'people.bin', file: { meta: { [k]: { ...f.meta, parts } }, arrays: f.arrays }, told: `person ${k}: body ${of('body')}, arms ${of('armR') + of('armL')}, heads ${heads.map(of).join(' ')} triangles, ${b.pos.length / 3} corners, sculpted in ${t1 - t0} ms, shaded in ${Date.now() - t1} ms` };
}

if (!isMainThread) { const j = workerData as Job; parentPort!.postMessage('arm' in j ? arm(j.look, j.arm) : person(j.look, j.detail)); } else {
  const want = process.argv.slice(2), all = (n: string): boolean => !want.length || want.includes(n), jobs: Job[] = [];
  if (all('people')) for (const { name: detail } of DETAIL) for (const look of LOOKS) jobs.push({ detail, look });
  if (all('arms')) for (const look of LOOKS) for (const side of ['r', 'l'] as const) jobs.push({ arm: side, look });
  const made = new Array<Made>(jobs.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, async () => { while (next < jobs.length) { const i = next++; made[i] = await new Promise<Made>((done, fail) => new Worker(new URL(import.meta.url), { workerData: jobs[i] }).on('message', done).on('error', fail)); console.log(made[i]!.told); } }));
  const out = new URL('../../public/models/', import.meta.url), files = new Map<string, ModelFile>(); mkdirSync(out, { recursive: true });
  for (const m of made) { const f = files.get(m.name) ?? { meta: {}, arrays: {} }; Object.assign(f.meta, m.file.meta); Object.assign(f.arrays, m.file.arrays); files.set(m.name, f); }
  for (const [name, f] of files) { const z = gzipSync(packModel(f), { level: 9 }); writeFileSync(new URL(name, out), z); console.log(`${name}: ${(z.length / 1024).toFixed(0)} KB`); }
}
