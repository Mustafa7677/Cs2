/** Places for rounds that begin with a bomb that ticks already, see src/Bots/outposts.ts. Writes src/Config/retake.json. Usage: node tools/bake/retake.ts */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { NavMesh } from '../../src/Bots/navmesh.ts';
import { outposts } from '../../src/Bots/outposts.ts';
import { Arena } from '../../src/Game/arena.ts';
import { unpackBaked } from '../../src/Maps/lightData.ts';
import { loadMap, MAP_IDS } from '../../src/Maps/registry.ts';

const towns: Record<string, unknown> = {}; for (const id of MAP_IDS) {
  const map = loadMap(id), nav = NavMesh.fromFile(unpackBaked(new Uint8Array(gunzipSync(readFileSync(new URL(`../../public/maps/${id}.qmap`, import.meta.url))))).nav!), l = outposts(map, nav, new Arena(map).world); towns[id] = l;
  for (const [site, o] of Object.entries(l)) console.log(`${id} ${site}: bombs ${o.bombs.length}, holds ${o.holds.length}, ways ${o.ways.length}`);
}
const meta = { description: 'Rounds in which the bomb ticks from the beginning. For each site of each town: where it may stand (bombs), from where the attackers keep it (holds), and groups of places from which the defenders come, each on another way (ways). A place is x, y, z and the direction in which one looks. Made by tools/bake/retake.ts.', gameVersion: 'own' };
writeFileSync(new URL('../../src/Config/retake.json', import.meta.url), `${JSON.stringify({ meta, towns }, null, 1).replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+),\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g, '[$1, $2, $3, $4]')}\n`);
