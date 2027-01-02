/** What stands over the picture in an exercise for the aim: a plate with the time, the points and how well one hits, points that rise from every target, and a sheet of carpet that tells before it what it is about and afterwards how it went. */
import type { Client } from '../Client/client.ts';
import { trialOf, type Career, type News, type Prize } from '../Game/career.ts';
import { drillOf, GRADES, stepsOf, type Drill, type DrillEvent } from '../Game/drill.ts';
import { B } from '../Input/buttons.ts';
import type { V3 } from '../Physics/vec.ts';
import { toldOf } from './careerMath.ts';
import { calm, el, press, button, put } from './dom.ts';
import { sunSign } from './emblems.ts';
import { glass } from './glass.ts';
import { keyOf } from './keyNames.ts';
import { freshList } from './laurels.ts';
import { onScreen } from './matchMath.ts';
import { sign } from './signs.ts';
import { language, percent, say } from './text.ts';
import { GRADE_METALS, plateOf, ruleOf, sheetOf, TRIAL_SIGNS, trialName } from './trialMath.ts';

export interface TrialDeeds { career(): Career; /** What the exercise has brought that is over now. */ prize(): Prize | null; /** The next thing to be told. */ news(): News | null; signal(kind: 'news'): void }
/** Seconds for which points rise from a target, and for which a word stays under the crosshair; so many points at once. */
const RISES = 0.75, STAYS = 1.1, MANY = 12;
/** Three cut stones, one for each grade; those that are reached are lit. */
const pips = (grade: number): HTMLElement => el('span', 'pips', ...Array.from({ length: GRADES }, (_, i) => el('i', `${GRADE_METALS[i + 1]!}${i < grade ? ' on' : ''}`)));

export class TrialHud {
  readonly root = el('div', 'contest'); /** For fingers it lies above their buttons. */ readonly sheet = el('section', 'sheet'); /** The sheet lies there, so nothing is aimed at. */ rests = false;
  private c: Client; private fingers: boolean; private d: TrialDeeds; private plate = el('div', 'tally'); private left = [el('dt'), el('dd')] as const; private mid = el('dd'); private right = [el('dt'), el('dd')] as const; private grades = pips(0); private fuse = el('i'); private digit = el('b', 'digit'); private remark = el('p', 'remark');
  private key = ''; private points = 0; private grade = 0; private until = 0; private t = 0; private rising: { e: HTMLElement; p: V3; t: number }[] = []; /** The result that has been told already. */ private told: unknown = null;

  constructor(c: Client, fingers: boolean, deeds: TrialDeeds) {
    this.c = c; this.fingers = fingers; this.d = deeds; this.plate.append(el('dl', '', el('div', '', ...this.left), el('div', 'mid', el('dt', '', this.grades), this.mid), el('div', '', ...this.right)), el('span', 'fuse', this.fuse)); this.sheet.setAttribute('role', 'status'); this.root.hidden = this.sheet.hidden = this.digit.hidden = this.remark.hidden = true; this.root.append(this.plate, this.digit, this.remark); if (!fingers) this.root.append(this.sheet);
  }
  /** Another language was chosen. */
  relabel(): void { this.key = ''; }
  on(e: DrillEvent): void {
    switch (e.what) {
      case 'count': this.digit.hidden = false; put(this.digit, e.n); if (!calm()) this.digit.animate([{ scale: 1.5, opacity: 0 }, { scale: 1, opacity: 1, offset: 0.25 }, { scale: 0.92, opacity: 0.55 }], 800); break;
      case 'go': this.digit.hidden = true; break;
      case 'down': this.rise(e.p!, `+${e.n}`, e.n >= drillOf(this.c.drill!.id).most * 0.8); if (this.c.drill!.def.rounds) this.says(say('ms', Math.round(e.ms!)), 'good'); break;
      case 'early': this.says(say('tooEarly'), 'bad'); break;
      case 'gone': this.says(say('tooLate'), 'bad'); break;
      default:
    }
  }
  /** Call once per picture. */
  frame(dt: number, d: Drill | null): void {
    this.t += dt; if (this.root.hidden !== !d) this.root.hidden = !d; if (!d) { if (this.key) { this.key = ''; this.clear(); } return; } const key = `${d.id} ${d.state} ${language()}`; if (key !== this.key) { this.key = key; this.turn(d); }
    const p = plateOf(d, this.fingers); put(this.left[0], p.leftWord); put(this.left[1], p.left); put(this.mid, p.points); put(this.right[0], p.rightWord); put(this.right[1], p.right); this.fuse.style.scale = `${p.share} 1`; this.plate.classList.toggle('hurry', p.hurry);
    if (p.grade !== this.grade) { const g = pips(p.grade); this.grades.replaceWith(g); this.grades = g; if (p.grade > this.grade && !calm()) g.children[p.grade - 1]!.animate([{ scale: 2.6 }, { scale: 1 }], { duration: 420, easing: 'cubic-bezier(.2, .8, .3, 1)' }); this.grade = p.grade; }
    if (d.points < this.points && d.state === 'run') this.says(`−${this.points - d.points}`, 'bad'); this.points = d.points; if (!this.remark.hidden && this.t > this.until) this.remark.hidden = true; this.rises(dt);
  }
  /** Points rise from where a target was hit, also while the view turns on to the next one. */
  private rise(p: V3, text: string, good: boolean): void { const e = el('b', `pop${good ? ' good' : ''}`, text); this.rising.push({ e, p: { ...p }, t: 0 }); this.root.append(e); if (this.rising.length > MANY) this.rising.shift()!.e.remove(); }
  private rises(dt: number): void {
    const { cam } = this.c.first, still = calm(); this.rising = this.rising.filter((r) => { r.t += dt; const k = r.t / RISES, at = k < 1 ? onScreen(cam, glass.w / glass.h, r.p) : null; if (k >= 1) { r.e.remove(); return false; } r.e.hidden = !at; if (at) { r.e.style.transform = `translate(${at.x * glass.w}px, ${(at.y - 0.035 - (still ? 0.03 : 0.07 * (1 - (1 - k) ** 2))) * glass.h}px) translate(-50%, -50%)`; r.e.style.opacity = String(Math.min(1, (1 - k) * 2.5)); } return true; });
  }
  private says(text: string, kind: 'good' | 'bad'): void { this.remark.className = `remark ${kind}`; put(this.remark, text); this.remark.hidden = false; this.until = this.t + STAYS; }
  private clear(): void { for (const r of this.rising) r.e.remove(); this.rising = []; this.rests = false; this.sheet.hidden = this.digit.hidden = this.remark.hidden = true; }

  // ---------------------------------------------------------------- the sheet
  /** The exercise has come to another state, or it is another one. */
  private turn(d: Drill): void {
    const sheet = d.state === 'wait' || d.state === 'over'; if (d.state === 'wait' || d.state === 'ready') { this.clear(); this.points = 0; } this.rests = sheet; this.plate.hidden = sheet; if (d.state !== 'ready') this.digit.hidden = true; if (sheet) { const now = d.state === 'wait' ? this.before(d) : this.after(d); this.sheet.className = `sheet ${now.metal}`; this.sheet.replaceChildren(...now.inside); } this.sheet.hidden = !sheet;
  }
  private before(d: Drill): { metal: string; inside: Node[] } {
    const { id } = d, { best, grade } = trialOf(this.d.career(), id, this.fingers), metal = GRADE_METALS[grade]!; return { metal, inside: [sunSign(TRIAL_SIGNS[id], metal), el('div', 'says', el('header', '', el('h2', '', trialName(id)), best ? el('span', '', say('recordIs', best)) : null), el('p', '', ruleOf(id)), el('ol', 'goals', ...stepsOf(id, this.fingers).map((n, i) => el('li', `${GRADE_METALS[i + 1]!}${i < grade ? ' on' : ''}`, el('i'), String(n)))), this.acts(this.act('go', B.FIRE, say(this.fingers ? 'begin' : 'trialStart'), this.fingers ? null : sign('click')), this.next(d)))] };
  }
  private after(d: Drill): { metal: string; inside: Node[] } {
    const o = d.result!, { best, grade } = trialOf(this.d.career(), d.id, this.fingers), p = this.d.prize() ?? { id: d.id, points: o.points, before: best, grade, was: grade, xp: 0 }, s = sheetOf(p, o, this.fingers), metal = GRADE_METALS[s.grade]!, news: News[] = []; if (this.told !== o) { this.told = o; for (let n = this.d.news(); n; n = this.d.news()) news.push(n); if (p.grade > p.was || (s.fresh && p.before) || news.length) this.d.signal('news'); }
    return { metal, inside: [sunSign(TRIAL_SIGNS[d.id], metal), el('div', 'says', el('header', '', el('h2', '', trialName(d.id)), pips(s.grade)), el('p', 'much', el('b', '', s.points), ` ${s.word}`, s.record ? el('span', s.fresh ? 'fresh' : '', s.record) : null), el('dl', '', ...s.facts.map(([k, v]) => el('div', '', el('dd', '', v), el('dt', '', k)))), s.shares.length ? el('ol', 'shares', ...d.def.fars!.map((_, n) => { const i = el('i'); i.style.scale = `${s.shares[n] ?? 0} 1`; return el('li', '', i, el('small', '', s.shares[n] === undefined ? '–' : percent(s.shares[n]! * 100))); })) : null, el('p', 'onward', el('span', '', s.next), s.xp ? el('b', '', s.xp) : null), freshList(news.map(toldOf)), this.acts(this.act('go', B.RELOAD, say('trialAgain'), this.held('reload')), this.next(d)))] };
  }
  private held(a: 'reload' | 'use'): HTMLElement | null { return this.fingers ? null : el('kbd', '', keyOf(a)); }
  private acts(...inside: HTMLElement[]): HTMLElement { return el('div', 'acts', ...inside); }
  private next(d: Drill): HTMLElement { return this.act('on', B.USE, say('trialNext', trialName(d.next)), this.held('use')); }
  /** A button that does what the key does that stands on it. */
  private act(kind: string, bit: number, text: string, mark: Element | null): HTMLElement { const b = button(kind, () => {}, mark, el('span', '', text)); press(b, () => { const { controls } = this.c; controls.hold(bit, true); controls.hold(bit, false); }); return b; }
}
