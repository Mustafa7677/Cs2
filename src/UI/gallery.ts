/** Drawings of the weapons for the rack. They are made one by one while nothing else is to be done. */
import { covered, FINISH_LOOKS, finishPixels } from '../Models/finishes.ts';
import { weaponModel } from '../Models/weapons/index.ts';
import type { Wears } from '../Weapons/arms.ts';
import { el } from './dom.ts';
import { lengthOf, scaleIn, sideView, type Cover } from './sideView.ts';

/** Points along the side of an ornament. */
const FINE = 128;

export class Gallery {
  private made = new Map<string, HTMLCanvasElement>(); private queue: string[]; private ids: readonly string[]; /** Width of a tile, CSS pixels. */ private tile = 0; private worn: Wears = {}; private squares = new Map<string, Uint8Array>();
  constructor(ids: readonly string[]) { this.ids = ids; this.queue = []; }
  /** Tells how wide a tile is; drawings that are too small for it, or far too large, are made again. */
  fit(tile: number): void { if (tile < this.tile + 2 && tile > this.tile * 0.55) return; this.tile = tile; this.queue = [...this.ids]; }
  /** The ornaments of the player; whatever gets another one is drawn again. */
  set wears(w: Wears) { const was = this.worn; this.worn = w; if (this.tile) this.queue = [...new Set([...this.queue, ...this.ids.filter((id) => was[id] !== w[id])])]; }
  private cover(gun: string): Cover | null { const id = this.worn[gun], look = id ? FINISH_LOOKS[id] : undefined; if (!id || !look) return null; let px = this.squares.get(id); if (!px) this.squares.set(id, (px = finishPixels(id, FINE))); return { mats: covered(gun), px, n: FINE, size: look.size }; }
  of(id: string): HTMLCanvasElement { let c = this.made.get(id); if (!c) { c = el('canvas'); c.width = c.height = 1; this.made.set(id, c); } return c; }
  /** Makes the next drawing. False when all are there. */
  work(): boolean {
    const id = this.queue.shift(); if (!id) return false; const d = Math.min(2, devicePixelRatio || 1), m = weaponModel(id), p = sideView(m, scaleIn(this.tile, lengthOf(m)) * d, this.cover(id)), c = this.of(id); c.width = p.w; c.height = p.h; c.style.width = `${p.w / d}px`; c.style.height = `${p.h / d}px`; c.getContext('2d')!.putImageData(new ImageData(p.data, p.w, p.h), 0, 0); return true;
  }
}
