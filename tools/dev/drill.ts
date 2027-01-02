/** Developer view of an exercise for the aim: town, id, seconds after its beginning, and "right,up,back,turn,pitch,fov" of the camera from the eye of the player. */
import { Arena } from '../../src/Game/arena.ts';
import { Drill, standOf, type DrillId } from '../../src/Game/drill.ts';
import { loadMap } from '../../src/Maps/registry.ts';
import { unpackBaked } from '../../src/Maps/lightData.ts';
import { MATERIAL_NAMES } from '../../src/Materials/library.ts';
import { DEG, vecToAngles, v3 } from '../../src/Physics/vec.ts';
import { DrillView } from '../../src/Rendering/drillView.ts';
import { DummyView } from '../../src/Rendering/dummyView.ts';
import { GameRenderer, QUALITY } from '../../src/Rendering/renderer.ts';
import { synthesize } from '../../src/Textures/synth.ts';
const q = new URLSearchParams(location.search), town = q.get('town') ?? 'sarai', g = new GameRenderer(document.getElementById('c') as HTMLCanvasElement, { ...QUALITY.medium }), map = loadMap(town), arrays = await synthesize(g.r, MATERIAL_NAMES.slice(), 512), res = await fetch(`/maps/${town}.qmap`);
g.setLevel(map, unpackBaked(new Uint8Array(await new Response(res.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())), arrays);
const stand = standOf(town)!, arena = new Arena(map), view = new DrillView(g, arrays.layer); let straw: DummyView | null = null;
/** `id,seconds[,right,up,ahead,turn,pitch,fov[,target]]`; with a target the camera looks at it from `ahead` HU away. */
const show = (s: string): void => {
  const [id = 'zhamby', ...rest] = s.split(','), [sec = 1, right = 0, up = 0, ahead = 0, turn = 0, pitch = 0, fov = 60, target = -1] = rest.map(Number), d = new Drill(arena, id as DrillId, stand, 5); straw?.dispose(); straw = new DummyView(g, arrays.layer, d.dummies); straw.show(d.dummies); d.emit = (e) => { if (e.type === 'rise') straw!.mend(e.id); if (e.type === 'hit') view.hit(e.id, e.p); };
  view.show(d); const go = (n: number): void => { for (let i = 0; i < n * 64; i++) { d.tick({ buttons: 0, pressed: 0, yaw: stand.yaw, pitch: 0, select: null }); view.tick(); straw!.tick(); view.update(1, 1 / 64); } }; go(2.42 + sec); const a = (stand.yaw + turn) * DEG, c = { x: stand.x + Math.cos(a) * ahead + Math.sin(a) * right, y: stand.y + Math.sin(a) * ahead - Math.cos(a) * right, z: stand.z + 64 + up, yaw: stand.yaw + turn, pitch };
  const x = d.targets.find((t) => t.up); if (target >= 0 && x) { const e = v3(stand.x - x.pos.x, stand.y - x.pos.y, stand.z + 64 - x.pos.z), l = Math.hypot(e.x, e.y, e.z); Object.assign(c, { x: x.pos.x + (e.x / l) * ahead, y: x.pos.y + (e.y / l) * ahead, z: x.pos.z + (e.z / l) * ahead + up }); Object.assign(c, vecToAngles(v3(x.pos.x - c.x, x.pos.y - c.y, x.pos.z - c.z))); }
  straw.update(c, 1); view.update(1, 0); g.post.cut(); for (let i = 0; i < 3; i++) g.render({ ...c, roll: 0, fov, viewFov: 54 }, 0.5, false);
};
show(q.get('v') ?? 'zhamby,0.5'); (window as unknown as { __view: (s: string) => void }).__view = show; (window as unknown as { __ready: boolean }).__ready = true;
