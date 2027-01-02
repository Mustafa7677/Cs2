import { describe, expect, it } from 'vitest';
import type { Fighter } from '../Game/fighter.ts';
import type { Honour } from '../Game/honours.ts';
import { HOW } from '../Game/session.ts';
import type { Deed } from '../Replay/reel.ts';
import { creditsOf, headOfEnd, praiseOf, type Closing, type Credits } from '../UI/finaleMath.ts';
import { setLanguage } from '../UI/text.ts';
import { weapon } from '../Weapons/defs.ts';

const me = { team: 1, kills: 12, name: 'Ернар' }, over = (o: Partial<Closing>): Closing => ({ me, winner: 1, sides: [13, 9], siege: { wins: [13, 9] }, table: [me], ...o });
describe('what is written over the end of a match', () => {
  it('is the word, whose victory it is, and the score with the own side first', () => {
    setLanguage('kk'); expect(headOfEnd(over({}))).toMatchObject({ word: 'Жеңіс', won: true, side: 1, line: 'Террористер жеңді', score: [{ n: 13, side: 1 }, { n: 9, side: 2 }] }); expect(headOfEnd(over({ winner: 2, siege: { wins: [9, 13] } }))).toMatchObject({ word: 'Жеңіліс', won: false, side: 2, score: [{ n: 9, side: 1 }, { n: 13, side: 2 }] });
    expect(headOfEnd(over({ me: { ...me, team: 2 }, winner: 2, siege: { wins: [4, 13] } })).score.map((s) => s.n)).toEqual([13, 4]); expect(headOfEnd(over({ siege: null, sides: [25, 18] })).score.map((s) => s.n), 'without the bomb falls are counted').toEqual([25, 18]);
  });
  it('is the place of the player where everybody plays alone', () => { setLanguage('kk'); const other = { name: 'Болат', kills: 25 }; expect(headOfEnd(over({ me: { ...me, team: 0 }, winner: other, table: [other, {}, {}] }))).toMatchObject({ won: false, score: [], side: 0, line: 'Болат жеңді' }); const self = { ...me, team: 0 }; expect(headOfEnd(over({ me: self, winner: other, table: [other, self] }))).toMatchObject({ word: '2-орын', won: false, below: '12 құлатты' }); expect(headOfEnd(over({ me: self, winner: self, table: [self, other] }))).toMatchObject({ word: 'Жеңіс', won: true }); });
  it('has a title for every honour and the number that speaks for it, in every language', () => { const f = { name: 'N' } as Fighter; for (const l of ['kk', 'ru', 'en'] as const) { setLanguage(l); const all = (['best', 'eagle', 'torrent', 'eye', 'pillar', 'shield', 'first', 'second', 'third'] as Honour[]).map((honour) => praiseOf({ f, honour, n: 7 })); expect(new Set(all.map((x) => x.title)).size).toBe(9); for (const x of all) { expect(x.number).toContain('7'); expect(x.title.length).toBeLessThan(18); expect(x.number.length, 'fits under somebody').toBeLessThan(18); } expect(praiseOf({ f, honour: null, n: 0 })).toEqual({ title: '', number: '' }); } setLanguage('kk'); });
  it('tells whose moment it is that is shown again, and whom they bring down in it', () => {
    setLanguage('kk'); const cast = [{ id: 3, name: 'Арман', team: 2, look: 'def', human: false }, { id: 9, name: '', team: 2, look: 'def', human: true }] as const, fall = (who: number, o: Partial<Deed> = {}): Deed => ({ t: 1, what: 'fall', who, head: false, how: 0, w: weapon('qasqyr'), alone: false, against: 3, ...o }), people = [{ id: 3, name: 'Арман', kind: 'bot', team: 2 }, { id: 9, name: '', kind: 'me', team: 2 }, { id: 5, name: 'Болат', kind: 'bot', team: 1 }, { id: 6, name: '', kind: 'far', team: 1 }] as unknown as Fighter[];
    const of = (hero: number, falls: Deed[]): Credits => creditsOf({ hero, cast, cuts: [], falls, score: 1 }, people); expect(of(0, [fall(5), fall(6, { head: true, how: HOW.WALL | HOW.BLIND, w: weapon('burkit') })])).toEqual({ name: 'Арман', side: 2, me: false, odds: 0, falls: [{ what: 'fall', w: 'qasqyr', signs: [], name: 'Болат', side: 1, me: false }, { what: 'fall', w: 'burkit', signs: ['blind', 'wall', 'head'], name: 'Дос', side: 1, me: false }] });
    expect(of(1, [fall(5)])).toMatchObject({ name: 'Сіз', me: true }); expect(of(0, [fall(9)]).falls[0]).toMatchObject({ name: 'Сіз', me: true, side: 1 }); expect(of(0, [fall(77)]).falls[0]!.name, 'somebody who has left').toBe('Дос');
    expect(of(0, [fall(5), fall(6, { alone: true, against: 2 }), { ...fall(0), what: 'defused', w: null, alone: true, against: 1 }])).toMatchObject({ odds: 2, falls: [{}, {}, { what: 'defused', w: null, signs: [], name: '' }] }); expect(of(0, [fall(5, { alone: true, against: 1 })]).odds, 'one against one is no wonder').toBe(0);
  });
});
