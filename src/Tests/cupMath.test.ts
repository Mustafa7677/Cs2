import { afterEach, describe, expect, it } from 'vitest';
import { castFor, GOALS, newCup, OWN, play, refusedOf, rivalOf, STAGES, stageOf, TIERS, type Cup } from '../Game/cup.ts';
import { TEAMS } from '../Game/teams.ts';
import { groundsOf, grailsOf, hopeOf, questOf, shortName, teamName, toldAt, treeOf, verdictOf, versusOf } from '../UI/cupMath.ts';
import { say, setLanguage } from '../UI/text.ts';

const win = (c: Cup): Cup => { play(c, GOALS[stageOf(c)]!, 2); return c; }, lose = (c: Cup): Cup => { play(c, 3, GOALS[stageOf(c)]!); return c; };
afterEach(() => setLanguage('kk'));

describe('the tree of a cup', () => {
  it('has four pairs, two and one, and shows only who is known', () => { const t = treeOf(newCup(1, 5)); expect(t.map((l) => l.length)).toEqual([4, 2, 1]); expect(t[0]!.flatMap((d) => d.lines).every((l) => l.id && l.name && l.score === null && l.won === null)).toBe(true); expect(t[1]!.flatMap((d) => d.lines).every((l) => !l.id && l.name === '')).toBe(true); });
  it('tells which pair is the next one of the player', () => { const c = newCup(1, 5); for (let i = 0; i < STAGES; i++) { const next = treeOf(c).flatMap((l, s) => l.flatMap((d, k) => (d.next ? [[s, k]] : []))); expect(next).toHaveLength(1); expect(next[0]![0]).toBe(i); expect(treeOf(c)[i]![next[0]![1]!]!.lines.map((l) => l.id)).toContain(OWN); win(c); } expect(treeOf(c).flat().some((d) => d.next)).toBe(false); expect(treeOf(lose(newCup(1, 5))).flat().some((d) => d.next)).toBe(false); });
  it('tells who has won, and by how much', () => { const c = win(newCup(1, 5)), first = treeOf(c)[0]!; for (const d of first) { const [a, b] = d.lines; expect(a.won).toBe(a.score! > b.score!); expect(b.won).toBe(!a.won); } const own = first.flatMap((d) => d.lines).find((l) => l.id === OWN)!; expect(own).toMatchObject({ score: GOALS[0], won: true }); expect(treeOf(c)[1]!.flatMap((d) => d.lines).every((l) => l.id && l.score === null)).toBe(true); });
});

describe('what happens in the tree, in its order', () => {
  /** When names and scores of each stage come, one list after the other. */
  const all = (c: Cup, what: 'drawn' | 'played' | null): (number | null)[] => Array.from({ length: STAGES }, (_, s) => [toldAt(c, what, s, false), toldAt(c, what, s, true)]).flat();
  it('brings everybody in once the cup is drawn', () => { expect(all(newCup(1, 5), 'drawn')).toEqual([0, null, null, null, null, null]); expect(all(newCup(1, 5), null)).toEqual([null, null, null, null, null, null]); });
  it('tells after a match how it has ended, and then who goes on', () => { const c = win(newCup(1, 5)); expect(all(c, 'played')).toEqual([null, 0, 1, null, null, null]); win(c); expect(all(c, 'played')).toEqual([null, null, null, 0, 1, null]); win(c); expect(all(c, 'played')).toEqual([null, null, null, null, null, 0]); });
  it('tells after a defeat how the others have played it to its end', () => { expect(all(lose(newCup(1, 5)), 'played')).toEqual([null, 0, 1, 2, 3, 4]); expect(all(lose(win(newCup(1, 5))), 'played')).toEqual([null, null, null, 0, 1, 2]); });
});

describe('the words about a cup', () => {
  it('stand on the first page, with what comes next', () => {
    expect(questOf(null)).toEqual({ picture: { tier: 2, won: true }, head: say('cup'), line: say('cupCard') }); const c = newCup(0, 7), r = rivalOf(c)!; expect(questOf(c)).toEqual({ picture: { team: r.id }, head: say('quarter'), line: r.name.kk }); win(win(win(c))); expect(questOf(c)).toEqual({ picture: { tier: 0, won: true }, head: say('cupYours'), line: say('newCup') }); expect(questOf(lose(newCup(0, 7)))).toEqual({ picture: { tier: 0, won: false }, head: say('lostQuarter'), line: say('newCup') });
  });
  it('call the teams by a long and a short name', () => { for (const l of ['kk', 'ru', 'en'] as const) { setLanguage(l); for (const t of TEAMS) { expect(teamName(t.id)).toBe(t.name[l]); expect([...shortName(t.id)].length, shortName(t.id)).toBeLessThan(11); } expect(teamName(OWN)).toBe(say('ourTeam')); expect(shortName(OWN)).toBe(say('you')); } });
  it('tell against whom, how and where the next match is', () => {
    const c = newCup(2, 9), v = versusOf(c)!, r = rivalOf(c)!; expect(v).toMatchObject({ stage: say('quarter'), name: r.name.kk, line: r.line.kk, star: r.star, id: r.id }); expect(v.players, 'the strongest one is named first').toEqual([r.star, ...r.players.filter((p) => p !== r.star)]); win(c); expect(versusOf(c)!.stage).toBe(say('semi')); win(c); expect(versusOf(c)!.stage).toBe(say('finalMatch')); win(c); expect(versusOf(c)).toBeNull();
    const g = groundsOf(newCup(2, 9)); expect(g).toHaveLength(5); expect(g.filter((x) => x.refused).map((x) => x.id).sort()).toEqual(refusedOf(newCup(2, 9)).sort()); expect(groundsOf(c)).toEqual([]);
  });
  it('tell how a cup has ended', () => {
    const over = verdictOf(win(win(win(newCup(1, 3)))))!; expect(over).toEqual({ won: true, head: say('cupYours'), line: say('cupSilver'), champion: OWN }); expect(verdictOf(newCup(1, 3))).toBeNull();
    for (const [n, key] of [[0, 'lostQuarter'], [1, 'lostSemi'], [2, 'lostFinal']] as const) { const c = newCup(1, 3); for (let i = 0; i < n; i++) win(c); lose(c); const v = verdictOf(c)!; expect(v.won).toBe(false); expect(v.head).toBe(say(key)); expect(v.line).toContain(teamName(v.champion)); expect(v.champion).not.toBe(OWN); }
  });
  it('offer three cups with what they ask for and bring', () => { const g = grailsOf([0, 2, 0]); expect(g.map((x) => x.won)).toEqual([0, 2, 0]); expect(new Set(g.map((x) => x.name)).size).toBe(3); expect(new Set(g.map((x) => x.strength)).size).toBe(3); g.forEach((x, i) => expect(x.prize).toContain(String(TIERS[i]!.xp))); });
  it('tell after a match how far the player has come', () => { const c = newCup(1, 4); expect(hopeOf(castFor(c)!.clash!, true)).toBe(say('toSemi')); expect(hopeOf(castFor(c)!.clash!, false)).toBe(say('lostQuarter')); win(c); expect(hopeOf(castFor(c)!.clash!, true)).toBe(say('toFinal')); win(c); expect(hopeOf(castFor(c)!.clash!, true)).toBe(say('cupYours')); expect(hopeOf(castFor(c)!.clash!, false)).toBe(say('lostFinal')); });
});
