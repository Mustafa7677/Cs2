/** The end of a match over the picture: a strip of carpet unrolls across it with the word and the score; the best moment is shown once more with a line for everybody who falls in it; then every winner has their name and what they are praised for under their feet. */
import type { Client } from '../Client/client.ts';
import type { Match } from '../Game/match.ts';
import { clamp, v3 } from '../Physics/vec.ts';
import type { Film } from '../Replay/film.ts';
import { calm, el, press } from './dom.ts';
import { Feats } from './feats.ts';
import { crest } from './crests.ts';
import { creditsOf, headOfEnd, platesOf, praiseOf, type Head } from './finaleMath.ts';
import { glass } from './glass.ts';
import { told } from './keyNames.ts';
import { nameOf, sideOf } from './lines.ts';
import { onScreen } from './matchMath.ts';
import { shape, sign } from './signs.ts';
import { say } from './text.ts';

/** Seconds in which the picture grows dark before it changes, and bright after that. */
const DARK = 0.3, BRIGHT = 0.45;
/** The best one is named from so many seconds on after the winners have come, the others from then on, one after another. */
const FIRST = 0.5, OTHERS = 3.1, EACH = 0.16;
/** The widest and the narrowest plate, CSS pixels, and how wide the one of the best is at least while they stand alone in the picture. */
const WIDE = 300, NARROW = 72, ALONE = 220;

export class Finale {
  readonly root = el('section', 'finale'); private c: Client; private fingers: boolean; private dusk = el('i', 'dusk'); private cloth = el('header', 'cloth'); private list = el('ol', 'winners'); private pass = el('p', 'pass'); private plates: { e: HTMLElement; from: number }[] = []; private was = ''; /** Who falls in the film, how many of them have fallen by now, and the ornament that grows with them. */ private credits = el('ol', 'credits'); private fell = 0; private feats = new Feats();
  constructor(c: Client, fingers: boolean) { this.c = c; this.fingers = fingers; this.root.hidden = true; this.root.setAttribute('role', 'status'); this.root.append(this.dusk, this.cloth, this.credits, this.list, this.feats.root, this.pass); press(this.root, () => c.podium.skip()); }
  /** Call once per picture. */
  frame(m: Match | null, dt: number): void {
    const p = this.c.podium, on = !!m && p.on, { film } = this.c; if (this.root.hidden === on) this.root.hidden = !on; if (!on) { this.was = ''; return; } if (this.was !== p.state) { this.was = p.state; if (film) this.praise(film, m); else if (p.state === 'moment') this.open(m); else this.name(m); }
    const { since } = p; this.dusk.style.opacity = (film ? film.dusk : p.darkens ? clamp(since < 0 ? 1 + since / DARK : 1 - since / BRIGHT, 0, 1) : 0).toFixed(3); if (film) this.count(film, dt); if (p.state !== 'row') return; const cam = this.c.first.cam, a = this.c.g.aspect;
    const at = p.stands.map((s) => { const q = onScreen(cam, a, v3(s.x, s.y, p.spot![2])); return q ? q.x * glass.w : null; }), room = platesOf(at.map((x, i) => x ?? 1e5 * (i + 1)));
    this.plates.forEach(({ e, from }, i) => { const x = at[i] ?? null, show = since >= from && x !== null; if (e.hidden === show) e.hidden = !show; if (x === null) return; const wide = clamp(room[i]!, NARROW, WIDE); e.style.setProperty('--wide', `${(i ? wide : Math.max(wide, ALONE * clamp(OTHERS - since, 0, 1))).toFixed(1)}px`); e.style.transform = `translateX(${x.toFixed(1)}px) translateX(-50%)`; });
  }
  /** The last moment: the word and the score. */
  private open(m: Match): void {
    const h = headOfEnd(m), n = (x: Head['score'][number]): HTMLElement => el('b', sideOf(x.side), String(x.n)), [a, b] = h.score, club = (x: Head['score'][number]): SVGSVGElement | null => (x.club ? crest(x.club) : null); this.root.className = `finale ${h.won ? 'won' : 'lost'}`; this.list.replaceChildren(); this.credits.replaceChildren(); this.plates = []; this.pass.textContent = '';
    this.cloth.className = 'cloth'; this.cloth.replaceChildren(el('h2', '', h.word), a && b ? el('p', 'final', club(a), n(a), el('i', '', ':'), n(b), club(b)) : el('p', 'final', h.below)); if (!calm()) this.cloth.classList.add('unrolls');
  }
  /** The best moment: whose it is, and a line for everybody who falls in it. */
  private praise(f: Film, m: Match): void {
    const c = creditsOf(f.clip, m.all); this.root.className = 'finale film'; this.fell = 0; this.feats.root.hidden = true; this.pass.textContent = this.fingers ? say('touchOn') : told('keyOn');
    this.cloth.className = `cloth small ${sideOf(c.side)}`; this.cloth.replaceChildren(el('p', '', say('filmHead')), el('h2', c.me ? 'me' : '', c.name), ...(c.odds ? [el('p', 'against', say('filmOdds', c.odds))] : []));
    this.credits.replaceChildren(...c.falls.map((x) => { const e = el('li', sideOf(x.side), ...(x.what === 'defused' ? [sign('pliers'), sign('bomb')] : [...(x.w ? [shape(x.w)] : []), ...x.signs.map((n) => sign(n)), el('b', x.me ? 'me' : '', x.name)])); e.hidden = true; return e; }));
  }
  /** One after another they fall again. */
  private count(f: Film, dt: number): void { const n = f.fallen; if (n !== this.fell) { this.fell = n; [...this.credits.children].forEach((e, i) => { (e as HTMLElement).hidden = i >= n; }); const d = f.clip.falls[n - 1]; if (d?.what === 'fall') this.feats.show({ n: f.clip.falls.slice(0, n).filter((x) => x.what === 'fall').length, head: d.head, all: false }); } this.feats.frame(dt, true); }
  /** The winners: whose victory it is, and who they are. */
  private name(m: Match): void {
    const h = headOfEnd(m), { people } = this.c.podium; this.credits.replaceChildren(); this.feats.root.hidden = true; this.root.classList.remove('film'); this.root.classList.add('parade'); this.cloth.className = `cloth small ${sideOf(h.side)}`; this.cloth.replaceChildren(el('h2', '', h.line), ...(h.score.length ? [el('p', 'final', ...[...h.score].sort((a, b) => Number(b.side === h.side) - Number(a.side === h.side)).flatMap((x, i) => [i ? el('i', '', ':') : null, el('b', sideOf(x.side), String(x.n))]))] : [])); this.pass.textContent = this.fingers ? say('touchPass') : told('keyPass');
    this.plates = people.map((w, i) => { const { title, number } = praiseOf(w), e = el('li', `${i ? '' : 'best '}${w.honour ?? ''}${w.f === m.me ? ' me' : ''}`, el('b', '', ...(w.honour === 'captain' ? [sign('cup')] : !i || w.honour === 'best' ? [sign('star')] : []), el('span', '', nameOf(w.f))), title ? el('span', '', title) : null, number ? el('small', '', number) : null); e.hidden = true; return { e, from: i ? OTHERS + i * EACH : FIRST }; }); this.list.replaceChildren(...this.plates.map((x) => x.e));
  }
}
