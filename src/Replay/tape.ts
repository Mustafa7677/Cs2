/**
 * A match on tape: where everybody was four times a second, who brought down whom and where, what happened to the bomb and
 * who won each round. The tape is kept on this device (IndexedDB) and played back from above on the radar of the town
 * (replay.html), with the falls marked, a heat map and a few plain findings: where one falls most, who wins the first duel.
 */
import type { MapData } from '../Maps/types.ts';
import { placeAt } from '../Game/places.ts';

export const STEP = 0.25, KEEP = 8, VERSION = 1;
/** Who is on the tape, by their number in the match. */
export interface Who { name: string; team: number; me: boolean; bot: boolean }
/** One moment: per person [id, x, y, z, yaw, hp]; only those who are alive. */
export interface Frame { t: number; p: number[][] }
export type Mark =
  | { k: 'kill'; t: number; who: number; by: number | null; w: string | null; head: boolean; at: [number, number, number]; from: [number, number, number] | null; place: string | null; round: number }
  | { k: 'bomb'; t: number; what: string; who: number | null; at: [number, number, number]; site: string | null; round: number }
  | { k: 'round'; t: number; round: number; /** Side that won: 1 attackers, 2 defenders, 0 not known. */ side: number; cause: string };
export interface Tape { v: number; id: string; map: string; mapName: string; mode: string; at: number; people: Record<string, Who>; frames: Frame[]; marks: Mark[]; /** Seconds of the match. */ length: number }

/** What the recorder reads from a match: little, so that tests can feed it by hand. */
export interface Fighterish { id: number; name: string; team: number; kind: string; hp: number; dead: number; yaw: number; player: { pos: { x: number; y: number; z: number } } }
export interface Matchish { time: number; all: Fighterish[]; map: MapData; rules: { mode: string }; siege: { round: number; wins: readonly number[]; stage: string } | null }
export interface Eventish { type: string; who?: unknown; by?: Fighterish | null; w?: { id?: string } | null; head?: boolean; what?: string; p?: { x: number; y: number; z: number }; site?: string | null; stage?: string; e?: Eventish }

const r1 = (v: number): number => Math.round(v), at3 = (p: { x: number; y: number; z: number }): [number, number, number] => [r1(p.x), r1(p.y), r1(p.z)];

export class Recorder {
  readonly tape: Tape; private next = 0; private wins: number[] = [0, 0]; private seen = new Set<number>();
  readonly m: Matchish;
  constructor(m: Matchish, mapName: string) {
    this.m = m;
    this.tape = { v: VERSION, id: `t${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, map: m.map.meta.id, mapName, mode: m.rules.mode, at: Date.now(), people: {}, frames: [], marks: [], length: 0 };
    if (m.siege) this.wins = [...m.siege.wins];
  }
  private who(f: Fighterish): number { if (!this.seen.has(f.id)) { this.seen.add(f.id); this.tape.people[f.id] = { name: f.name || (f.kind === 'me' ? 'Сен' : `#${f.id}`), team: f.team, me: f.kind === 'me', bot: f.kind === 'bot' }; } else this.tape.people[f.id]!.team = f.team; return f.id; }
  private round(): number { return this.m.siege?.round ?? 0; }
  /** Called after every step of the match. */
  sample(): void {
    const t = this.m.time; this.tape.length = t; if (t < this.next) return; this.next = t + STEP;
    const p: number[][] = []; for (const f of this.m.all) { if (f.dead > 0 || f.hp <= 0) continue; const q = f.player.pos; p.push([this.who(f), r1(q.x), r1(q.y), r1(q.z), r1(f.yaw), r1(f.hp)]); }
    this.tape.frames.push({ t: Math.round(t * 100) / 100, p });
  }
  /** Called for every event of the match. */
  event(e: Eventish): void {
    const t = Math.round(this.m.time * 100) / 100;
    if (e.type === 'person' && e.e) return this.event(e.e);
    if (e.type === 'kill' && e.who) {
      const dead = e.who as Fighterish, by = e.by ?? null, place = placeAt(this.m.map, dead.player.pos as never);
      this.tape.marks.push({ k: 'kill', t, who: this.who(dead), by: by ? this.who(by) : null, w: e.w?.id ?? null, head: !!e.head, at: at3(dead.player.pos), from: by ? at3(by.player.pos) : null, place: place ? place.kk : null, round: this.round() });
    } else if (e.type === 'bomb' && e.what && e.what !== 'beep' && e.p) {
      this.tape.marks.push({ k: 'bomb', t, what: e.what, who: e.who ? this.who(e.who as Fighterish) : null, at: at3(e.p), site: e.site ?? null, round: this.round() });
    } else if (e.type === 'siege' && e.stage === 'over' && this.m.siege) {
      const w = this.m.siege.wins, side = w[0]! > this.wins[0]! ? 1 : w[1]! > this.wins[1]! ? 2 : 0; this.wins = [...w];
      const cause = [...this.tape.marks].reverse().find((q) => q.k === 'bomb' && q.round === this.round() && (q.what === 'blown' || q.what === 'defused'));
      this.tape.marks.push({ k: 'round', t, round: this.round(), side, cause: cause && cause.k === 'bomb' ? cause.what : 'fallen' });
    }
  }
  /** Worth keeping: something has happened in it. */
  get worth(): boolean { return this.tape.frames.length > 40 && this.tape.marks.some((q) => q.k === 'kill'); }
}

// ---------------------------------------------------------------- what a tape says
export interface Line { id: number; name: string; team: number; me: boolean; kills: number; deaths: number; heads: number; first: number; firstDeaths: number }
export function table(T: Tape): Line[] {
  const L = new Map<number, Line>(), of = (id: number): Line => { let l = L.get(id); if (!l) { const w = T.people[id] ?? { name: `#${id}`, team: 0, me: false, bot: true }; l = { id, name: w.name, team: w.team, me: w.me, kills: 0, deaths: 0, heads: 0, first: 0, firstDeaths: 0 }; L.set(id, l); } return l; };
  for (const id of Object.keys(T.people)) of(+id);
  const opened = new Set<number>();
  for (const q of T.marks) if (q.k === 'kill') {
    of(q.who).deaths++;
    if (q.by !== null && q.by !== q.who && T.people[q.by]?.team !== T.people[q.who]?.team) { const b = of(q.by); b.kills++; if (q.head) b.heads++; if (!opened.has(q.round)) { opened.add(q.round); b.first++; of(q.who).firstDeaths++; } }
  }
  return [...L.values()].sort((a, b) => a.team - b.team || b.kills - a.kills || a.deaths - b.deaths);
}
/** Places, by how often somebody fell there. */
export function deathPlaces(T: Tape, who: number | null = null): [string, number][] {
  const n = new Map<string, number>(); for (const q of T.marks) if (q.k === 'kill' && (who === null || q.who === who) && q.place) n.set(q.place, (n.get(q.place) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]);
}
/** A few plain sentences about the match, for whoever played it. */
export function findings(T: Tape): string[] {
  const out: string[] = [], me = Object.entries(T.people).find(([, w]) => w.me), rows = table(T), rounds = T.marks.filter((q) => q.k === 'round') as Extract<Mark, { k: 'round' }>[];
  if (me) {
    const id = +me[0], line = rows.find((l) => l.id === id)!, places = deathPlaces(T, id);
    out.push(`Сен ${line.kills} рет құлаттың, ${line.deaths} рет құладың${line.kills ? `, оның ${Math.round((line.heads / line.kills) * 100)}% басқа тию` : ''}.`);
    if (places[0] && places[0][1] >= 2) out.push(`Ең жиі құлаған жерің - «${places[0][0]}» (${places[0][1]} рет). Ол жерге басқа жолмен не досыңмен бірге кіріп көр.`);
    if (line.firstDeaths >= 2) out.push(`Раундтың бірінші дуэлінде ${line.firstDeaths} рет құладың: алға жалғыз шықпа, бірінші болып мылтықпен емес, гранатамен ашып көр.`);
    if (line.first >= 2) out.push(`${line.first} раундта бірінші құлаттың: бұл раундты ашатын ойыншының ісі.`);
    const team = me[1].team;
    if (rounds.length >= 3) {
      const firstBy = new Map<number, number>(); for (const q of T.marks) if (q.k === 'kill' && q.by !== null && !firstBy.has(q.round) && T.people[q.by]?.team !== T.people[q.who]?.team) firstBy.set(q.round, T.people[q.by]?.team ?? 0);
      let opened = 0, won = 0; for (const r of rounds) if (firstBy.get(r.round) === team) { opened++; if (r.side === team) won++; }
      if (opened >= 2) out.push(`Сенің командаң бірінші құлатқан ${opened} раундтың ${won}-ін ұтты.`);
    }
  }
  const blown = rounds.filter((r) => r.cause === 'blown').length, defused = rounds.filter((r) => r.cause === 'defused').length;
  if (rounds.length) out.push(`${rounds.length} раунд: ${rounds.filter((r) => r.side === 1).length} - шабуылдаушылар, ${rounds.filter((r) => r.side === 2).length} - қорғаушылар${blown ? `, бомба ${blown} рет жарылды` : ''}${defused ? `, ${defused} рет залалсыздандырылды` : ''}.`);
  return out;
}
/** Where somebody is at a moment, between two frames. */
export function positions(T: Tape, t: number): Map<number, [number, number, number, number, number]> {
  const F = T.frames, out = new Map<number, [number, number, number, number, number]>(); if (!F.length) return out;
  let lo = 0, hi = F.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (F[mid]!.t <= t) lo = mid; else hi = mid - 1; }
  const a = F[lo]!, b = F[Math.min(F.length - 1, lo + 1)]!, k = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 0, next = new Map(b.p.map((q) => [q[0]!, q]));
  for (const q of a.p) {
    const n = next.get(q[0]!), turn = n ? ((((n[4]! - q[4]!) % 360) + 540) % 360) - 180 : 0;
    out.set(q[0]!, n ? [q[1]! + (n[1]! - q[1]!) * k, q[2]! + (n[2]! - q[2]!) * k, q[3]! + (n[3]! - q[3]!) * k, q[4]! + turn * k, q[5]!] : [q[1]!, q[2]!, q[3]!, q[4]!, q[5]!]);
  }
  return out;
}

// ---------------------------------------------------------------- keeping tapes on this device
const DB = 'qamal-tapes', STORE = 'tapes';
function open(): Promise<IDBDatabase> { return new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
async function tx<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> { const db = await open(); try { return await new Promise<T>((ok, no) => { const r = act(db.transaction(STORE, mode).objectStore(STORE)); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); } finally { db.close(); } }
export async function keepTape(T: Tape): Promise<void> {
  await tx('readwrite', (s) => s.put(T));
  const all = await tapes(); for (const old of all.slice(KEEP)) await tx('readwrite', (s) => s.delete(old.id));
}
export const tapes = async (): Promise<Tape[]> => ((await tx('readonly', (s) => s.getAll())) as Tape[]).sort((a, b) => b.at - a.at);
export const forgetTape = (id: string): Promise<unknown> => tx('readwrite', (s) => s.delete(id));
