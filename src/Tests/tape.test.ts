import { describe, expect, it } from 'vitest';
import { BOMB, DT } from '../Config/index.ts';
import { ATTACK, DEFEND } from '../Game/siege.ts';
import { deathPlaces, findings, positions, Recorder, STEP, table, type Matchish } from '../Replay/tape.ts';
import { Pilot } from './pilot.ts';

/** A match of bots with a tape running, as the client does it: every event, and a look after every step. */
function taped(seed = 3): { p: Pilot; r: Recorder; step: (sec: number) => void; go: () => void } {
  const p = new Pilot({ bots: 9, goal: 3 }, seed), r = new Recorder(p.m as unknown as Matchish, 'Сарай'), emit = p.m.emit;
  p.m.emit = (e) => { r.event(e); emit(e); };
  const step = (sec: number): void => { for (let i = 0; i < Math.ceil(sec / DT); i++) { p.tick(); r.sample(); } };
  return { p, r, step, go: () => step(BOMB.ready + 0.1) };
}

describe('a match on tape', () => {
  it('keeps where everybody is four times a second, and who they are', () => {
    const { p, r, step } = taped(); step(6);
    const T = r.tape; expect(T.map).toBe('sarai'); expect(T.frames.length).toBeGreaterThan(20); expect(T.frames.length).toBeLessThanOrEqual(6 / STEP + 2);
    expect(Object.keys(T.people).length).toBe(10); expect(Object.values(T.people).filter((w) => w.me).length).toBe(1);
    const last = T.frames.at(-1)!, me = last.p.find((q) => q[0] === p.m.me.id)!; expect(Math.abs(me[1]! - p.m.me.player.pos.x)).toBeLessThan(60);
  });
  it('marks every fall with the place, the round and who did it, and the result of each round', () => {
    const { p, r, step, go } = taped(); go(); const foes = p.side(DEFEND); for (const f of foes) f.safe = 0; p.m.hurt(foes[0]!, 500, p.m.me, 'head', null as never, { x: 1, y: 0, z: 0 }); p.fell(...foes.slice(1)); step(2);
    const kills = r.tape.marks.filter((m) => m.k === 'kill'); expect(kills.length).toBe(5);
    const first = kills[0]!; expect(first.k === 'kill' && first.by).toBe(p.m.me.id); expect(first.k === 'kill' && first.head).toBe(true); expect(first.k === 'kill' && first.round).toBe(1);
    expect(kills.every((k) => k.k === 'kill' && k.place)).toBe(true);
    const round = r.tape.marks.find((m) => m.k === 'round'); expect(round && round.k === 'round' && round.side).toBe(ATTACK); expect(round && round.k === 'round' && round.cause).toBe('fallen');
  });
  it('counts kills, deaths, heads and the first duel of a round, and says it in plain words', () => {
    const { p, r, step, go } = taped(); go(); const foes = p.side(DEFEND); for (const f of foes) f.safe = 0; p.m.hurt(foes[0]!, 500, p.m.me, 'head', null as never, { x: 1, y: 0, z: 0 }); p.fell(...foes.slice(1)); step(2);
    const me = table(r.tape).find((l) => l.me)!; expect(me).toMatchObject({ kills: 1, heads: 1, first: 1, deaths: 0 });
    expect(table(r.tape).filter((l) => l.team === DEFEND).reduce((n, l) => n + l.deaths, 0)).toBe(5);
    expect(deathPlaces(r.tape).reduce((n, [, k]) => n + k, 0)).toBe(5);
    const f = findings(r.tape); expect(f[0]).toMatch(/^Сен 1 рет құлаттың, 0 рет құладың, оның 100% басқа тию\./);
  });
  it('plays back between two looks, and nobody who has fallen', () => {
    const { p, r, step, go } = taped(); go(); step(2); const F = r.tape.frames, a = F[5]!, b = F[6]!, mid = positions(r.tape, (a.t + b.t) / 2), id = p.m.me.id;
    const qa = a.p.find((q) => q[0] === id)!, qb = b.p.find((q) => q[0] === id)!, m = mid.get(id)!; expect(m[0]).toBeCloseTo((qa[1]! + qb[1]!) / 2, 0);
    p.fell(p.side(DEFEND)[0]!); step(1); expect(positions(r.tape, r.tape.length).has(p.side(DEFEND)[0]!.id)).toBe(false);
  });
  it('is worth keeping only once something has happened', () => { const { r, step } = taped(); step(2); expect(r.worth).toBe(false); });
});
