/**
 * The ornaments that weapons can wear. Every one is a square that repeats without a seam, drawn with lines and shapes
 * after the felt, the carpets, the tiles and the jewellery of the steppe. The same drawing colours the weapon and its
 * picture on the pages. Nothing here needs the page before somebody asks for a drawing.
 */
type G = CanvasRenderingContext2D;
/** Colours by name, as CSS writes them. */
type Inks = Readonly<Record<string, string>>;
export interface Finish {
  /** Side of the square on a weapon, HU. */ size: number; /** How rough the surface is, 0..1. */ rough: number;
  /** Every colour, and how much it is metal, 0..1; null: it only shades what lies below it. */ inks: Readonly<Record<string, readonly [string, number | null]>>;
  /** Draws on a square of 1 by 1; what reaches over its edge comes in again on the other side. */ draw(g: G, c: Inks): void;
}

const TAU = Math.PI * 2;
/** Draws something at a place, turned and made larger. */
const at = (g: G, x: number, y: number, s: number, turn: number, f: () => void): void => { g.save(); g.translate(x, y); g.rotate(turn); g.scale(s, s); f(); g.restore(); };
/** Numbers that look like chance and are the same every time. */
function dice(seed: number): () => number { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Repeats a drawing around the square, so that nothing is cut at its edge. */
const round = (g: G, f: () => void, far = 1): void => { for (let i = -far; i <= far; i++) for (let j = -far; j <= far; j++) { g.save(); g.translate(i, j); f(); g.restore(); } };
const ground = (g: G, ink: string): void => { g.fillStyle = ink; g.fillRect(-0.01, -0.01, 1.02, 1.02); };
const disc = (g: G, x: number, y: number, r: number, ink: string): void => { g.fillStyle = ink; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const shape = (g: G, pts: readonly (readonly [number, number])[], ink: string): void => { g.fillStyle = ink; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const line = (g: G, w: number, ink: string, f: () => void): void => { g.strokeStyle = ink; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); f(); g.stroke(); };
/** Threads of something woven: thin lines over everything, lighter and darker by turns. */
const threads = (g: G, c: Inks, n: number): void => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? c.shade! : c.light!; g.fillRect(0, i / n, 1, 0.5 / n); } };

/** A pair of ram's horns that grows upward out of a stem; 1 high. */
const horns = (g: G, w: number, ink: string, stem = 0): void => line(g, w, ink, () => {
  for (const k of [-1, 1]) { g.moveTo(0, stem); g.bezierCurveTo(0, -0.45, k * 0.1, -0.94, k * 0.46, -0.94); g.bezierCurveTo(k * 0.86, -0.94, k * 0.88, -0.4, k * 0.54, -0.4); g.bezierCurveTo(k * 0.34, -0.4, k * 0.32, -0.64, k * 0.5, -0.66); }
});
/** Four pairs of horns around a middle. */
const cross = (g: G, w: number, ink: string): void => { for (let i = 0; i < 4; i++) at(g, 0, 0, 1, (i * Math.PI) / 2, () => horns(g, w, ink)); };
const rhomb = (x: number, y: number, a: number, b = a): [number, number][] => [[x, y - b], [x + a, y], [x, y + b], [x - a, y]];
/** A star with so many points. */
const star = (x: number, y: number, n: number, out: number, inn: number, turn = 0): [number, number][] => Array.from({ length: n * 2 }, (_, i) => { const a = turn + (i * Math.PI) / n, r = i % 2 ? inn : out; return [x + Math.sin(a) * r, y - Math.cos(a) * r]; });

export const FINISH_LOOKS: Readonly<Record<string, Finish>> = {
  // felt: ivory horns with a red seam on dark wool
  qoshqar: {
    size: 7, rough: 0.78, inks: { wool: ['#241b1a', 0], seam: ['#b3261e', 0], ivory: ['#efe3c8', 0], light: ['rgba(255,240,215,.05)', null], shade: ['rgba(0,0,0,.10)', null] },
    draw(g, c) {
      ground(g, c.wool!); round(g, () => { for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]] as const) at(g, x, y, 0.24, 0, () => { cross(g, 0.25, c.seam!); cross(g, 0.135, c.ivory!); shape(g, rhomb(0, 0, 0.17), c.seam!); }); for (const [x, y] of [[0.75, 0.25], [0.25, 0.75]] as const) { at(g, x, y, 0.125, Math.PI / 4, () => { cross(g, 0.23, c.seam!); shape(g, rhomb(0, 0, 0.24), c.ivory!); }); for (let k = 0; k < 4; k++) at(g, x, y, 1, (k * Math.PI) / 2, () => shape(g, rhomb(0, -0.19, 0.016, 0.03), c.ivory!)); } });
      threads(g, c, 96);
    },
  },
  // hills behind hills in the evening, feather grass, a high bird
  dala: {
    size: 15, rough: 0.62, inks: { a: ['#e3b667', 0], b: ['#cf8e3f', 0], c: ['#a5652f', 0], d: ['#74702f', 0], e: ['#4b5a31', 0], f: ['#2e3c2b', 0], sun: ['#f6e2ab', 0], bird: ['#2b2119', 0], grass: ['rgba(246,226,171,.75)', 0] },
    draw(g, c) {
      ground(g, c.a!); disc(g, 0.7, 0.1, 0.07, c.sun!); const hill = (y: number, h: number, k: number, p: number, ink: string): void => { { g.fillStyle = ink; g.beginPath(); g.moveTo(0, y + 1); for (let i = 0; i <= 64; i++) { const t = i / 64; g.lineTo(t, y + Math.sin((t * k + p) * TAU) * h + Math.sin((t * (k + 1) + p * 2.3) * TAU) * h * 0.55); } g.lineTo(1, y + 1); g.closePath(); g.fill(); } };
      hill(0.26, 0.05, 1, 0.1, c.b!); hill(0.4, 0.045, 2, 0.35, c.c!); hill(0.55, 0.05, 1, 0.62, c.d!); hill(0.7, 0.04, 2, 0.05, c.e!); hill(0.84, 0.035, 1, 0.3, c.f!);
      const r = dice(7); for (let i = 0; i < 70; i++) { const x = r(), y = 0.45 + r() * 0.5, h = 0.025 + r() * 0.035, b = (r() - 0.3) * 0.035; for (const o of [-1, 0, 1]) line(g, 0.0042, c.grass!, () => { g.moveTo(x + o, y); g.quadraticCurveTo(x + o + b * 0.2, y - h * 0.7, x + o + b, y - h); }); }
      hill(0.95, 0.012, 2, 0.5, c.a!); for (const [x, y, s] of [[0.22, 0.1, 0.09], [0.45, 0.17, 0.05]] as const) at(g, x, y, s, -0.12, () => { g.fillStyle = c.bird!; g.beginPath(); g.moveTo(-1, -0.18); g.quadraticCurveTo(-0.45, -0.42, -0.06, 0.02); g.lineTo(0, -0.16); g.lineTo(0.07, 0.02); g.quadraticCurveTo(0.45, -0.42, 1, -0.18); g.quadraticCurveTo(0.45, -0.2, 0.1, 0.16); g.lineTo(0.14, 0.34); g.lineTo(-0.12, 0.34); g.lineTo(-0.09, 0.16); g.quadraticCurveTo(-0.45, -0.2, -1, -0.18); g.fill(); });
    },
  },
  // a rug of narrow strips sewn together
  alasha: {
    size: 8, rough: 0.82, inks: { red: ['#9e2a20', 0], orange: ['#d9772b', 0], navy: ['#1e2c4a', 0], cream: ['#eadcbc', 0], green: ['#3c6247', 0], light: ['rgba(255,245,225,.06)', null], shade: ['rgba(0,0,0,.13)', null] },
    draw(g, c) {
      ground(g, c.red!); const strip = (y: number, h: number, ink: string): void => { g.fillStyle = ink; g.fillRect(0, y, 1, h); }, teeth = (y: number, h: number, n: number, ink: string): void => { for (let i = 0; i < n; i++) shape(g, [[i / n, y + h], [(i + 0.5) / n, y], [(i + 1) / n, y + h]], ink); }, gems = (y: number, h: number, n: number, out: string, inn: string): void => { for (let i = 0; i < n; i++) { const x = (i + 0.5) / n; shape(g, rhomb(x, y + h / 2, 0.42 / n, h * 0.46), out); shape(g, rhomb(x, y + h / 2, 0.2 / n, h * 0.22), inn); } }, boxes = (y: number, h: number, n: number, a: string): void => { for (let i = 0; i < n; i++) { g.fillStyle = a; g.fillRect((i + (Math.floor(i / 1) % 2 ? 0 : 0)) / n, y + (i % 2 ? h / 2 : 0), 1 / n, h / 2); } };
      strip(0, 0.03, c.cream!); strip(0.03, 0.13, c.navy!); gems(0.035, 0.12, 6, c.orange!, c.navy!); strip(0.16, 0.03, c.cream!); teeth(0.2, 0.06, 12, c.cream!); strip(0.27, 0.05, c.orange!); boxes(0.335, 0.05, 24, c.cream!); strip(0.4, 0.035, c.navy!);
      strip(0.46, 0.15, c.cream!); gems(0.465, 0.14, 5, c.red!, c.orange!); for (let i = 0; i < 5; i++) shape(g, rhomb(i / 5, 0.535, 0.02, 0.03), c.navy!); shape(g, rhomb(1, 0.535, 0.02, 0.03), c.navy!); strip(0.61, 0.025, c.green!); teeth(0.66, 0.06, 12, c.navy!); strip(0.73, 0.03, c.cream!); strip(0.76, 0.1, c.green!); boxes(0.775, 0.07, 16, c.orange!); strip(0.86, 0.03, c.cream!); strip(0.91, 0.06, c.orange!); for (let i = 0; i < 20; i++) disc(g, (i + 0.5) / 20, 0.94, 0.012, c.navy!);
      threads(g, c, 112);
    },
  },
  // glazed tiles of a dome: stars and crosses
  kumbez: {
    size: 6, rough: 0.16, inks: { sky: ['#1aa3b0', 0.05], deep: ['#0f4f8f', 0.05], white: ['#f2f4ec', 0], night: ['#0b2a52', 0.05], gold: ['#d8a53c', 1], light: ['rgba(255,255,255,.10)', null], shade: ['rgba(0,20,50,.16)', null] },
    draw(g, c) {
      ground(g, c.white!); const r = dice(11); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = (i + 0.5) / 2, y = (j + 0.5) / 2, tone = (k: number): void => { g.fillStyle = k < 0.33 ? c.light! : k < 0.66 ? c.shade! : 'transparent'; g.fill(); }; const eight = (s: number): [number, number][] => star(x, y, 8, s, s * 0.765); shape(g, eight(0.243), c.sky!); tone(r()); shape(g, eight(0.17), c.white!); shape(g, eight(0.158), c.deep!); tone(r()); for (let k = 0; k < 8; k++) at(g, x, y, 1, (k * TAU) / 8, () => { g.fillStyle = c.white!; g.beginPath(); g.ellipse(0, -0.082, 0.019, 0.042, 0, 0, TAU); g.fill(); }); disc(g, x, y, 0.03, c.gold!); }
      round(g, () => { for (const [x, y] of [[0, 0], [0.5, 0.5], [0.5, 0], [0, 0.5]] as const) { shape(g, star(x, y, 4, 0.243, 0.083), c.night!); shape(g, star(x, y, 4, 0.16, 0.05), c.sky!); shape(g, rhomb(x, y, 0.04), c.gold!); } });
    },
  },
  // the soft foot of a camel, row after row
  tuie: {
    size: 6, rough: 0.7, inks: { sand: ['#d3ad74', 0], earth: ['#5b3a22', 0], cream: ['#f1dfb9', 0], brick: ['#a24b26', 0], light: ['rgba(255,245,220,.06)', null], shade: ['rgba(60,30,0,.09)', null] },
    draw(g, c) {
      ground(g, c.sand!); const toes = (ink: string, grow: number): void => { g.fillStyle = ink; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * (0.07 - grow), 0.5 + grow); g.bezierCurveTo(k * (0.1 - grow), 0.1, k * (0.03 - grow), -0.3, k * (0.2 - grow * 0.4), -0.56 - grow); g.bezierCurveTo(k * (0.52 + grow), -0.5 - grow, k * (0.62 + grow), 0.02, k * (0.5 + grow), 0.36 + grow * 0.6); g.bezierCurveTo(k * (0.42 + grow), 0.6 + grow, k * 0.18, 0.6 + grow, k * (0.07 - grow), 0.5 + grow); g.fill(); } };
      round(g, () => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const x = (i + (j % 2 ? 0.75 : 0.25)) / 2, y = (j + 0.5) / 2; line(g, 0.05, c.earth!, () => { const [a, b, d, e] = rhomb(x, y, 0.25, 0.5); g.moveTo(...a!); g.lineTo(...b!); g.lineTo(...d!); g.lineTo(...e!); g.closePath(); }); } for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const x = (i + (j % 2 ? 0.75 : 0.25)) / 2, y = (j + 0.5) / 2; line(g, 0.016, c.cream!, () => { const [a, b, d, e] = rhomb(x, y, 0.25, 0.5); g.moveTo(...a!); g.lineTo(...b!); g.lineTo(...d!); g.lineTo(...e!); g.closePath(); }); at(g, x, y, 0.235, 0, () => { toes(c.cream!, 0.07); toes(c.earth!, 0); g.scale(0.99, 0.62); toes(c.brick!, -0.07); }); for (const k of [-1, 1]) { shape(g, rhomb(x, y + k * 0.25, 0.022, 0.04), c.brick!); } } for (const [x, y] of [[0.375, 0.25], [0.875, 0.25], [0.125, 0.75], [0.625, 0.75]] as const) { shape(g, rhomb(x, y, 0.04, 0.066), c.earth!); shape(g, rhomb(x, y, 0.024, 0.042), c.cream!); } }); threads(g, c, 80);
    },
  },
  // the coat of a snow leopard
  barys: {
    size: 9, rough: 0.55, inks: { snow: ['#e6e7e3', 0], smoke: ['#b4b7b6', 0], coal: ['#23262b', 0], ash: ['rgba(120,126,132,.28)', 0] },
    draw(g, c) {
      ground(g, c.snow!); const r = dice(23), spots: [number, number, number][] = []; for (let n = 0; n < 900 && spots.length < 30; n++) { const x = r(), y = r(), s = 0.058 + r() * 0.036; if (spots.every(([a, b, q]) => Math.hypot(((x - a + 1.5) % 1) - 0.5, ((y - b + 1.5) % 1) - 0.5) > (s + q) * 1.12)) spots.push([x, y, s]); }
      const soft = dice(5), blots = Array.from({ length: 26 }, () => [soft(), soft(), 0.05 + soft() * 0.09] as const); round(g, () => { for (const [x, y, s] of blots) disc(g, x, y, s, c.ash!); });
      const pieces = spots.map(() => ({ n: 3 + Math.floor(r() * 2), from: r() * TAU, w: Array.from({ length: 5 }, () => 0.3 + r() * 0.16), o: Array.from({ length: 5 }, () => 0.86 + r() * 0.22), e: 0.8 + r() * 0.2, turn: r() * TAU }));
      round(g, () => spots.forEach(([x, y, s], i) => { const p = pieces[i]!; at(g, x, y, s, p.turn, () => { g.scale(1, p.e); disc(g, 0, 0, 0.72, c.smoke!); for (let k = 0; k < p.n; k++) { const a = p.from + (k * TAU) / p.n, b = a + (TAU / p.n) * 0.7; line(g, p.w[k]!, c.coal!, () => g.arc(0, 0, p.o[k]! * 0.8, a, b)); } }); }));
      const small = dice(31); const dots = Array.from({ length: 46 }, () => [small(), small(), 0.008 + small() * 0.012] as const).filter(([x, y, s]) => spots.every(([a, b, q]) => Math.hypot(((x - a + 1.5) % 1) - 0.5, ((y - b + 1.5) % 1) - 0.5) > q * 1.15 + s)); round(g, () => { for (const [x, y, s] of dots) disc(g, x, y, s, c.coal!); });
    },
  },
  // silver with lines of black, as on a belt
  kumis: {
    size: 6, rough: 0.3, inks: { silver: ['#cfd3d8', 1], dark: ['#23262c', 0.5], grey: ['#8f969f', 1], bright: ['#f2f4f6', 1] },
    draw(g, c) {
      ground(g, c.silver!); for (const y of [0, 0.5]) { g.fillStyle = c.dark!; g.fillRect(0, y, 1, 0.012); g.fillRect(0, y + 0.07, 1, 0.012); for (let i = 0; i < 16; i++) { disc(g, (i + 0.5) / 16, y + 0.041, 0.021, c.dark!); disc(g, (i + 0.5) / 16, y + 0.038, 0.014, c.bright!); } }
      round(g, () => { for (const y of [0.29, 0.79]) for (let i = 0; i < 3; i++) { const x = (i + 0.5) / 3; at(g, x, y + 0.19, 0.2, 0, () => horns(g, 0.2, c.dark!)); at(g, x, y + 0.19, 0.2, 0, () => horns(g, 0.06, c.bright!)); at(g, x + 1 / 6, y - 0.15, 0.2, Math.PI, () => { horns(g, 0.2, c.dark!); }); at(g, x + 1 / 6, y - 0.15, 0.2, Math.PI, () => horns(g, 0.06, c.bright!)); shape(g, rhomb(x + 1 / 6, y + 0.135, 0.02, 0.046), c.dark!); shape(g, rhomb(x, y - 0.105, 0.02, 0.046), c.dark!); } }); const r = dice(3); for (let i = 0; i < 130; i++) { const x = r(), y = r(); line(g, 0.0022, c.grey!, () => { g.moveTo(x, y); g.lineTo(x + 0.02 + r() * 0.05, y + (r() - 0.5) * 0.006); }); }
    },
  },
  // the middle of a great carpet
  kilem: {
    size: 9, rough: 0.84, inks: { wine: ['#6e1420', 0], red: ['#a8242b', 0], navy: ['#172341', 0], gold: ['#dba94a', 0], cream: ['#f0e2c2', 0], teal: ['#1f6f6b', 0], light: ['rgba(255,240,215,.06)', null], shade: ['rgba(0,0,0,.13)', null] },
    draw(g, c) {
      ground(g, c.wine!); const steps = (x: number, y: number, s: number, n: number, ink: string): void => { g.fillStyle = ink; for (let i = 0; i < n; i++) { const a = s * (1 - i / n), b = (s * (i + 1)) / n; g.fillRect(x - a, y - b, a * 2, b * 2); } };
      round(g, () => { for (const [x, y] of [[0.25, 0.5], [0.75, 0]] as const) { steps(x, y, 0.25, 9, c.gold!); steps(x, y, 0.232, 9, c.navy!); steps(x, y, 0.175, 7, c.cream!); steps(x, y, 0.158, 7, c.red!); at(g, x, y, 0.115, 0, () => { cross(g, 0.24, c.cream!); shape(g, rhomb(0, 0, 0.26), c.gold!); }); for (let i = 0; i < 4; i++) at(g, x, y, 1, (i * Math.PI) / 2, () => { steps(0, -0.185, 0.02, 3, c.gold!); }); } for (const [x, y] of [[0.25, 0], [0.75, 0.5]] as const) { steps(x, y, 0.16, 7, c.gold!); steps(x, y, 0.145, 7, c.teal!); steps(x, y, 0.1, 5, c.cream!); steps(x, y, 0.085, 5, c.red!); steps(x, y, 0.045, 3, c.gold!); steps(x, y, 0.022, 2, c.wine!); } for (const [x, y] of [[0, 0.25], [0.5, 0.25], [0, 0.75], [0.5, 0.75]] as const) { steps(x, y, 0.036, 3, c.gold!); steps(x, y, 0.016, 2, c.navy!); } }); threads(g, c, 120);
    },
  },
  // tongues of fire that curl like horns
  ot: {
    size: 9, rough: 0.34, inks: { night: ['#120c0c', 0.1], deep: ['#7a1408', 0.1], red: ['#d4330c', 0.1], orange: ['#f58a14', 0.1], yellow: ['#ffdf6b', 0.1], spark: ['#ffc23d', 0.1] },
    draw(g, c) {
      ground(g, c.night!); const lick = (x: number, y: number, long: number, wide: number, bend: number, ink: string): void => { const a: [number, number][] = [], b: [number, number][] = []; for (let i = 0; i <= 40; i++) { const t = i / 40, m = y + Math.sin(t * 7.2 + bend) * 0.035 * t ** 0.6 + t * t * 0.05 * Math.sin(bend * 3), w = wide * 1.25 * Math.min(1, t * 5) ** 0.7 * (1 - t) ** 0.85 * (1 + 0.28 * Math.sin(t * 9 + bend * 2)); a.push([x - t * long, m - w]); b.push([x - t * long, m + w]); } shape(g, [...a, ...b.reverse()], ink); };
      const all = Array.from({ length: 10 }, (_, i) => ({ x: (i * 0.38 + 0.05) % 1, y: (i + 0.5) / 10, long: 0.62 + ((i * 7) % 5) * 0.075, wide: 0.046 + ((i * 3) % 4) * 0.007, bend: i * 1.9 })); for (const [ink, k, w, o] of [[c.deep!, 1.1, 1.5, 0], [c.red!, 1, 1.08, 0], [c.orange!, 0.78, 0.68, 0.004], [c.yellow!, 0.5, 0.34, 0.006]] as const) round(g, () => { for (const l of all) { lick(l.x - o, l.y, l.long * k, l.wide * w, l.bend, ink); } });
      const r = dice(17), sparks = Array.from({ length: 34 }, () => [r(), r(), 0.003 + r() * 0.006] as const); round(g, () => { for (const [x, y, s] of sparks) disc(g, x, y, s, c.spark!); });
    },
  },
  // the sky, the sun and its rays like grains
  aspan: {
    size: 8, rough: 0.36, inks: { sky: ['#1797bd', 0.1], deep: ['#0d6f97', 0.1], gold: ['#f0b73f', 1], pale: ['#8fd6e6', 0.1] },
    draw(g, c) {
      ground(g, c.sky!); for (const y of [0, 0.5]) { g.fillStyle = c.deep!; g.beginPath(); for (let i = 0; i <= 48; i++) g.lineTo(i / 48, y + 0.14 + Math.sin((i / 48) * TAU * 2 + y * 5) * 0.022); for (let i = 48; i >= 0; i--) g.lineTo(i / 48, y + 0.36 + Math.sin((i / 48) * TAU * 2 + 1.7 + y * 5) * 0.022); g.fill(); } for (let j = 0; j < 4; j++) { const y = j / 4; for (const o of [-1, 0, 1]) line(g, 0.01, j % 2 ? c.deep! : c.pale!, () => { for (let i = 0; i <= 48; i++) { const t = i / 48, v = y + o + 0.125 + Math.sin(t * TAU * 2 + j * 1.7) * 0.022; if (i) g.lineTo(t, v); else g.moveTo(t, v); } }); }
      round(g, () => { for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]] as const) { disc(g, x, y, 0.082, c.gold!); for (let i = 0; i < 24; i++) at(g, x, y, 1, (i * TAU) / 24, () => { g.fillStyle = c.gold!; g.beginPath(); g.ellipse(0, -0.139, 0.0095, 0.04, 0, 0, TAU); g.fill(); }); at(g, x, y + 0.04, 0.085, 0, () => horns(g, 0.17, c.deep!)); } for (const [x, y] of [[0.75, 0.25], [0.25, 0.75]] as const) { at(g, x, y, 0.13, 0, () => cross(g, 0.2, c.gold!)); shape(g, rhomb(x, y, 0.034), c.deep!); } });
    },
  },
  // scales of steel over each other, with rivets of brass
  batyr: {
    size: 6, rough: 0.34, inks: { gap: ['#14161a', 0.6], steel: ['#737b86', 1], edge: ['#c3cad2', 1], dim: ['#4b525c', 1], brass: ['#d9a845', 1] },
    draw(g, c) {
      ground(g, c.gap!); const scale = (k: number, ink: string): void => { g.fillStyle = ink; g.save(); g.scale(k, k); g.beginPath(); g.moveTo(-0.5, -0.5); g.lineTo(0.5, -0.5); g.lineTo(0.5, 0.05); g.bezierCurveTo(0.5, 0.42, 0.22, 0.6, 0, 0.72); g.bezierCurveTo(-0.22, 0.6, -0.5, 0.42, -0.5, 0.05); g.closePath(); g.fill(); g.restore(); };
      for (let j = 9; j >= -1; j--) for (let i = -1; i < 7; i++) at(g, (i + (((j % 2) + 2) % 2 ? 0.5 : 0) + 0.25) / 6, (j + 0.5) / 8, 1 / 6, 0, () => { scale(1.03, c.gap!); scale(0.95, c.edge!); g.translate(0, -0.05); scale(0.87, c.steel!); g.fillStyle = c.dim!; g.beginPath(); g.moveTo(-0.43, -0.5); g.lineTo(0.43, -0.5); g.lineTo(0.43, -0.2); g.lineTo(-0.43, -0.2); g.fill(); line(g, 0.05, c.edge!, () => { g.moveTo(0, 0.02); g.lineTo(0, 0.46); }); disc(g, 0, -0.02, 0.085, c.brass!); });
    },
  },
  // plates of gold like arrowheads and the horns of an argali on red cloth
  altyn: {
    size: 7, rough: 0.24, inks: { cloth: ['#6b0f14', 0], gold: ['#e2ab3c', 1], deep: ['#a06a16', 1], bright: ['#ffe08a', 1] },
    draw(g, c) {
      ground(g, c.cloth!); round(g, () => {
        for (const y of [0.17, 0.67]) for (let i = 0; i < 6; i++) { const x = (i + 0.5) / 6; shape(g, [[x - 0.078, y - 0.13], [x + 0.078, y - 0.13], [x + 0.078, y - 0.04], [x, y + 0.13], [x - 0.078, y - 0.04]], c.deep!); shape(g, [[x - 0.064, y - 0.118], [x + 0.064, y - 0.118], [x + 0.064, y - 0.045], [x, y + 0.1], [x - 0.064, y - 0.045]], c.gold!); line(g, 0.01, c.bright!, () => { g.moveTo(x, y - 0.1); g.lineTo(x, y + 0.07); g.moveTo(x - 0.042, y - 0.1); g.lineTo(x - 0.042, y - 0.04); g.moveTo(x + 0.042, y - 0.1); g.lineTo(x + 0.042, y - 0.04); }); }
        for (const y of [0.42, 0.92]) { for (let i = 0; i < 3; i++) { const x = (i + 0.5) / 3; at(g, x, y + 0.075, 0.145, 0, () => horns(g, 0.27, c.deep!, 0.06)); at(g, x, y + 0.075, 0.145, 0, () => horns(g, 0.15, c.gold!, 0.06)); at(g, x + 1 / 6, y + 0.01, 1, 0, () => { shape(g, rhomb(0, 0, 0.03, 0.06), c.gold!); shape(g, rhomb(0, 0, 0.013, 0.028), c.cloth!); }); } for (let i = 0; i < 18; i++) disc(g, (i + 0.5) / 18, y + 0.092, 0.0085, c.gold!); }
      });
    },
  },
  // the wing of a golden eagle: feathers over feathers, barred, with tips of gold
  qyran: {
    size: 7.5, rough: 0.5, inks: { gap: ['#150c07', 0], edge: ['#c58f45', 0.2], body: ['#54331c', 0], bar: ['#2b180d', 0], gold: ['#e9b04a', 0.85], shaft: ['#f3ddb0', 0] },
    draw(g, c) {
      ground(g, c.gap!); const feather = (k: number, long: number, ink: string): void => { g.fillStyle = ink; g.beginPath(); g.moveTo(-0.5 * k, -0.7); g.lineTo(0.5 * k, -0.7); g.bezierCurveTo(0.6 * k, 0.3, 0.52 * k, 0.95 * long, 0, 1.42 * long); g.bezierCurveTo(-0.52 * k, 0.95 * long, -0.6 * k, 0.3, -0.5 * k, -0.7); g.fill(); };
      for (let j = 8; j >= -3; j--) for (let i = -1; i < 6; i++) at(g, (i + (((j % 2) + 2) % 2 ? 0.5 : 0) + 0.25) / 5, (j + 0.5) / 6, 1 / 5, 0, () => { feather(1.06, 1.04, c.gap!); feather(0.97, 1, c.edge!); feather(0.83, 0.95, c.body!);
        for (const [y, w] of [[-0.18, 0.38], [0.16, 0.4], [0.5, 0.37], [0.82, 0.26]] as const) line(g, 0.12, c.bar!, () => { g.moveTo(-w, y - 0.14); g.lineTo(0, y + 0.06); g.lineTo(w, y - 0.14); });
        shape(g, [[-0.2, 0.98], [0, 0.86], [0.2, 0.98], [0, 1.32]], c.gold!); line(g, 0.055, c.shaft!, () => { g.moveTo(0, -0.7); g.lineTo(0, 1.22); }); });
    },
  },
  // garnets and turquoise in cells of gold, with rings of grains, as the jewellers of the great steppe set them
  zhauhar: {
    size: 6.5, rough: 0.16, inks: { gold: ['#d79c2f', 1], deep: ['#5f340b', 0.8], bright: ['#ffe08c', 1], garnet: ['#780919', 0.3], flame: ['#d53645', 0.3], teal: ['#17a79c', 0.1], pale: ['#c4f5ea', 0.1] },
    draw(g, c) {
      ground(g, c.gold!); const stone = (x: number, y: number, a: number, b: number, ink: string, glow: string): void => { const drop = (k: number, fill: string): void => { g.fillStyle = fill; g.beginPath(); g.moveTo(x, y + b * k); g.bezierCurveTo(x + a * 1.1 * k, y + b * 0.1, x + a * 1.25 * k, y - b * k, x, y - b * k); g.bezierCurveTo(x - a * 1.25 * k, y - b * k, x - a * 1.1 * k, y + b * 0.1, x, y + b * k); g.fill(); }; drop(1.28, c.deep!); drop(1, ink); g.fillStyle = glow; g.beginPath(); g.ellipse(x - a * 0.28, y - b * 0.42, a * 0.26, b * 0.22, 0, 0, TAU); g.fill(); };
      round(g, () => {
        for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]] as const) at(g, x, y, 1, 0, () => { for (let i = 0; i < 8; i++) at(g, 0, 0, 1, (i * TAU) / 8, () => stone(0, -0.147, 0.043, 0.064, c.garnet!, c.flame!)); disc(g, 0, 0, 0.071, c.deep!); disc(g, 0, 0, 0.058, c.teal!); disc(g, -0.017, -0.019, 0.016, c.pale!); for (let i = 0; i < 32; i++) at(g, 0, 0, 1, (i * TAU) / 32, () => { disc(g, 0, -0.237, 0.0125, c.deep!); disc(g, 0, -0.239, 0.0095, c.bright!); }); });
        for (const [x, y] of [[0.75, 0.25], [0.25, 0.75]] as const) at(g, x, y, 1, 0, () => { const cell = (k: number, ink: string): void => { const s = 0.236 * k, m = 0.118 * k; g.fillStyle = ink; g.beginPath(); g.moveTo(-s, -s); g.quadraticCurveTo(0, -m, s, -s); g.quadraticCurveTo(m, 0, s, s); g.quadraticCurveTo(0, m, -s, s); g.quadraticCurveTo(-m, 0, -s, -s); g.fill(); }; cell(1.05, c.deep!); cell(0.97, c.garnet!);
          for (let i = 0; i < 4; i++) at(g, 0, 0, 1, (i * TAU) / 4, () => { shape(g, [[0.03, -0.085], [0.16, -0.172], [0.088, -0.09]], c.flame!); line(g, 0.013, c.gold!, () => { g.moveTo(0, 0); g.lineTo(0, -0.17); g.moveTo(0.062, -0.062); g.lineTo(0.235, -0.235); }); }); disc(g, 0, 0, 0.071, c.deep!); disc(g, 0, 0, 0.063, c.gold!); shape(g, rhomb(0, 0, 0.05), c.deep!); shape(g, rhomb(0, 0, 0.041), c.teal!); shape(g, rhomb(-0.008, -0.01, 0.016), c.pale!); });
      });
    },
  },
};

const PAINT = ['guncoat', 'polymer', 'plastic', 'gunwood'], OTHER: Readonly<Record<string, readonly string[]>> = { tulki: [...PAINT, 'gunmetal'], aibalta: [...PAINT, 'bright'], qanjar: ['bright'] };
/** What a finish covers: paint, plastic and wood; the steel only where a weapon has little else. */
export const covered = (gun: string): readonly string[] => OTHER[gun] ?? PAINT;

/** One drawing with its own colours, or with how much of each of them is metal. */
function paint(id: string, n: number, metal: boolean): ImageData {
  const f = FINISH_LOOKS[id]!, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true })!; g.scale(n, n); const inks: Record<string, string> = {}; for (const [k, [ink, m]] of Object.entries(f.inks)) { const v = Math.round((m ?? 0) * 255); inks[k] = !metal ? ink : m === null ? 'transparent' : `rgb(${v},${v},${v})`; }
  f.draw(g, inks); return g.getImageData(0, 0, n, n);
}
/** The square of an ornament with `n` by `n` points, first row on top: red, green, blue, and how much it is metal. */
export function finishPixels(id: string, n: number): Uint8Array<ArrayBuffer> { const o = new Uint8Array(paint(id, n, false).data), m = paint(id, n, true).data; for (let i = 3; i < o.length; i += 4) o[i] = m[i - 3]!; return o; }
/** The ornament as a picture for a page. */
export function finishPicture(id: string, n: number): HTMLCanvasElement { const c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d')!.putImageData(paint(id, n, false), 0, 0); return c; }
