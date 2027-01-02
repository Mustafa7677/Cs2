/** The page of the cup: three goblets to choose from, then the tree with everybody in it beside the next match, and in the end who has won. */
import type { Career } from '../Game/career.ts';
import { OWN, type Cup } from '../Game/cup.ts';
import type { Clash } from '../Game/teams.ts';
import { crest, goblet } from './crests.ts';
import { GRAILS, grailsOf, groundsOf, questOf, ROUNDS, toldAt, treeOf, verdictOf, versusOf, type Line } from './cupMath.ts';
import { button, el } from './dom.ts';
import { picture, townName } from './menu.ts';
import { sign } from './signs.ts';
import { say } from './text.ts';

/** What can be asked for here. */
export interface CupDeeds { /** The cup in which the player is. */ cup(): Cup | null; /** Draws one of this kind. */ enter(tier: number): void; /** Gives it up, or puts away one that is over. */ quit(): void; /** Plays its next match in this town. */ clash(town: string): void; /** What is played now is a match of the cup. */ against(): Clash | null; career(): Career; town(): string }
/** Seconds: from one team to the next when a cup is drawn, and from one thing that has happened to the next. */
const DRAWN = 0.1, TOLD = 0.6;
/** For so long the way out waits for a second press, ms. */
const SURE = 4000;

export class CupPage {
  /** What the tree shows as it happens when it is seen next. */ fresh: 'drawn' | 'played' | null = null; private d: CupDeeds; private again: () => void; /** The town that is chosen for the next match. */ private place = '';
  constructor(deeds: CupDeeds, again: () => void) { this.d = deeds; this.again = again; }
  open(): Node[] { const c = this.d.cup(), { fresh } = this; this.fresh = null; return c ? [this.tree(c, fresh), verdictOf(c) ? this.end(c) : this.next(c)] : [this.choose()]; }

  /** What can be played for. */
  private choose(): HTMLElement {
    const box = el('div', 'grails', ...grailsOf(this.d.career().cups).map((g, i) => { const b = button('grail', () => { this.d.enter(i); this.fresh = 'drawn'; this.again(); }, goblet(i), el('span', 'words', el('b', '', g.name), el('span', '', g.strength), el('span', '', g.prize), g.won ? el('small', '', say('wonTimes', g.won)) : null)); b.dataset.tier = String(i); if (!i) b.dataset.start = ''; return b; })); box.setAttribute('role', 'group'); box.setAttribute('aria-label', say('cups'));
    return el('section', 'cups', el('p', 'lead', say('cupLead')), box);
  }
  /** Everybody, stage by stage; what has just happened comes in one after the other. */
  private tree(c: Cup, fresh: 'drawn' | 'played' | null): HTMLElement {
    const comes = (e: HTMLElement, at: number | null): HTMLElement => { if (at !== null) { e.classList.add('comes'); e.style.setProperty('--at', `${at.toFixed(2)}s`); } return e; }, end = verdictOf(c);
    const line = (l: Line, stage: number, n: number): HTMLElement => { const named = toldAt(c, fresh, stage, false), ended = toldAt(c, fresh, stage, true); return el('p', `${l.id === OWN ? 'own' : ''}${l.won === null ? '' : l.won ? ' won' : ' out'}`, l.id ? comes(el('span', '', crest(l.id), el('b', '', l.name)), named === null ? null : named * TOLD + n * DRAWN) : null, l.score === null ? null : comes(el('i', '', String(l.score)), ended === null ? null : ended * TOLD)); };
    return el('section', 'panel tree', ...treeOf(c).map((l, s) => el('section', 'leg', el('h3', l.some((d) => d.next) ? 'now' : '', say(ROUNDS[s]!)), el('ol', '', ...l.map((d, i) => { const own = d.lines.find((x) => x.id === OWN), e = el('li', `vie${d.next ? ' next' : ''}${own ? ' mine' : ''}${own?.won ? ' through' : ''}`, ...d.lines.map((x, k) => line(x, s, i * 2 + k))); if (s === ROUNDS.length - 1) e.append(goblet(c.tier, !end || end.won), el('small', '', say(GRAILS[c.tier]!))); return e; })))));
  }
  /** The next match: against whom, and where the player would like to have it. */
  private next(c: Cup): HTMLElement {
    const v = versusOf(c)!, all = groundsOf(c), free = all.filter((g) => !g.refused).map((g) => g.id); if (!free.includes(this.place)) this.place = free.includes(this.d.town()) ? this.d.town() : free[0]!;
    const see = (): void => box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === this.place))), box = el('div', 'grounds', ...all.map(({ id, refused }) => { const b = button('ground', () => { this.place = id; see(); }, picture(id), el('span', '', townName(id))); b.dataset.id = id; b.disabled = refused; if (refused) { b.title = say('ruledOut'); b.append(el('span', 'unseen', say('ruledOut'))); } return b; })); box.setAttribute('role', 'group'); box.setAttribute('aria-label', say('town')); see();
    const go = button('go', () => this.d.clash(this.place), say('playNow')), out = button('quit', () => { if (out.dataset.sure === undefined) { out.dataset.sure = ''; out.textContent = say('sureGive'); setTimeout(() => { delete out.dataset.sure; out.textContent = say('giveUp'); }, SURE); } else { this.d.quit(); this.again(); } }, say('giveUp')); go.dataset.start = '';
    return el('section', 'panel rivalry', el('div', 'versus', crest(v.id), el('div', '', el('p', 'soft', v.stage), el('h2', '', v.name), el('p', '', v.line), el('p', 'soft starry', say('starOf', v.star)))), el('ol', 'squad', ...v.players.map((p, i) => el('li', '', i ? null : sign('star'), el('span', '', p)))), el('p', 'lead', say('pickGround')), box, el('div', 'last', out, go));
  }
  private end(c: Cup): HTMLElement { const v = verdictOf(c)!, go = button('go', () => { this.d.quit(); this.again(); }, say('newCup')); go.dataset.start = ''; return el('section', `panel verdict${v.won ? ' gained' : ''}`, v.won ? goblet(c.tier) : crest(v.champion), el('h2', '', v.head), el('p', 'lead', v.line), go); }
}

/** The way to the cup from the first page. */
export function quest(c: Cup | null, open: () => void): HTMLButtonElement { const q = questOf(c), b = button('quest', open, 'team' in q.picture ? crest(q.picture.team) : goblet(q.picture.tier, q.picture.won), el('span', '', el('b', '', q.head), el('span', '', q.line))); b.dataset.to = 'cup'; return b; }
