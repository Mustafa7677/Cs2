/** The ornament in the lower middle that grows with everybody whom the player brings down in a row. */
import type { Feat } from '../Game/row.ts';
import { el } from './dom.ts';
import { FEAT_BOX, featMark, featWord } from './featMath.ts';

/** Seconds for which the first one stays, one of several, and the last one of a whole side; and how long it takes to go. */
const FIRST = 1.5, NEXT = 2.4, ALL = 3.8, GOES = 0.28;

/** The ornament by itself. */
export function featPicture(n: number, head: boolean): SVGSVGElement { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', FEAT_BOX); s.innerHTML = featMark(n, head); return s; }

export class Feats {
  readonly root = el('div', 'feat'); private left = 0;
  constructor() { this.root.setAttribute('aria-hidden', 'true'); this.root.hidden = true; }
  show(f: Feat): void {
    const s = featPicture(f.all ? 5 : f.n, f.head), word = featWord(f); this.root.replaceChildren(...(word ? [el('b', '', word)] : []), s);
    this.root.className = `feat${f.all || f.n >= 5 ? ' all' : ''}`; this.root.hidden = false; this.left = f.all ? ALL : f.n > 1 ? NEXT : FIRST;
  }
  /** Call once per picture; `free`: the picture belongs to the one who plays. */
  frame(dt: number, free: boolean): void { if (this.root.hidden) return; this.left -= dt; this.root.classList.toggle('goes', this.left < GOES); if (this.left <= 0 || !free) this.root.hidden = true; }
}
