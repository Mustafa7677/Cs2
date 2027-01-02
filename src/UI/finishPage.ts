/** The page on which a weapon gets its ornament: squares to choose from, the weapon itself to turn about, and what opens the ornaments that are not earned yet. */
import type { Stand } from '../Client/showcase.ts';
import { dressable, FINISHES, finishesOf, wearOf, type Career } from '../Game/career.ts';
import { finishPicture } from '../Models/finishes.ts';
import { weapon } from '../Weapons/defs.ts';
import { finishName, needOf } from './careerMath.ts';
import { meter } from './careerPage.ts';
import { button, el, finger } from './dom.ts';
import { RACK } from './outfitMath.ts';
import { sign } from './signs.ts';
import { say } from './text.ts';

export interface FinishDeeds { career(looks?: boolean): Career; /** Puts an ornament on a weapon; null takes it away. */ wear(gun: string, finish: string | null): void; /** The same on everything for which it is open. */ wearAll(finish: string | null): void; signal(kind: 'press' | 'hover'): void }
/** Every weapon that can wear one, in the order of the shelves. */
export const BENCH: readonly string[] = [...RACK.primary, ...RACK.sidearm, 'qanjar'].filter(dressable);
/** Points along the side of a square on the page. */
const FINE = 112;
/** It sways so many degrees to each side, this fast; after a finger has turned it, it rests so many seconds. Degrees per CSS pixel of the finger. */
const SWAY = 24, PACE = 0.55, REST = 2.5, GRIP = 0.45, STEEP = 62;

export class FinishPage {
  /** The weapon on the page. */ gun = 'qasqyr'; private d: FinishDeeds; /** What is looked at; it need not be open. */ private shown: string | null = null; private box = el('div', 'inks'); private place = el('div', 'stand'); private about = el('section', 'panel'); private squares = new Map<string, HTMLCanvasElement>(); private t = 0; private idle = 0; private turned = { yaw: 0, pitch: 0 }; private held: { x: number; y: number } | null = null; /** It has just been put on everything. */ private all = false;
  constructor(d: FinishDeeds) {
    this.d = d; finger(this.place, (e) => { this.held = { x: e.clientX, y: e.clientY }; this.turned.yaw = this.yaw; this.idle = REST; }, (e) => { const h = this.held; if (!h) return; this.turned.yaw += (e.clientX - h.x) * GRIP; this.turned.pitch = Math.max(-STEEP, Math.min(STEEP, this.turned.pitch + (e.clientY - h.y) * GRIP)); this.held = { x: e.clientX, y: e.clientY }; this.idle = REST; }, () => { this.held = null; });
  }
  /** The swaying begins where the finger has let go. */
  private get yaw(): number { return this.turned.yaw + SWAY * Math.sin(this.t * PACE); }
  /** What the picture behind the page has to show now. */
  look(dt: number): Stand | null {
    if (this.idle > 0) { if (!this.held) this.idle -= dt; if (this.idle <= 0) { this.turned.yaw -= SWAY * Math.sin(this.t * PACE); } } else { this.t += dt; this.turned.pitch += (8 - this.turned.pitch) * Math.min(1, dt * 1.5); }
    const r = this.place.getBoundingClientRect(), w = innerWidth, h = innerHeight; if (r.width < 8 || r.height < 8) return null; return { gun: this.gun, finish: this.shown, yaw: this.idle > 0 ? this.turned.yaw : this.yaw, pitch: this.turned.pitch, x: r.left / w, y: r.top / h, w: r.width / w, h: r.height / h };
  }
  open(gun = this.gun): Node[] { this.pick(gun); return [this.box, this.place, this.about]; }
  private pick(gun: string): void { this.gun = BENCH.includes(gun) ? gun : BENCH[0]!; this.shown = wearOf(this.d.career(), this.gun); this.all = false; this.draw(); }
  private square(id: string): HTMLCanvasElement { let c = this.squares.get(id); if (!c) this.squares.set(id, (c = finishPicture(id, FINE))); return c; }
  private draw(): void {
    const c = this.d.career(), list = finishesOf(c, this.gun), on = wearOf(c, this.gun), had = this.box.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.ink : null, one = (id: string, open: boolean, ...inside: (Node | null)[]): HTMLButtonElement => { const b = button(open ? '' : 'shut', () => this.tap(id, open), ...inside, open ? null : sign('lock')); b.dataset.ink = id; b.setAttribute('aria-pressed', String((on ?? '') === id)); b.classList.toggle('seen', (this.shown ?? '') === id); b.setAttribute('aria-label', id ? finishName(id) : say('plain')); if ((this.shown ?? '') === id) b.dataset.start = ''; return b; };
    this.box.replaceChildren(one('', true, el('span', 'plain')), ...list.map((f) => one(f.id, f.open, this.square(f.id)))); if (had !== null && had !== undefined) this.box.querySelector<HTMLElement>(`[data-ink="${had}"]`)?.focus({ preventScroll: true });
    const f = list.find((x) => x.id === this.shown), def = FINISHES.find((x) => x.id === this.shown), step = (by: number): void => this.pick(BENCH[(BENCH.indexOf(this.gun) + by + BENCH.length) % BENCH.length]!), turn = (by: number, kind: 'back' | 'next', word: 'prevOne' | 'nextOne'): HTMLButtonElement => { const b = button('', () => step(by), sign(kind)); b.setAttribute('aria-label', say(word === 'prevOne' ? 'gunBefore' : 'gunAfter')); return b; };
    this.about.replaceChildren(el('div', 'which', turn(-1, 'back', 'prevOne'), el('b', '', weapon(this.gun).name), turn(1, 'next', 'nextOne')), el('h2', '', this.shown ? finishName(this.shown) : say('plain')), el('p', 'lead', !def || !f ? say('plainLine') : f.open ? say(def.need.gun ? 'ownLine' : 'openLine') : needOf(def.need)),
      ...(f && !f.open && f.of > 1 ? [el('span', 'far', meter(f.have / f.of, 'gold'), el('b', '', `${f.have} / ${f.of}`))] : []), ...(!f || (f.open && !def!.need.gun) ? [this.all ? el('p', 'lead soft', say('onAllDone')) : button('row', () => { this.d.wearAll(this.shown); this.all = true; this.draw(); }, say(this.shown ? 'onAll' : 'offAll'))] : []));
  }
  private tap(id: string, open: boolean): void { this.shown = id || null; this.all = false; if (open) this.d.wear(this.gun, this.shown); this.draw(); }
}
