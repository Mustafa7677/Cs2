import { describe, expect, it } from 'vitest';
import { BAND_KEYS, Band, BOWS, DRUMS, LAST, PIECES, pieceFor, type Beat, type Piece } from '../Audio/score.ts';
import { compose } from '../Audio/bank.ts';
import { RATE, type Wave } from '../Audio/synth.ts';
import { STRINGS } from '../Audio/tune.ts';
import type { GameEvent } from '../Game/session.ts';
import { MOST } from '../Replay/reel.ts';

const ALL = Object.keys(PIECES) as Piece[], pitch = (b: Beat): number | null => { const [k, i] = b.key.split(':') as [string, string]; return k === 'string' ? STRINGS[+i]! * b.rate : k === 'bow' ? BOWS[+i]! * b.rate : null; }, halfs = (b: Beat): number | null => { const p = pitch(b); return p === null ? null : 12 * Math.log2(p / 196); };
const tones = (p: Piece): Set<number> => new Set(PIECES[p].beats.map(halfs).filter((h): h is number => h !== null).map((h) => ((Math.round(h) % 12) + 12) % 12));
const force = (p: Piece, a: number, b: number): number => PIECES[p].beats.filter((x) => x.at >= a && x.at < b).reduce((s, x) => s + x.gain, 0);

describe('the music of a match', () => {
  it('is written in order, for sounds that exist, and not too loud', () => {
    for (const p of ALL) { const { beats, length } = PIECES[p]; expect(beats.length, p).toBeGreaterThan(12); expect(beats.map((b) => b.at), p).toEqual(beats.map((b) => b.at).sort((a, b) => a - b)); expect(beats[0]!.at, `${p} begins at once`).toBeLessThan(0.01);
      for (const b of beats) { expect(b.at, p).toBeLessThan(length); expect(b.gain, p).toBeGreaterThan(0.04); expect(b.gain, p).toBeLessThanOrEqual(0.9); expect(b.rate, `${p} ${b.key}`).toBeGreaterThan(0.69); expect(b.rate, `${p} ${b.key}`).toBeLessThan(1.45); expect([...BAND_KEYS, ...STRINGS.map((_, i) => `string:${i}`)]).toContain(b.key); expect(beats.filter((o) => Math.abs(o.at - b.at) < 0.01).reduce((s, o) => s + o.gain, 0), `${p} at ${b.at.toFixed(2)}`).toBeLessThan(2.45); } }
  });
  it('is as long as the moment for which it is meant', () => { const long = (p: Piece): number => PIECES[p].length; for (const p of ['ready0', 'ready1', 'ready2'] as const) { expect(long(p)).toBeGreaterThan(6); expect(long(p), 'before the first shot can fall').toBeLessThan(10); } expect(long('go')).toBeLessThan(3.5); expect(long('ten')).toBe(LAST); for (const p of ['won', 'lost', 'best'] as const) { expect(long(p), p).toBeGreaterThan(4); expect(long(p), p).toBeLessThan(9.5); } expect(long('best')).toBeGreaterThan(long('won')); expect(long('victory')).toBeGreaterThan(10); expect(long('victory')).toBeLessThan(14); });
  it('is in tune, bright after a victory and dark after a defeat', () => { for (const p of ALL) for (const b of PIECES[p].beats) { const h = halfs(b); if (h !== null) expect(Math.abs(h - Math.round(h)), p).toBeLessThan(0.02); } for (const p of ['won', 'best'] as const) { expect(tones(p).has(4), `${p} has the bright third`).toBe(true); expect(tones(p).has(3)).toBe(false); } for (const p of ['lost', 'defeat'] as const) { expect(tones(p).has(3), p).toBe(true); expect(tones(p).has(4)).toBe(false); } });
  it('swells in the last ten seconds, and is silent when they are over', () => { expect(force('ten', 7, 10)).toBeGreaterThan(force('ten', 0, 3) * 3); expect(Math.max(...PIECES.ten.beats.map((b) => b.at))).toBeLessThan(10); });
  it('is before a round so quiet that one hears the others talk', () => { const most = (p: Piece): number => Math.max(...PIECES[p].beats.map((b) => b.gain)); for (const p of ['ready0', 'ready1', 'ready2'] as const) expect(most(p)).toBeLessThan(0.4); expect(most('victory')).toBeGreaterThan(0.5); });
});

describe('the music of the film', () => {
  it('lasts as long as the longest film, and leaves the first place to the shots', () => { const { length, beats } = PIECES.film; expect(length).toBeGreaterThan(MOST); expect(length).toBeLessThan(MOST + 4); expect(Math.max(...beats.map((b) => b.gain))).toBeLessThan(0.42); for (let t = 0; t < MOST - 1; t += 1.5) expect(force('film', t, t + 1.5), `${t}`).toBeGreaterThan(0.2); expect(force('film', 6, 11)).toBeGreaterThan(force('film', 0, 5)); });
  it('leads over to the winners with a greeting that is heard with the first picture and when the others are named', () => { const { length } = PIECES.bow; expect(length).toBeGreaterThan(5); expect(length).toBeLessThan(9); for (const t of [0, 3.1]) expect(force('bow', t - 0.12, t + 0.12), `${t}`).toBeGreaterThan(1.1); expect(tones('bow').has(4)).toBe(true); expect(tones('bow').has(3)).toBe(false); });
});

describe('who decides what is played', () => {
  const me = { id: 7, team: 1 }, m = (o: object = {}): Parameters<typeof pieceFor>[1] => ({ me, winner: null, siege: { round: 1, best: null }, ...o }) as unknown as Parameters<typeof pieceFor>[1], siege = (stage: string, ours: boolean | null = null): GameEvent => ({ type: 'siege', stage, ours }) as GameEvent;
  it('a round of the bomb', () => {
    expect(pieceFor(siege('warm'), m())).toBeNull(); const ready = [1, 2, 3, 4].map((round) => pieceFor(siege('ready'), m({ siege: { round, best: null } }))); expect(new Set(ready.slice(0, 3)).size, 'not the same one every time').toBe(3); expect(ready[3]).toBe(ready[0]); expect(pieceFor(siege('hunt'), m())).toBe('go'); expect(pieceFor(siege('ticking'), m())).toBeUndefined();
    expect(pieceFor(siege('over', true), m())).toBe('won'); expect(pieceFor(siege('over', false), m())).toBe('lost'); expect(pieceFor(siege('over', true), m({ siege: { round: 2, best: { who: 7 } } }))).toBe('best'); expect(pieceFor(siege('over', true), m({ siege: { round: 2, best: { who: 8 } } }))).toBe('won'); expect(pieceFor(siege('half'), m())).toBeNull();
  });
  it('a match', () => { const end = { type: 'round', phase: 'end' } as GameEvent; expect(pieceFor(end, m({ winner: 1 }))).toBe('victory'); expect(pieceFor(end, m({ winner: 2 }))).toBe('defeat'); expect(pieceFor(end, m({ winner: me }))).toBe('victory'); expect(pieceFor(end, m({ winner: { id: 9 } }))).toBe('defeat'); expect(pieceFor({ type: 'round', phase: 'play' } as GameEvent, m({ siege: null }))).toBe('go'); expect(pieceFor({ type: 'spawn' } as GameEvent, m())).toBeUndefined(); });
});

describe('the band', () => {
  const play = (p: Piece, step: number, gone = 0): (Beat & { when: number })[] => { const b = new Band(), out: (Beat & { when: number })[] = []; b.play(p, 100, gone); for (let t = 100; t < 120; t += step) out.push(...b.ask(t)); return out; };
  it('plays every note once and in time, at any rate of pictures', () => { for (const step of [1 / 60, 0.2]) { const l = play('won', step); expect(l).toHaveLength(PIECES.won.beats.length); l.forEach((x, i) => expect(x.when - 100).toBeCloseTo(PIECES.won.beats[i]!.at, 3)); } });
  it('can begin in the middle', () => { const l = play('ten', 1 / 60, 6); expect(l.length).toBeLessThan(PIECES.ten.beats.length); expect(l.length).toBeGreaterThan(20); expect(l[0]!.at).toBeGreaterThanOrEqual(6); expect(l[0]!.when).toBeCloseTo(100 + l[0]!.at - 6, 3); });
  it('goes over to another piece at once, and is silent when told so or when it is through', () => { const b = new Band(); b.play('won', 10); expect(b.ask(10).length).toBeGreaterThan(0); b.play('victory', 11); expect(b.ask(11)[0]!.when).toBeCloseTo(11, 3); b.stop(); expect(b.playing).toBeNull(); expect(b.ask(11.5)).toEqual([]); b.play('go', 20); b.ask(20); b.ask(30); expect(b.playing).toBeNull(); });
  it('does not make up for what a sleeping page has missed', () => { const b = new Band(); b.play('victory', 10); b.ask(10); const l = b.ask(16); expect(l.every((x) => x.when >= 16)).toBe(true); expect(l.length).toBeLessThan(25); });
});

describe('the instruments', () => {
  const peak = (w: Wave): number => w.reduce((m, x) => Math.max(m, Math.abs(x)), 0), rms = (w: Wave, a: number, b: number): number => { let s = 0; for (let i = Math.round(a * RATE); i < b * RATE; i++) s += (w[i] ?? 0) ** 2; return Math.sqrt(s / ((b - a) * RATE)); }, crossings = (w: Wave): number => { let n = 0; for (let i = 1; i < w.length; i++) if (w[i]! * w[i - 1]! < 0) n++; return (n / w.length) * RATE; };
  it('are clean', () => { for (const k of BAND_KEYS) { const w = compose(k, 0); expect(w.every(Number.isFinite), k).toBe(true); expect(peak(w), k).toBeLessThanOrEqual(1); expect(peak(w), k).toBeGreaterThan(0.3); expect(Math.abs(w[0]!), k).toBeLessThan(0.02); expect(Math.abs(w.at(-1)!), k).toBeLessThan(0.002); expect(w.length / RATE, k).toBeLessThan(3.2); } });
  it('can be told apart: a deep drum, a bright one, the edge of it, bells', () => { const [deep, skin, rim, bells] = DRUMS.map((k) => crossings(compose(k, 0))) as [number, number, number, number]; expect(deep).toBeLessThan(skin * 0.7); expect(skin).toBeLessThan(rim); expect(bells).toBeGreaterThan(4000); });
  it('let the bow swell and hold its tone', () => { BOWS.forEach((f, i) => { const w = compose(`bow:${i}`, 0); expect(rms(w, 0, 0.04)).toBeLessThan(rms(w, 0.5, 1) * 0.5); expect(rms(w, 1.4, 1.8)).toBeGreaterThan(rms(w, 0.5, 1) * 0.5); let best = 0, lag = 0; const o = Math.round(RATE * 0.8); for (let k = Math.floor(RATE / (f * 1.25)); k < RATE / (f * 0.8); k++) { let s = 0; for (let j = 0; j < 6000; j++) s += w[o + j]! * w[o + j + k]!; if (s > best) { best = s; lag = k; } } expect(Math.abs(12 * Math.log2(RATE / lag / f)), `${f} Hz`).toBeLessThan(0.35); }); });
});
