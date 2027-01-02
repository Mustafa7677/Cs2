/** People who would be drawn: a sheet of paper in place of the graphics card. */
import { expect } from 'vitest';
import { Figure } from '../Animation/figure.ts';
import { Xf } from '../Animation/xf.ts';
import { Crowd, type Dolls } from '../Client/crowd.ts';
import { Airborne } from '../Game/airborne.ts';
import { newFighter, type Fighter } from '../Game/fighter.ts';
import type { Session } from '../Game/session.ts';
import type { Look } from '../Models/wear.ts';
import { v3, type V3 } from '../Physics/vec.ts';
import { CollisionWorld } from '../Physics/world.ts';
import type { Doll } from '../Rendering/peopleView.ts';
import { floor } from './helpers.ts';

/** Remembers what would be drawn. */
export class Paper implements Dolls {
  all = new Set<Doll>(); drawn = new Map<Doll, { id: string; at: V3; gun: V3; finish: string | null; part: (n: string, o: Xf) => boolean }>(); shades: readonly { x: number; y: number; z: number }[] = []; most = 24;
  heads: number[] = [];
  add(look: Look, head: number): Doll | null { if (this.all.size >= this.most) return null; this.heads.push(head); const d = { figure: new Figure(), root: new Xf(), shown: false, look, weapon: '' } as unknown as Doll; this.all.add(d); return d; }
  remove(d: Doll): void { this.all.delete(d); this.drawn.delete(d); }
  place(d: Doll, id: string, gun: Xf, part: (n: string, o: Xf) => boolean): void { d.shown = true; this.drawn.set(d, { id, at: v3(d.root.x, d.root.y, d.root.z), gun: v3(gun.x, gun.y, gun.z), finish: d.finish, part }); }
  hide(d: Doll): void { d.shown = false; this.drawn.delete(d); }
  shade(list: readonly { x: number; y: number; z: number }[]): void { this.shades = list; }
  dispose(): void { this.all.clear(); }
}
export const CAM = { x: 0, y: 0, z: 64, yaw: 0, pitch: 0, roll: 0, fov: 74, viewFov: 54 };
export const setup = (n = 1, brushes = [floor()]): { c: Crowd; p: Paper; people: Fighter[]; game: { game: Session } } => {
  const people = Array.from({ length: n }, (_, i) => { const f = newFighter({ id: i + 7, name: `N${i}`, team: 0, look: 'def', kind: 'bot' }, ['qasqyr', 'tulki', 'qanjar']); f.player.pos = v3(200, i * 60, 0.05); f.player.onGround = true; f.life = 1; f.arms.phase = 'ready'; return f; }), world = new CollisionWorld(brushes), air = new Airborne({ world, map: { bounds: { z0: -500 } }, smash: () => false }), game = { game: { world, people, air } as unknown as Session }, p = new Paper(); return { c: new Crowd(p, game, false), p, people, game };
};
export const only = <T>(m: Map<unknown, T>): T => { expect(m.size).toBe(1); return [...m.values()][0]!; };
