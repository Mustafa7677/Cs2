/** Lets the session be heard. Silent until the first click, as browsers demand. */
import { STARTERS } from '../Audio/bank.ts';
import { caseCue, cuesOf, handCue, handCueAt, ringCue, roomAt, type Cue } from '../Audio/cues.ts';
import { maker } from '../Audio/hire.ts';
import { Mixer, type Levels, type Loop } from '../Audio/mixer.ts';
import { Band, BAND_KEYS, LAST, pieceFor, SAID_BETTER, type Piece } from '../Audio/score.ts';
import { Shelf } from '../Audio/shelf.ts';
import type { AmbienceKind } from '../Audio/synth.ts';
import { Player } from '../Audio/tune.ts';
import { Speaker, wordOf, type Word } from '../Audio/voice.ts';
import type { CaseKind } from '../Effects/cases.ts';
import type { Blaze } from '../Game/flames.ts';
import type { Match } from '../Game/match.ts';
import type { GameEvent, Session, Stage } from '../Game/session.ts';
import { forwardVec, smooth, type V3 } from '../Physics/vec.ts';
import type { CameraState } from '../Rendering/renderer.ts';

/** How far a fire of a grenade is heard, HU, and how loud it is at its place. */
const FIRE = { far: 1300, gain: 1.5 };
/** Milliseconds until the recording of the voice is asked for again when it could not be had; seconds for which the bomb drowns every word. */
const AGAIN = 30_000, ROAR = 1.3;
/** What is left of the height of a sound when time nearly stands still. */
const DEEP = 0.68;

export class Sound {
  /** How fast time goes by. What belongs to the world is deeper while it goes slowly. */ pace = 1; mixer: Mixer | null = null; readonly shelf: Shelf; private stage: Stage; private cam: CameraState; private hrtf: boolean; private volume: Levels = { master: 0.8, effects: 1, ambience: 0.7, music: 0.5, band: 0.7, voice: 0.8 }; private loops: { l: Loop; p: V3 }[] = []; private wind: Loop | null = null; private since = 1; private turn = 0; private mute = false; private dazed = 0; private fires = new Map<Blaze, Loop>(); /** The tune of the menu is wanted. */ tune = false; private player = new Player(); /** What is played during a match, and the place where it is played. */ private band = new Band(); private stand: GainNode | null = null; private speaker = new Speaker(); /** All that the voice can say is cut out of this. */ private words: AudioBuffer | null = null; private askAt = 0;
  /** Seconds until whoever listens sees and hears again after a flash. */ dull = (): number => this.game.blind;
  /** `takes`: at most so many recordings of the same thing. */
  constructor(stage: Stage, cam: CameraState, hrtf: boolean, takes = Infinity) { this.stage = stage; this.cam = cam; this.hrtf = hrtf; this.shelf = new Shelf(maker, takes); this.shelf.refused = (e) => this.fail(e); this.shelf.prepare([...STARTERS(stage.game.arms.items.map((i) => i.w.id)), 'air:fire']); this.learnTown(); }
  private get game(): Session { return this.stage.game; }
  /** Call from a click or key press. */
  start(): void {
    if (this.mute || typeof AudioContext === 'undefined') return; if (this.mixer) { void this.mixer.ctx.resume().catch(() => {}); return; } this.safe(() => this.open());
  }
  /** Nothing that a sound device refuses may stop the game: it goes on in silence. */
  private safe(f: () => void): void { try { f(); } catch (e) { this.fail(e); } }
  private fail(e: unknown): void { console.error(e); this.mute = true; this.close(); }
  private open(): void {
    const m = (this.mixer = new Mixer(this.shelf, this.hrtf)); void m.ctx.resume().catch(() => {}); m.levels(this.volume); m.enter('court'); this.place(m); this.wind = m.loop('wind', 5, null, 0, 0.12);
  }
  private place(m: Mixer): void { this.game.map.emitters.forEach((e, i) => { this.loops.push({ l: m.loop(e.sound as AmbienceKind, i, e.pos, e.radius, e.gain), p: e.pos }); }); }
  /** The endless sounds of this town, and how its rooms answer. */
  private learnTown(): void { const { emitters, reverbs } = this.game.map; this.shelf.prepare([...new Set([...emitters.map((e) => `air:${e.sound}`), ...reverbs.map((r) => `room:${r.kind}`)])]); }
  /** Another town sounds differently. */
  move(): void { this.learnTown(); const m = this.mixer; if (!m) return; this.safe(() => { for (const o of this.loops.splice(0)) o.l.stop(); for (const l of this.fires.values()) l.stop(); this.fires.clear(); this.place(m); }); }
  set levels(l: Levels) { this.volume = { ...l }; this.safe(() => this.mixer?.levels(l)); }
  close(): void { void this.mixer?.ctx.close().catch(() => {}); this.mixer = this.stand = null; this.band.stop(); this.fires.clear(); }
  /** Falls asleep with the page. */
  sleep(on: boolean): void { const c = this.mixer?.ctx; if (c) void (on ? c.suspend() : c.resume()).catch(() => {}); }

  /** `nth`: how many the player has brought down in a row by now. */
  on(e: GameEvent, nth = 1): void { if (!this.mixer) return; const sung = this.conduct(e); for (const c of cuesOf(e, this.cam, nth)) if (!sung || !SAID_BETTER.includes(c.key)) this.play(c); const w = wordOf(e, this.game); if (w) this.tell(w, e.type === 'siege' && this.blown ? ROAR : 0); }
  private get blown(): boolean { return (this.game as Partial<Match>).siege?.cause === 'blown'; }
  /** The voice says it, when somebody wants to hear it and its recording is there. */
  tell(w: Word, wait = 0): void { const m = this.mixer, { words } = this; if (m && words && this.volume.voice > 0) this.safe(() => { const s = this.speaker.ask(w, m.ctx.currentTime + wait); if (s) m.speak(words, s); }); }
  /** A piece begins with what happens, or ends with it; true when one begins. */
  private conduct(e: GameEvent): boolean { const g = this.game as Partial<Match>, p = g.me && !this.tune ? pieceFor(e, g as Match) : undefined; if (p === undefined) return false; this.strike(p); return !!this.band.playing; }
  /** A piece that nothing in the match has asked for; or nothing is played any more. */
  score(p: Piece | null): void { if (!this.tune) this.strike(p); }
  private strike(p: Piece | null, gone = 0): void { const m = this.mixer; if (!m) return; this.safe(() => { if (this.stand) m.hush(this.stand); this.stand = null; this.band.stop(); if (p && this.volume.band > 0) { this.stand = m.stage(); this.band.play(p, m.ctx.currentTime, gone); } }); }
  /** The notes that are due; the last seconds of a round have their own, wherever its clock stands. */
  private perform(m: Mixer): void {
    const s = (this.game as Partial<Match>).siege, last = !!s && !this.stage.paused && !s.rest && (s.stage === 'hunt' || s.stage === 'ticking') && s.left < LAST && s.left > 0, plays = this.band.playing; if (this.tune || !this.volume.band || (!last && plays === 'ten')) { if (this.stand) this.strike(null); return; }
    if (last && plays !== 'ten') this.strike('ten', LAST - s.left); if (this.stand && m.ctx.state === 'running') for (const b of this.band.ask(m.ctx.currentTime)) m.beat(b, b.when, this.stand);
  }
  /** The instruments are there before the match begins. */
  tuneUp(): void { this.shelf.prepare(BAND_KEYS); }
  /** The game neither waits for the recording nor needs it. */
  private learn(m: Mixer): void { const now = performance.now(); if (this.words || !this.volume.voice || now < this.askAt) return; this.askAt = now + AGAIN; void fetch(`${import.meta.env.BASE_URL}voice/kk.mp3`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then((f) => m.decode(f)).then((b) => { this.words = b; }).catch(() => {}); }
  private play(q: Cue): void { const m = this.mixer, k = q.signal ? 1 : DEEP + (1 - DEEP) * this.pace, c = k < 1 ? { ...q, rate: (q.rate ?? 1) * k } : q; if (m) this.safe(() => m.play(c, c.at ? !this.game.world.visible(this.cam, { x: c.at.x + (this.cam.x - c.at.x) * 0.02, y: c.at.y + (this.cam.y - c.at.y) * 0.02, z: c.at.z + 1 + (this.cam.z - c.at.z) * 0.02 }) : false)); }
  hands(name: string): void { if (name !== 'case') this.play(handCue(name)); }
  /** The hands of somebody else at work. */
  handsAt(name: string, p: V3): void { const c = name === 'case' ? null : handCueAt(name, p, this.cam); if (c) this.play(c); }
  readonly case = (k: CaseKind, p: V3, speed: number, surface: number): void => this.play(caseCue(k, p, speed, surface));
  signal(key: 'press' | 'hover' | 'news'): void { this.play({ key, gain: { press: 0.4, hover: 0.2, news: 0.5 }[key], signal: true }); }
  /** A weapon that is new in the hands. */
  weapon(id: string): void { this.shelf.prepare([`shot:${id}`]); }

  frame(dt: number): void { this.shelf.work(4, dt); if (this.mixer) this.safe(() => this.follow(this.mixer!, dt)); }
  /** Without a menu, or with its slider at nothing, not a note is struck. */
  private hum(m: Mixer): void { const on = this.tune && this.volume.music > 0; m.sing(on); if (!on) this.player.stop(); else if (m.ctx.state === 'running') for (const n of this.player.ask(m.ctx.currentTime)) m.note(n, n.when); }
  /** After a flash the ears ring, and all else is dull until the eyes see again. */
  private daze(m: Mixer): void { const b = this.dull(); if (b > this.dazed + 0.3) this.play(ringCue(b)); this.dazed = b; m.deafen(smooth(b / 1.8)); }
  /** Every fire on the ground crackles as long as it burns. */
  private burn(m: Mixer): void {
    const { air, world } = this.game, t = m.ctx.currentTime; for (const [f, l] of this.fires) if (!air.fires.includes(f)) { l.stop(); this.fires.delete(f); }
    for (const f of air.fires) { let l = this.fires.get(f); if (!l) this.fires.set(f, (l = m.loop('fire', this.fires.size + 3, f.pos, FIRE.far, 0, true))); l.gain.setTargetAtTime(FIRE.gain * f.heat, t, 0.1); m.muffle(l, !world.visible(this.cam, { x: f.pos.x, y: f.pos.y, z: f.pos.z + 30 })); }
  }
  private follow(m: Mixer, dt: number): void {
    const c = this.cam, f = forwardVec(c.pitch, c.yaw), u = forwardVec(c.pitch - 90, c.yaw); this.daze(m); this.hum(m); this.perform(m); this.learn(m); m.listen({ x: c.x, y: c.y, z: c.z, fx: f.x, fy: f.y, fz: f.z, ux: u.x, uy: u.y, uz: u.z });
    this.since += dt; if (this.since < 0.12) return; this.since = 0; const r = roomAt(this.game.map, c); m.enter(r); this.burn(m); this.wind?.gain.setTargetAtTime(r === 'court' ? 0.12 : 0.03, m.ctx.currentTime, 0.3);
    const o = this.loops[(this.turn = (this.turn + 1) % Math.max(1, this.loops.length))]; if (o) m.muffle(o.l, Math.hypot(o.p.x - c.x, o.p.y - c.y, o.p.z - c.z) > 40 && !this.game.world.visible(c, { x: o.p.x, y: o.p.y, z: o.p.z + 12 }));
  }
}
