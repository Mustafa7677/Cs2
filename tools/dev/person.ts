/** Developer view of people in a town (?map=sarai&q=high): __view("x,y,z,yaw,pitch[,fov]"), __pose([{ x, y, z, yaw, look, id, ...posture }]); with `cup: 0|1|2` they lift that goblet, `at` seconds after they have come. */
import { carry, shiftOf, wayOf } from '../../src/Animation/carry.ts';
import { cheerClip, fistClip, guardClip, heartClip, type Clip } from '../../src/Animation/clips.ts';
import { Lift } from '../../src/Animation/lift.ts';
import { ViewModel } from '../../src/Animation/viewmodel.ts';
import { axisAngle, Xf } from '../../src/Animation/xf.ts';
import type { Posture } from '../../src/Animation/figure.ts';
import { loadMap } from '../../src/Maps/registry.ts';
import { unpackBaked } from '../../src/Maps/lightData.ts';
import { MATERIAL_NAMES } from '../../src/Materials/library.ts';
import { unpackModel } from '../../src/Models/modelFile.ts';
import { headOf } from '../../src/Models/detail.ts';
import { gobletModel } from '../../src/Models/goblet.ts';
import type { Look } from '../../src/Models/wear.ts';
import { kitGeometry } from '../../src/Rendering/meshBuffers.ts';
import { rawMesh, setXf } from '../../src/Rendering/partMeshes.ts';
import { PeopleView } from '../../src/Rendering/peopleView.ts';
import { GameRenderer, QUALITY, type QualityName } from '../../src/Rendering/renderer.ts';
import { synthesize } from '../../src/Textures/synth.ts';
interface Stand extends Partial<Posture> { x: number; y: number; z: number; yaw: number; look: Look; id: string; head?: number; /** A movement of the winners, and how far it has gone, 0 to 1. */ move?: keyof typeof MOVES; at?: number; cup?: number }
const MOVES = { cheer: cheerClip, fist: (w, n) => fistClip(w, n), heart: (w, n) => heartClip(w, n), guard: (w, n) => guardClip(w, false, n) } satisfies Record<string, (w: ReturnType<typeof wayOf>, n: number) => Clip>;
const moved = (s: Stand, n: number): ViewModel => { const v = new ViewModel(), c = MOVES[s.move!](wayOf(s.id), n); v.offset = shiftOf(s.id); v.setWeapon(s.id, c); v.play(c, 0); v.update({ yaw: 0, pitch: 0, vf: 0, vl: 0, vz: 0, phase: 0, stride: 0, grounded: true, crouch: 0, scope: 0, dt: c.dur * (s.at ?? 0.5) }); v.update({ yaw: 0, pitch: 0, vf: 0, vl: 0, vz: 0, phase: 0, stride: 0, grounded: true, crouch: 0, scope: 0, dt: 1e-4 }); return v; };
const ask = new URLSearchParams(location.search), town = ask.get('map') ?? 'sarai', Q = (ask.get('q') ?? 'high') as QualityName;
const gz = async (url: string): Promise<Uint8Array> => new Uint8Array(await new Response((await fetch(url)).body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), g = new GameRenderer(document.getElementById('c') as HTMLCanvasElement, { ...QUALITY[Q], shadow: 2048 }), map = loadMap(town), arrays = await synthesize(g.r, MATERIAL_NAMES.slice(), QUALITY[Q].texture);
g.setLevel(map, unpackBaked(await gz(`/maps/${town}.qmap`)), arrays); const rest = unpackModel(await gz('/models/people.bin')), near = unpackModel(await gz('/models/people-near.bin')), people = new PeopleView(g, arrays.layer, { meta: { ...rest.meta, ...near.meta }, arrays: { ...rest.arrays, ...near.arrays } }); let cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, fov: 60, viewFov: 54 }, all: Stand[] = [];
const shine = g.mats.objectMaterial(), goblets = [0, 1, 2].map((t) => { const m = rawMesh(kitGeometry(gobletModel(t), arrays.layer), shine); m.userData.cast = true; m.userData.depth = g.mats.depth({}, {}); m.visible = false; g.dynamic.add(m); return m; });
const draw = (): void => { for (const m of goblets) m.visible = false; for (const d of [...people.dolls]) people.remove(d); for (const [i, s] of all.entries()) { const d = people.add(s.look, s.head ?? headOf(i))!, vm = s.cup !== undefined ? new Lift().at(s.at ?? 2) : s.move ? moved(s, i) : carry(s.id); d.figure.solve({ pitch: 0, eye: 64, duck: 0, vf: 0, vl: 0, gait: 0, ground: true, way: wayOf(s.id), ...s }, vm); d.root.pos(s.x, s.y, s.z).rot(axisAngle(0, 0, 1, s.yaw)); if (s.cup !== undefined) { const m = goblets[s.cup]!, x = new Xf().mul(d.root, d.figure.gun); setXf(m, x); m.visible = true; g.lightObject(shine, x.x, x.y, x.z + 8); } people.place(d, s.cup === undefined ? s.id : '', new Xf().mul(d.root, d.figure.gun), (_n, o) => { o.pos(0, 0, 0).rot([0, 0, 0, 1]); return true; }, cam); } g.post.cut(); for (let i = 0; i < 2; i++) g.render(cam, 0.5, false); };
Object.assign(window, { __view: (v: string) => { const [x = 0, y = 0, z = 0, yaw = 0, pitch = 0, fov = 60] = v.split(',').map(Number); cam = { ...cam, x, y, z, yaw, pitch, fov }; draw(); }, __pose: (s: Stand[]) => { all = s; draw(); }, __ready: true });
