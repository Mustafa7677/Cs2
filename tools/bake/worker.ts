/** Node bake worker: runs the light transport of tools/bake/light.ts on the data that tools/bake/bake.ts shares. */
import { parentPort, workerData } from 'node:worker_threads';
import type { Job, Shared } from './constants.ts';
import { lightWorker } from './light.ts';

const run = lightWorker(workerData as Shared);
parentPort!.on('message', (job: Job) => { run(job); parentPort!.postMessage('done'); });
