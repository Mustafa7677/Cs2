/** Developer view of weapon models under level light: view = "id,turn,tilt,distance[,dx,dz[,finish]]" */
import { loadMap } from '../../src/Maps/registry.ts';
import { unpackBaked } from '../../src/Maps/lightData.ts';
import { MATERIAL_NAMES } from '../../src/Materials/library.ts';
import { GameRenderer, QUALITY } from '../../src/Rendering/renderer.ts';
import { synthesize } from '../../src/Textures/synth.ts';
import { weaponModel } from '../../src/Models/weapons/index.ts';
import { partGeometry, PartMeshes } from '../../src/Rendering/partMeshes.ts';
import { euler, Xf } from '../../src/Animation/xf.ts';
const q = new URLSearchParams(location.search), at = (q.get('at') ?? '-268,-1500,64,150,0').split(',').map(Number) as [number, number, number, number, number];
const Q = { ...QUALITY.high, texture: 512, shadow: 2048 }, g = new GameRenderer(document.getElementById('c') as HTMLCanvasElement, Q), map = loadMap('sarai'), arrays = await synthesize(g.r, MATERIAL_NAMES.slice(), Q.texture);
const res = await fetch('/maps/sarai.qmap'), baked = unpackBaked(new Uint8Array(await new Response(res.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
g.setLevel(map, baked, arrays);
const mat = g.mats.objectMaterial({ VIEWMODEL: 1, NO_FOG: 1 }); g.lightObject(mat, at[0], at[1], at[2]);
let cur: PartMeshes | null = null;
/** Every weapon once: what its mesh was made of is thrown away afterwards. */
const known = new Map<string, { geo: ReturnType<typeof partGeometry>; names: string[]; x0: number; x1: number; z0: number; z1: number }>();
const show = (s: string): void => {
  const [id = 'qasqyr', a = '90', b = '0', d = '45', ox = '0', oz = '0', finish = ''] = s.split(','); g.mats.ornaments.put(mat, id, finish || null); if (cur) g.viewScene.remove(cur.group);
  if (!known.has(id)) {
    const kit = weaponModel(id); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, tris = 0; for (const p of kit.parts.values()) { tris += p.kit.idx.length / 3; for (let i = 0; i < p.kit.pos.length; i += 3) { x0 = Math.min(x0, p.kit.pos[i]!); x1 = Math.max(x1, p.kit.pos[i]!); z0 = Math.min(z0, p.kit.pos[i + 2]!); z1 = Math.max(z1, p.kit.pos[i + 2]!); } }
    console.log(`${id}: ${tris} triangles, ${x0.toFixed(1)}..${x1.toFixed(1)} long, ${z0.toFixed(1)}..${z1.toFixed(1)} high`); known.set(id, { geo: partGeometry(kit, arrays.layer), names: [...kit.parts.keys()], x0, x1, z0, z1 });
  }
  const { geo, names, x0, x1, z0, z1 } = known.get(id)!, m = (cur = new PartMeshes(geo, mat)); g.viewScene.add(m.group);
  const cam = new Xf(at[0], at[1], at[2]).rot(euler(0, at[4], at[3])), t = new Xf(Number(d), 0, 0).rot(euler(0, Number(b), Number(a))), c = new Xf(-(x0 + x1) / 2 - Number(ox), 0, -(z0 + z1) / 2 - Number(oz)), w = new Xf().mul(new Xf().mul(cam, t), c);
  for (const name of names) m.place(name, w);
  g.post.cut(); for (let i = 0; i < 2; i++) g.render({ x: at[0], y: at[1], z: at[2], yaw: at[3], pitch: at[4], roll: 0, fov: 60, viewFov: 40 }, 0.5, true);
};
show(q.get('v') ?? 'qasqyr,90,0,45');
(window as unknown as { __view: (s: string) => void }).__view = show; (window as unknown as { __ready: boolean }).__ready = true;
