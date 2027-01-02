/** What somebody has earned by playing: the plate on the first page, and a page of its own with the rank, the tasks of the day, numbers, cups and medals. */
import { MEDALS, medalsOf, RANKS, rankOf, XP_DAY, XP_TASK, type Career } from '../Game/career.ts';
import { button, el } from './dom.ts';
import { cupsWon, ladderOf, levelLine, lineOf, medalName, statsOf, taskLines } from './careerMath.ts';
import { goblet } from './crests.ts';
import { medalSign, rankSign } from './emblems.ts';
import { sign } from './signs.ts';
import { number, say } from './text.ts';

export const meter = (share: number, kind = ''): HTMLElement => { const i = el('i'); i.style.scale = `${Math.max(0, Math.min(1, share))} 1`; return el('span', `meter ${kind}`, i); };
const tasks = (c: Career): HTMLElement => el('ul', 'tasks', ...taskLines(c).map((t) => el('li', t.done ? 'done' : '', el('span', '', t.text), t.done ? sign('check') : el('b', '', t.have), meter(t.share))));

/** The plate on the first page. */
export function badge(c: Career, name: string, open: () => void): HTMLButtonElement {
  const l = ladderOf(c), lv = levelLine(c.xp), b = button('badge', open, el('span', 'face', rankSign(l.index)), el('span', 'words', el('b', '', name || say('you')), el('span', 'rank', l.index === null ? l.note : l.name), el('span', 'level', lv.name, meter(lv.share, 'gold'))), tasks(c)); if (c.fresh) b.append(el('i', 'fresh')); b.setAttribute('aria-label', `${say('career')}: ${l.name}, ${lv.name}`); return b;
}

export class CareerPage {
  /** The medal that is explained. */ private shown: string | null = null;
  /** `cup` leads to the page where cups are played for. */
  open(c: Career, cup: () => void): Node[] {
    const l = ladderOf(c), lv = levelLine(c.xp), at = rankOf(c)?.index ?? -1, steps = el('ol', 'ladder', ...RANKS.map((r, i) => { const e = el('li', i === at ? 'now' : i < at ? 'had' : '', rankSign(i)); e.title = say(r.name); return e; })), all = c.tasks.length > 0 && c.tasks.every((t) => t.have >= t.of);
    const rank = el('section', 'panel rankly', el('div', 'face', rankSign(l.index)), el('h2', '', l.name), meter(l.share, 'sky'), el('p', 'soft', l.note), steps, el('p', 'level', el('b', '', lv.name), el('span', '', lv.note)), meter(lv.share, 'gold'));
    const day = el('section', 'panel daily', el('h3', '', say('dayTasks')), tasks(c), el('p', `soft sum${all ? ' done' : ''}`, el('span', '', say(all ? 'tomorrow' : 'allThree')), all ? sign('check') : el('b', '', say('xpMore', XP_DAY + XP_TASK * c.tasks.length))), el('h3', '', say('numbers')), el('dl', 'facts', ...statsOf(c).map(([k, v]) => el('div', '', el('dt', '', say(k)), el('dd', '', v)))));
    const list = medalsOf(c), first = [...list].sort((a, b) => b.grade - a.grade || b.have / (b.next || Infinity) - a.have / (a.next || Infinity))[0]!, about = el('p', 'about'), grid = el('div', 'medals', ...list.map((m) => { const b = button('', () => look(m.id), medalSign(m.id, m.grade)); b.dataset.id = m.id; b.setAttribute('aria-label', medalName(m.id, m.grade)); return b; }));
    const look = (id: string): void => { this.shown = id; const m = list.find((x) => x.id === id)!, def = MEDALS.find((x) => x.id === id)!; grid.querySelectorAll('button').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.id === id)); b.toggleAttribute('data-start', b.dataset.id === id); }); about.replaceChildren(el('b', '', medalName(id, m.grade)), el('span', '', lineOf(def.line, m.next || def.steps.at(-1)!)), m.next ? el('span', 'far', meter(m.have / m.next, 'gold'), el('b', '', `${m.have} / ${m.next}`)) : el('span', 'soft', say('goldHave'))); };
    const cups = cupsWon(c), shelf = button('cupline', cup, ...cups.map((x) => el('span', x.n ? '' : 'none', goblet(x.tier, x.n > 0), number(x.n, 0)))); shelf.title = cups.map((x) => x.line).join(', '); shelf.setAttribute('aria-label', `${say('cup')}. ${shelf.title}`);
    look(this.shown ?? first.id); return [rank, day, el('section', 'panel honours', el('header', '', el('h3', '', say('medals')), shelf), grid, about)];
  }
}
