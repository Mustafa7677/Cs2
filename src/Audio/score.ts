/**
 * The music of a match: short pieces for dombra, qyl-qobyz and drums that say how things stand. Like the tune of the menu
 * they are written down here as notes and struck one by one on a few sounds, so they cost next to nothing.
 */
import type { Match } from '../Game/match.ts';
import type { GameEvent } from '../Game/session.ts';
import { strike } from './tune.ts';

/** The sounds on which everything is played, besides the strings of the dombra: drums, the bells of a staff, a bow on horsehair (pitch in Hz). */
export const DRUMS = ['drum:deep', 'drum:skin', 'drum:rim', 'drum:bells'] as const, BOWS = [98, 196, 392] as const;
export const BAND_KEYS: readonly string[] = [...DRUMS, ...BOWS.map((_, i) => `bow:${i}`)];

export interface Beat { /** Seconds from the beginning. */ at: number; /** What is struck. */ key: string; rate: number; gain: number }
export type Piece = 'ready0' | 'ready1' | 'ready2' | 'go' | 'ten' | 'won' | 'lost' | 'best' | 'victory' | 'defeat' | 'film' | 'bow';
interface Sheet { /** Seconds. */ length: number; beats: readonly Beat[] }

/** What a sign of a line means, in half tones above the open upper string (G): 0-9, a = 10 … z = 35; a dot is a rest, blanks and bars only help the eye. */
const half = (c: string): number | null => (c === '.' ? null : parseInt(c, 36));
const signs = (line: string): string[] => [...line.replace(/[\s|]/g, '')];
type Voice = (tick: number) => Beat[];
/** The dombra; `low` half tones deeper than written. Notes that stand on the first and the fifth place of a bar are stronger; `grow` makes the line swell from there on. */
const dombra = (line: string, gain: number, low = 0, grow = 1): Voice => (tick) => signs(line).flatMap((c, i, all) => { const h = half(c); if (h === null) return []; const n = strike(h - low, 0, 1), k = grow + ((1 - grow) * i) / Math.max(1, all.length - 1); return [{ at: i * tick, key: `string:${n.string}`, rate: n.rate, gain: gain * (i % 8 === 0 ? 1 : i % 4 === 0 ? 0.88 : 0.74) * k }]; });
/** A drum: x is a blow, o a soft one. */
const drum = (which: (typeof DRUMS)[number], line: string, gain: number, grow = 1): Voice => (tick) => signs(line).flatMap((c, i, all) => (c === '.' ? [] : [{ at: i * tick, key: which, rate: 1, gain: gain * (c === 'o' ? 0.5 : 1) * (grow + ((1 - grow) * i) / Math.max(1, all.length - 1)) }]));
/** The qobyz: every sign begins a long tone. */
const qobyz = (line: string, gain: number, low = 0): Voice => (tick) => signs(line).flatMap((c, i) => { const h = half(c); if (h === null) return []; const f = 196 * 2 ** ((h - low) / 12); let best = 0; BOWS.forEach((b, j) => { if (Math.abs(Math.log2(f / b)) < Math.abs(Math.log2(f / BOWS[best]!))) best = j; }); return [{ at: i * tick, key: `bow:${best}`, rate: f / BOWS[best]!, gain }]; });
/** All voices together, at so many quarters a minute; `ring`: seconds for which the last notes go on sounding. */
function sheet(pace: number, ring: number, ...voices: Voice[]): Sheet { const tick = 60 / pace / 4, beats = voices.flatMap((v) => v(tick)).sort((a, b) => a.at - b.at); return { beats, length: beats.at(-1)!.at + ring }; }

const HOOVES = '0.00.00. 0.00.00. 0.00.00. 0.00.00.', GALLOP = 'x..x..x. x..x..x.';
/** Before a round: hooves far away, and a few notes that ask. */
const before = (line: string): Sheet => sheet(100, 1.4, dombra(`${line}`, 0.34), dombra(`${HOOVES} ${HOOVES.slice(0, 18)}`, 0.2, 17), drum('drum:deep', 'x....... x..o.... x....... x..o.... x....... x.......', 0.34), drum('drum:skin', '....o..o ....o..o ....o.oo ....o..o ....o..o ....o...', 0.2));
/** The last ten seconds: a heart that beats faster and faster, a string that will not stop, and a bow that rises. */
function ten(): Sheet {
  const beats: Beat[] = [], deep = (at: number, gain: number): void => { beats.push({ at, key: 'drum:deep', rate: 1, gain }, { at: at + 0.17, key: 'drum:deep', rate: 0.94, gain: gain * 0.6 }); };
  for (let t = 0; t < 6; t += 1) deep(t, 0.3 + t * 0.03); for (let t = 6; t < 9; t += 0.5) deep(t, 0.48 + (t - 6) * 0.05); for (let t = 9; t < 9.95; t += 0.125) beats.push({ at: t, key: 'drum:skin', rate: 1, gain: 0.3 + (t - 9) * 0.3 });
  for (let t = 3; t < 9.95; t += 0.125) { const k = (t - 3) / 7, n = strike(Math.round(t * 8) % 8 === 6 ? -4 : -5, 0, 1); beats.push({ at: t, key: `string:${n.string}`, rate: n.rate, gain: (Math.round(t * 8) % 4 === 0 ? 0.3 : 0.19) * (0.45 + 0.75 * k) }); }
  for (const [t, h, g] of [[5, 0, 0.16], [6.6, 1, 0.2], [8.2, 3, 0.26]] as const) beats.push({ at: t, key: 'bow:1', rate: 2 ** (h / 12), gain: g }); return { beats: beats.sort((a, b) => a.at - b.at), length: 10 };
}

export const PIECES: Readonly<Record<Piece, Sheet>> = {
  ready0: before('7...a.7. 5...7... 3...5.3. 0....... 7...a.7. 5.......'), ready1: before('c...f.c. a...7... a..75.3. 0....... c...f.c. a.......'), ready2: before('3...5.7. a...7... 5...3.5. 7....... a...7.5. 3.......'),
  // the gate is open
  go: sheet(146, 1.1, dombra('7.7a.7c. c.......', 0.62), dombra('0.00.00. 0.......', 0.34, 5), dombra('........ 0.......', 0.34, 12), drum('drum:deep', 'x..x..x. x.......', 0.58), drum('drum:skin', '..oxx.xx x.......', 0.32), drum('drum:bells', '........ x.......', 0.22)),
  ten: ten(),
  // won: bright notes, always upwards
  won: sheet(132, 1.7, dombra('7.779.7. 4.447.4. 2.4.7.9. c.c.e.c. g.g.e.g. c.......', 0.6), dombra('0.00.00. 0.00.00. 0.00.00. 0.00.00. 0.00.00. 0.......', 0.28, 12), drum('drum:deep', `${GALLOP} ${GALLOP} x..x.xxx x.......`, 0.5), drum('drum:skin', '..o.oxo. ..o.oxo. ..o.oxo. ..o.oxo. ..o.oxxx x.......', 0.3), drum('drum:bells', 'x....... ........ x....... ........ x....... x.......', 0.2), qobyz('........ ........ 0....... ........ 7....... 0.......', 0.24)),
  // lost: the bow goes down step by step
  lost: sheet(86, 1.8, qobyz('a....... 7....... 5...3... 0.......', 0.34), dombra('7...5.3. 5...3.0. ........ 0.......', 0.36), dombra('0....... 0....... 0....... 0.......', 0.34, 12), drum('drum:deep', 'x....... o....... x....... x.......', 0.4)),
  // the best of the round hears more than the others
  best: sheet(138, 1.9, dombra('c.cce.c. 9.9c9.7. 7.79c.e. g.g.e.c. c.cce.g. j.g.e.c. e.c.9.7. c.......', 0.62), dombra('0.00.00. 0.00.00. 0.00.00. 0.00.00. 0.00.00. 0.00.00. 0.00.00. 0.......', 0.3, 12), drum('drum:deep', `${GALLOP} ${GALLOP} ${GALLOP} x..x.xxx x.......`, 0.52), drum('drum:skin', '..o.oxo. ..o.oxox ..o.oxo. ..o.oxxx ..o.oxo. ..o.oxox ..o.oxo. x.......', 0.32), drum('drum:rim', 'o.ooo.oo o.ooo.oo o.ooo.oo o.ooo.oo o.ooo.oo o.ooo.oo o.ooo.oo ........', 0.2), drum('drum:bells', 'x....... ........ x....... ........ x....... ........ x....... x.......', 0.24), qobyz('0....... ........ 7....... ........ 0....... ........ 7....... 0.......', 0.22)),
  // the song of the menu, now with everybody, and a rise at its end
  victory: sheet(126, 2.4, dombra('77777777 c..cf... h...f.c. f...c.a. 7.7.a.7. c..cf... h...j.h. m...j.h. j.j.j.j. c.e.g.j. o.......', 0.62, 0, 0.8), dombra('........ 0.00.00. 0.00.00. 0.00.00. 0.00.00. 0.00.00. 0.00.00. 0.00.00. 0.00.00. 0.00.00. 0.......', 0.3, 12), drum('drum:deep', `x.x.xxxx ${GALLOP} ${GALLOP} ${GALLOP} ${GALLOP} x.x.xxxx x.......`, 0.54), drum('drum:skin', 'oxoxxxxx ..o.oxo. ..o.oxo. ..o.oxo. ..o.oxxx ..o.oxo. ..o.oxo. ..o.oxo. ..o.oxxx xoxoxxxx x.......', 0.32), drum('drum:rim', '........ o.ooo.oo o.ooo.oo o.ooo.oo o.ooo.oo o.ooo.oo o.ooo.oo o.ooo.oo o.ooo.oo ........ ........', 0.18), drum('drum:bells', '........ x....... ........ x....... ........ x....... ........ x....... ........ ........ x.......', 0.26), qobyz('........ 0....... ........ 5....... 7....... 0....... ........ a....... 7....... ........ c.......', 0.24)),
  // the same song, slow and alone
  defeat: sheet(78, 2.4, qobyz('a....... 7....... 5....... 0....... 0.......', 0.36), dombra('a...7.5. 7...5.3. 5...3.0. 0....... ........', 0.4), dombra('0....... 0....... 0....... 0....... 0.......', 0.32, 12), drum('drum:deep', 'x....... o....... x....... o....... x.......', 0.4)),
  // under the best moment: a heart and hooves that come nearer
  film: sheet(92, 1.3, dombra(`${HOOVES} ${HOOVES} 0.00.00.`, 0.25, 17, 0.55), dombra('........ ........ 7....... ........ a.....7. ........ c....... a...7... 5.......', 0.27), drum('drum:deep', 'x.o..... x.o..... x.o..... x.o..... x.o..... x.o..... x.o.x.o. x.o.x.o. x.o.x.o.', 0.4, 0.72), drum('drum:rim', '....o... ....o... ....o.o. ....o.o. ....o.o. ..o.o.o. ..o.o.o. o.o.o.oo o.o.oooo', 0.22, 0.5), qobyz('0....... ........ 0....... ........ 5....... ........ 7....... ........ 0.......', 0.2, 12)),
  // the winners come up the steps; three bars later the others are named
  bow: sheet(116, 1.9, dombra('c.c.c.e. g...e.c. 9.c.e.g. j.g.j.g. e.c.e.g. c.......', 0.6), dombra('0.00.00. 0.00.00. 0.00.00. 0.00.00. 0.00.00. 0.......', 0.3, 12), drum('drum:deep', `${GALLOP} x..x.xxx ${GALLOP.slice(0, 8)} x..x.xxx x.......`, 0.54), drum('drum:skin', 'x.o.oxo. ..o.oxo. ..o.oxxx x.o.oxo. ..o.oxxx x.......', 0.32), drum('drum:bells', 'x....... ........ ........ x....... ........ x.......', 0.26), qobyz('0....... ........ 4....... 7....... ........ 0.......', 0.24)),
};

/** What has to be played when this happens; null: nothing any more; undefined: whatever plays goes on. */
export function pieceFor(e: GameEvent, m: Pick<Match, 'siege' | 'me' | 'winner'>): Piece | null | undefined {
  const s = m.siege; switch (e.type) {
    case 'siege': if (!s) return undefined; if (e.stage === 'ready') return (['ready0', 'ready1', 'ready2'] as const)[s.round % 3]!; if (e.stage === 'hunt' || e.go) return 'go'; if (e.stage === 'over') return s.best?.who === m.me.id ? 'best' : e.ours ? 'won' : 'lost'; return e.stage === 'ticking' ? undefined : null;
    case 'round': { if (e.phase === 'play') return s ? undefined : 'go'; const w = m.winner; return (typeof w === 'number' ? w === m.me.team : w === m.me) ? 'victory' : 'defeat'; }
    default: return undefined;
  }
}
/** Signals that only say what a piece says better. */
export const SAID_BETTER: readonly string[] = ['go', 'round:ours', 'round:theirs'];
/** Seconds that the last stretch of a round lasts, until the time is up or the bomb goes off. */
export const LAST = 10;
/** Seconds by which the notes are ahead of the ear. */
const AHEAD = 0.5;

/** Plays one piece at a time and hands out its notes in time. */
export class Band {
  playing: Piece | null = null; private began = 0; private next = 0;
  /** `gone`: seconds of it that are over already. */
  play(p: Piece, now: number, gone = 0): void { this.playing = p; this.began = now - gone; this.next = PIECES[p].beats.findIndex((b) => b.at >= gone); if (this.next < 0) this.playing = null; }
  stop(): void { this.playing = null; }
  /** What has to be struck now or soon; `now`: the clock of the sound device, seconds. What a page that slept has missed is not made up for. */
  ask(now: number): (Beat & { when: number })[] {
    const out: (Beat & { when: number })[] = []; if (!this.playing) return out; const { beats, length } = PIECES[this.playing];
    for (; this.next < beats.length && this.began + beats[this.next]!.at < now + AHEAD; this.next++) { const b = beats[this.next]!, when = this.began + b.at; if (when > now - 0.03) out.push({ ...b, when: Math.max(now, when) }); } if (now > this.began + length) this.playing = null; return out;
  }
}
