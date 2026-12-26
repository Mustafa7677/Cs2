/** ҚАМАЛ match replays (replay.html): a match on tape, played back from above on the radar of its town. */
import './replay.css';
import { unpackBaked, type RadarImage } from '../Maps/lightData.ts';
import { onRadar } from '../UI/hudMath.ts';
import { deathPlaces, findings, forgetTape, positions, table, tapes, type Mark, type Tape } from './tape.ts';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector(s) as T;
const el = <K extends keyof HTMLElementTagNameMap>(t: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(t); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const TEAM = ['#cfd6df', '#e8664a', '#4f8fe8'], WEAPON_KK: Record<string, string> = {};
const cv = $<HTMLCanvasElement>('#radar'), cx = cv.getContext('2d')!, scrub = $<HTMLInputElement>('#scrub'), clock = $('#clock'), playBtn = $<HTMLButtonElement>('#play'), speed = $<HTMLSelectElement>('#speed');
let T: Tape | null = null, radar: RadarImage | null = null, back: HTMLCanvasElement | null = null, t = 0, playing = false, last = 0;
const show = { deaths: false, mine: false, path: false };

/** The radar of the town, from its baked file; without it the tape is drawn on dark ground. */
async function radarOf(id: string): Promise<RadarImage | null> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}maps/${id}.qmap`); if (!res.ok) return null;
    let buf = new Uint8Array(await res.arrayBuffer()); if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    return unpackBaked(buf).radar;
  } catch { return null; }
}
/** Without a radar: a frame around everything that anybody has walked over. */
function frameOf(tp: Tape): RadarImage {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const f of tp.frames) for (const q of f.p) { x0 = Math.min(x0, q[1]!); x1 = Math.max(x1, q[1]!); y0 = Math.min(y0, q[2]!); y1 = Math.max(y1, q[2]!); }
  const span = Math.max(x1 - x0, y1 - y0, 400) + 300, size = 512; return { x0: (x0 + x1) / 2 - span / 2, y0: (y0 + y1) / 2 + span / 2, scale: span / size, size, upper: new Uint8Array(size * size * 4), lower: null };
}
function background(r: RadarImage): HTMLCanvasElement {
  const c = el('canvas'); c.width = c.height = r.size; const g = c.getContext('2d')!, im = g.createImageData(r.size, r.size); im.data.set(r.upper); g.putImageData(im, 0, 0); return c;
}

async function open(tp: Tape): Promise<void> {
  T = tp; t = 0; pause(); radar = (await radarOf(tp.map)) ?? frameOf(tp); back = background(radar);
  scrub.max = String(tp.length); scrub.value = '0'; scrub.disabled = false; playBtn.disabled = false;
  const rounds = $('#rounds'); rounds.innerHTML = '';
  for (const m of tp.marks) if (m.k === 'round') { const start = roundStart(m.round), b = el('button', `rd s${m.side}`, String(m.round)); b.type = 'button'; b.title = `${m.round}-раунд: ${m.side === 1 ? 'шабуылдаушылар' : m.side === 2 ? 'қорғаушылар' : '?'} ұтты (${cause(m.cause)})`; b.onclick = () => { t = start; sync(); }; rounds.append(b); }
  const board = $('#board'); board.innerHTML = '';
  const tb = el('table'), head = el('tr'); for (const h of ['Ойыншы', 'Құлатты', 'Құлады', 'Басқа', 'Бірінші']) head.append(el('th', '', h)); const thead = el('thead'); thead.append(head); tb.append(thead); const tbody = el('tbody');
  for (const l of table(tp)) { const tr = el('tr', l.me ? 'me' : ''); tr.style.setProperty('--c', TEAM[l.team] ?? '#ccc'); for (const v of [l.name, l.kills, l.deaths, l.kills ? `${Math.round((l.heads / l.kills) * 100)}%` : '-', l.first]) tr.append(el('td', '', String(v))); tbody.append(tr); }
  tb.append(tbody); board.append(tb);
  const f = $('#findings'); f.innerHTML = ''; for (const s of findings(tp)) f.append(el('li', '', s));
  const top = deathPlaces(tp).slice(0, 5); const pl = $('#places'); pl.innerHTML = ''; for (const [n, k] of top) pl.append(el('li', '', `${n}: ${k}`));
  $('#title').textContent = `${tp.mapName} · ${new Date(tp.at).toLocaleString('kk-KZ')}`;
  sync();
}
const cause = (c: string): string => (c === 'blown' ? 'бомба жарылды' : c === 'defused' ? 'бомба залалсыздандырылды' : 'бір жағы түгел құлады');
function roundStart(n: number): number { const prev = T!.marks.find((m) => m.k === 'round' && m.round === n - 1); return prev ? prev.t + 0.5 : 0; }
function roundAt(time: number): number { const r = T!.marks.find((m) => m.k === 'round' && m.t >= time); return r && r.k === 'round' ? r.round : (T!.marks.filter((m) => m.k === 'round').length + 1); }

// ---------------------------------------------------------------- drawing
function heat(points: [number, number][], color: string): void {
  if (!radar) return; const k = cv.width / radar.size; cx.save(); cx.globalCompositeOperation = 'lighter';
  for (const [x, y] of points) { const [px, py] = onRadar(radar, x, y), g = cx.createRadialGradient(px * k, py * k, 0, px * k, py * k, 22 * k); g.addColorStop(0, color); g.addColorStop(1, 'transparent'); cx.fillStyle = g; cx.fillRect(px * k - 22 * k, py * k - 22 * k, 44 * k, 44 * k); }
  cx.restore();
}
function draw(): void {
  if (!T || !radar || !back) return;
  const box = cv.parentElement!.getBoundingClientRect(), sz = Math.max(260, Math.min(box.width, innerHeight - 180)), dpr = Math.min(2, devicePixelRatio || 1);
  cv.style.width = cv.style.height = `${sz}px`; cv.width = cv.height = Math.round(sz * dpr); const k = cv.width / radar.size;
  cx.fillStyle = '#0f1318'; cx.fillRect(0, 0, cv.width, cv.height); cx.imageSmoothingEnabled = true; cx.drawImage(back, 0, 0, cv.width, cv.height);
  const kills = T.marks.filter((m): m is Extract<Mark, { k: 'kill' }> => m.k === 'kill'), me = Object.entries(T.people).find(([, w]) => w.me)?.[0];
  if (show.deaths) heat(kills.map((m) => [m.at[0], m.at[1]]), 'rgba(255,80,60,.35)');
  if (show.mine && me) heat(kills.filter((m) => String(m.who) === me).map((m) => [m.at[0], m.at[1]]), 'rgba(255,210,60,.55)');
  if (show.path && me) heat(T.frames.filter((_, i) => i % 4 === 0).flatMap((f) => f.p.filter((q) => String(q[0]) === me).map((q) => [q[1]!, q[2]!] as [number, number])), 'rgba(80,200,255,.12)');
  // the bomb, when it lies on a site
  const bomb = [...T.marks].reverse().find((m) => m.k === 'bomb' && m.t <= t && roundAt(m.t) === roundAt(t));
  if (bomb && bomb.k === 'bomb' && (bomb.what === 'planted' || bomb.what === 'defusing')) { const [px, py] = onRadar(radar, bomb.at[0], bomb.at[1]); cx.fillStyle = Math.floor(t * 2) % 2 ? '#ff3b30' : '#ffcc00'; cx.beginPath(); cx.arc(px * k, py * k, 7 * k, 0, Math.PI * 2); cx.fill(); }
  // falls of the last seconds: a cross where somebody fell, a line from whoever did it
  for (const m of kills) {
    const age = t - m.t; if (age < 0 || age > 4) continue; const [px, py] = onRadar(radar, m.at[0], m.at[1]), a = 1 - age / 4, col = TEAM[T.people[m.who]?.team ?? 0]!;
    if (m.from && age < 1.5) { const [fx, fy] = onRadar(radar, m.from[0], m.from[1]); cx.strokeStyle = `rgba(255,240,200,${a})`; cx.lineWidth = 1.5 * k; cx.beginPath(); cx.moveTo(fx * k, fy * k); cx.lineTo(px * k, py * k); cx.stroke(); }
    cx.strokeStyle = col; cx.globalAlpha = a; cx.lineWidth = 3 * k; const s = 6 * k; cx.beginPath(); cx.moveTo(px * k - s, py * k - s); cx.lineTo(px * k + s, py * k + s); cx.moveTo(px * k + s, py * k - s); cx.lineTo(px * k - s, py * k + s); cx.stroke(); cx.globalAlpha = 1;
  }
  for (const [id, [x, y, , yaw, hp]] of positions(T, t)) {
    const w = T.people[id], [px, py] = onRadar(radar, x, y), col = TEAM[w?.team ?? 0]!, a = (yaw * Math.PI) / 180, R = 7 * k;
    cx.fillStyle = 'rgba(255,255,255,.18)'; cx.beginPath(); cx.moveTo(px * k, py * k); cx.arc(px * k, py * k, 26 * k, -a - 0.45, -a + 0.45); cx.closePath(); cx.fill();
    cx.fillStyle = col; cx.beginPath(); cx.arc(px * k, py * k, R, 0, Math.PI * 2); cx.fill();
    if (w?.me) { cx.strokeStyle = '#f2b705'; cx.lineWidth = 3 * k; cx.stroke(); }
    cx.fillStyle = 'rgba(0,0,0,.55)'; cx.fillRect(px * k - R, py * k + R + 2 * k, 2 * R, 3 * k); cx.fillStyle = hp > 50 ? '#6fdc8c' : hp > 20 ? '#f6d38a' : '#ff6b5b'; cx.fillRect(px * k - R, py * k + R + 2 * k, (2 * R * Math.max(0, Math.min(100, hp))) / 100, 3 * k);
    cx.fillStyle = '#fff'; cx.font = `${Math.round(10 * k)}px system-ui`; cx.textAlign = 'center'; cx.fillText(w?.name ?? '', px * k, py * k - R - 3 * k); cx.textAlign = 'start';
  }
}
function feed(): void {
  const f = $('#feed'); f.innerHTML = ''; if (!T) return; const rd = roundAt(t);
  for (const m of T.marks) {
    if (m.t > t || (m.k !== 'round' && m.round !== rd && roundAt(m.t) !== rd)) continue; if (m.k === 'round' && m.round !== rd - 1 && m.round !== rd) continue;
    const time = `${Math.floor(m.t / 60)}:${String(Math.floor(m.t % 60)).padStart(2, '0')}`;
    let text = ''; if (m.k === 'kill') { const by = m.by !== null ? T.people[m.by]?.name ?? '?' : 'құлап'; text = `${by} → ${T.people[m.who]?.name ?? '?'}${m.head ? ' (басқа)' : ''}${m.w ? ` · ${WEAPON_KK[m.w] ?? m.w}` : ''}${m.place ? ` · ${m.place}` : ''}`; }
    else if (m.k === 'bomb') text = `Бомба: ${({ taken: 'алынды', dropped: 'түсіп қалды', planting: 'қойылып жатыр', planted: 'қойылды', defusing: 'залалсыздандырылуда', defused: 'залалсыздандырылды', blown: 'жарылды' } as Record<string, string>)[m.what] ?? m.what}${m.site ? ` (${m.site})` : ''}`;
    else text = `${m.round}-раунд: ${m.side === 1 ? 'шабуылдаушылар' : m.side === 2 ? 'қорғаушылар' : '?'} ұтты, ${cause(m.cause)}`;
    const li = el('li', m.k, `${time}  ${text}`); f.append(li);
  }
  f.scrollTop = f.scrollHeight;
}
function sync(): void { if (!T) return; scrub.value = String(t); clock.textContent = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')} · ${roundAt(t)}-раунд`; draw(); feed(); }
function frame(ts: number): void { if (!playing || !T) return; if (last) t = Math.min(T.length, t + ((ts - last) / 1000) * +speed.value); last = ts; if (t >= T.length) pause(); sync(); if (playing) requestAnimationFrame(frame); }
function play(): void { if (!T) return; if (t >= T.length) t = 0; playing = true; last = 0; playBtn.textContent = '❚❚'; playBtn.setAttribute('aria-label', 'Кідірту'); requestAnimationFrame(frame); }
function pause(): void { playing = false; playBtn.textContent = '▶'; playBtn.setAttribute('aria-label', 'Ойнату'); }
playBtn.onclick = () => (playing ? pause() : play());
scrub.oninput = () => { pause(); t = +scrub.value; sync(); };
$('#back5').onclick = () => { t = Math.max(0, t - 5); sync(); }; $('#fwd5').onclick = () => { if (T) t = Math.min(T.length, t + 5); sync(); };
for (const k of Object.keys(show) as (keyof typeof show)[]) { const b = $<HTMLInputElement>(`#show-${k}`); b.onchange = () => { show[k] = b.checked; draw(); }; }
addEventListener('resize', () => draw());
addEventListener('keydown', (e) => { if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return; if (e.key === ' ') { e.preventDefault(); playing ? pause() : play(); } else if (e.key === 'ArrowLeft') { t = Math.max(0, t - 5); sync(); } else if (e.key === 'ArrowRight' && T) { t = Math.min(T.length, t + 5); sync(); } });

async function list(): Promise<void> {
  const box = $('#tapes'); box.innerHTML = ''; let all: Tape[] = []; try { all = await tapes(); } catch { /* none */ }
  if (!all.length) { box.append(el('p', 'muted', 'Әзірге жазба жоқ. Боттармен не достарыңмен бір матч ойна: әр раундтан кейін ол осында сақталады.')); return; }
  for (const tp of all) {
    const rounds = tp.marks.filter((m) => m.k === 'round').length, kills = tp.marks.filter((m) => m.k === 'kill').length, row = el('div', 'tape');
    const b = el('button', 'pick', `${tp.mapName} · ${rounds ? `${rounds} раунд` : `${kills} құлау`} · ${Math.round(tp.length / 60)} мин`); b.type = 'button'; b.title = new Date(tp.at).toLocaleString('kk-KZ'); b.onclick = () => { box.querySelectorAll('.pick').forEach((x) => x.removeAttribute('aria-current')); b.setAttribute('aria-current', 'true'); void open(tp); };
    const del = el('button', 'del', 'Өшіру'); del.type = 'button'; del.onclick = async () => { if (!confirm('Бұл жазбаны өшіру керек пе?')) return; await forgetTape(tp.id); if (T?.id === tp.id) T = null; void list(); };
    row.append(b, del); box.append(row);
  }
  (box.querySelector('.pick') as HTMLButtonElement | null)?.click();
}
void list();
