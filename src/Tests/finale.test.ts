import { describe, expect, it } from 'vitest';
import type { Fighter } from '../Game/fighter.ts';
import type { Honour } from '../Game/honours.ts';
import { headOfEnd, praiseOf, type Closing } from '../UI/finaleMath.ts';
import { setLanguage } from '../UI/text.ts';

const me = { team: 1, kills: 12, name: 'Ернар' }, over = (o: Partial<Closing>): Closing => ({ me, winner: 1, sides: [13, 9], siege: { wins: [13, 9] }, table: [me], ...o });
describe('what is written over the end of a match', () => {
  it('is the word, whose victory it is, and the score with the own side first', () => {
    setLanguage('kk'); expect(headOfEnd(over({}))).toMatchObject({ word: 'Жеңіс', won: true, side: 1, line: 'Террористер жеңді', score: [{ n: 13, side: 1 }, { n: 9, side: 2 }] }); expect(headOfEnd(over({ winner: 2, siege: { wins: [9, 13] } }))).toMatchObject({ word: 'Жеңіліс', won: false, side: 2, score: [{ n: 9, side: 1 }, { n: 13, side: 2 }] });
    expect(headOfEnd(over({ me: { ...me, team: 2 }, winner: 2, siege: { wins: [4, 13] } })).score.map((s) => s.n)).toEqual([13, 4]); expect(headOfEnd(over({ siege: null, sides: [25, 18] })).score.map((s) => s.n), 'without the bomb falls are counted').toEqual([25, 18]);
  });
  it('is the place of the player where everybody plays alone', () => { setLanguage('kk'); const other = { name: 'Болат', kills: 25 }; expect(headOfEnd(over({ me: { ...me, team: 0 }, winner: other, table: [other, {}, {}] }))).toMatchObject({ won: false, score: [], side: 0, line: 'Болат жеңді' }); const self = { ...me, team: 0 }; expect(headOfEnd(over({ me: self, winner: other, table: [other, self] }))).toMatchObject({ word: '2-орын', won: false, below: '12 құлатты' }); expect(headOfEnd(over({ me: self, winner: self, table: [self, other] }))).toMatchObject({ word: 'Жеңіс', won: true }); });
  it('has a title for every honour and the number that speaks for it, in every language', () => { const f = { name: 'N' } as Fighter; for (const l of ['kk', 'ru', 'en'] as const) { setLanguage(l); const all = (['best', 'eagle', 'torrent', 'eye', 'pillar', 'shield', 'first', 'second', 'third'] as Honour[]).map((honour) => praiseOf({ f, honour, n: 7 })); expect(new Set(all.map((x) => x.title)).size).toBe(9); for (const x of all) { expect(x.number).toContain('7'); expect(x.title.length).toBeLessThan(18); expect(x.number.length, 'fits under somebody').toBeLessThan(18); } expect(praiseOf({ f, honour: null, n: 0 })).toEqual({ title: '', number: '' }); } setLanguage('kk'); });
});
