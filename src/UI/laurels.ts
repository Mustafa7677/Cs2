/** What somebody has earned by playing: news one after another under the score, and all that a match has brought under its table. */
import type { Career, News, Result } from '../Game/career.ts';
import { finishPicture } from '../Models/finishes.ts';
import { meter } from './careerPage.ts';
import { gainOf, toldOf, type Told } from './careerMath.ts';
import { goblet } from './crests.ts';
import { calm, el } from './dom.ts';
import { medalSign, rankSign, sunSign } from './emblems.ts';
import { Teller } from './laurelMath.ts';
import { say } from './text.ts';

export interface LaurelDeeds { career(): Career; /** The next thing to be told. */ news(): News | null; /** What the match has brought, once it is over. */ result(): Result | null; /** Lets it be heard. */ signal(kind: 'news'): void }
/** Points along the side of an ornament; so many pieces of news stand under a table; milliseconds until a bar is full. */
const FINE = 64, MOST = 3, FILLS = 1100;

const pictureOf = ({ picture: p }: Told): Element => ('rank' in p ? rankSign(p.rank) : 'medal' in p ? medalSign(p.medal, p.grade) : 'finish' in p ? finishPicture(p.finish, FINE) : 'cup' in p ? goblet(p.cup) : sunSign(p.sign, p.metal));

/** The first pieces of news side by side, and how many more there are; nothing where nothing is new. */
export function freshList(news: readonly Told[]): HTMLElement | null { const l = news.slice(0, MOST).map((t) => { const e = el('li', '', pictureOf(t), el('span', '', el('small', '', t.head), t.line)); e.title = `${t.head}: ${t.line}`; return e; }), more = news.length - l.length; return l.length ? el('ul', 'fresh', ...l, more > 0 ? el('li', 'more', `+${more}`) : null) : null; }

export class Laurels {
  /** Stands under the score. */ readonly root = el('div', 'laurel'); private gain = el('footer', 'gain'); private d: LaurelDeeds; private teller: Teller<News>; /** The match whose sum is written down. */ private done: Result | null = null;
  constructor(d: LaurelDeeds) { this.d = d; this.teller = new Teller(() => d.news()); this.root.setAttribute('role', 'status'); this.root.hidden = true; }
  /** Call once per picture; `free`: nothing else stands under the score. */
  frame(dt: number, free: boolean): void { if (!this.teller.frame(dt, free)) return; const { now } = this.teller; this.root.hidden = !now; if (!now) return; const t = toldOf(now); this.root.replaceChildren(pictureOf(t), el('p', '', el('span', '', t.head), el('b', '', t.line))); this.d.signal('news'); }
  /** The match is over: its sum, with everything that nobody has read yet. Nothing where it did not count for the player. */
  sum(): HTMLElement | null { const r = this.d.result(); if (!r) return null; if (r !== this.done) { this.done = r; this.write(r, this.teller.rest().map(toldOf)); this.root.hidden = true; } return this.gain; }
  private write(r: Result, news: Told[]): void {
    const g = gainOf(r, this.d.career()), bar = meter(g.to, 'gold'); if (!calm()) bar.firstElementChild!.animate([{ scale: `${g.from} 1` }, { scale: `${g.to} 1` }], { duration: FILLS, delay: 350, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'backwards' });
    const fresh = freshList(news);
    this.gain.replaceChildren(...(g.rank ? [el('p', 'rank', rankSign(g.rank.index), el('span', '', g.rank.name), el('b', g.rank.up ? 'up' : 'down', g.rank.change))] : []), el('p', 'level', el('span', '', g.level), el('b', '', g.xp), bar), ...(fresh ? [fresh] : [])); this.gain.setAttribute('aria-label', say('career'));
  }
}
