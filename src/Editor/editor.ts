/**
 * ҚАМАЛ map editor (editor.html): a town is drawn cell by cell from above, checked while it is drawn, and baked in the
 * browser; it is then kept on this device and found in the game's list of towns. A town can be passed on as a short link.
 */
import './editor.css';
import { at, check, decode, encode, HOUSE_H, inside, KIND, LEVELS, MAX_SIDE, MIN_SIDE, sane, starter, THEMES, townId, type Layout, type Problem } from './layout.ts';
import { forgetTown, keepTown, keptTowns } from './towns.ts';

type Tool = 'street' | 'house' | 'hall' | 'stairs' | 'att' | 'def' | 'siteA' | 'siteB' | 'crate';
const TOOLS: [Tool, string, string][] = [
  ['street', 'Көше', 'Ашық аспан астындағы жер'], ['house', 'Үй', 'Ішіне кіруге болмайтын үй (өшіргіш те осы)'], ['hall', 'Жабық жол', 'Үйдің астынан өтетін жол'],
  ['stairs', 'Баспалдақ', 'Келесі деңгейге шығады; қайта бассаң, бағыты бұрылады'], ['att', 'Шабуыл басы', 'Шабуылдаушылар осы жерден шығады'], ['def', 'Қорғаныс басы', 'Қорғаушылар осы жерден шығады'],
  ['siteA', 'A алаңы', 'Тартып, тіктөртбұрыш сыз'], ['siteB', 'B алаңы', 'Тартып, тіктөртбұрыш сыз'], ['crate', 'Жәшік', 'Тасалайтын жәшік қою не алу'],
];
const THEME_NAMES: Record<string, string> = { syganaq: 'Сырдария, күндіз', tortbaq: 'Хан бағы', almaty: 'Тау етегі', otyrar: 'Шөл' };
const SAVE = 'qamal.editor';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector(s) as T;
const el = <K extends keyof HTMLElementTagNameMap>(t: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(t); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

let L: Layout = load(), tool: Tool = 'street', lv = 0, hh = 1, undo: string[] = [], redo: string[] = [], problems: Problem[] = [], drag: [number, number] | null = null, last = '';

function load(): Layout {
  try { const s = localStorage.getItem(SAVE); if (s) return sane(JSON.parse(s)); } catch { /* a new town */ }
  return starter();
}
function remember(): void { try { localStorage.setItem(SAVE, JSON.stringify(L)); } catch { /* private mode */ } }
function snapshot(): void { undo.push(JSON.stringify(L)); if (undo.length > 80) undo.shift(); redo = []; }
function changed(): void { remember(); problems = check(L); draw(); report(); }

// ---------------------------------------------------------------- drawing
const cv = $<HTMLCanvasElement>('#grid'), cx = cv.getContext('2d')!;
let px = 24;
const STREET = ['#c8b48e', '#dcc79c', '#efdcb0'], HOUSE = ['#3b414c', '#4b525e', '#5e6673'];
function fit(): void {
  const box = cv.parentElement!.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  px = Math.max(10, Math.floor(Math.min(box.width / L.w, (innerHeight - 140) / L.h)));
  cv.style.width = `${px * L.w}px`; cv.style.height = `${px * L.h}px`; cv.width = Math.round(px * L.w * dpr); cv.height = Math.round(px * L.h * dpr); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function arrow(x: number, y: number, d: number): void {
  const a = [0, -Math.PI / 2, Math.PI, Math.PI / 2][d]!, r = px * 0.32; cx.save(); cx.translate(x, y); cx.rotate(a);
  cx.beginPath(); cx.moveTo(r, 0); cx.lineTo(-r * 0.6, -r * 0.7); cx.lineTo(-r * 0.6, r * 0.7); cx.closePath(); cx.fill(); cx.restore();
}
function draw(): void {
  fit();
  for (let j = 0; j < L.h; j++) for (let i = 0; i < L.w; i++) {
    const k = at(L, i, j), kind = L.kind[k]!, x = i * px, y = j * px;
    cx.fillStyle = kind === KIND.HOUSE ? HOUSE[L.dir[k]! % 3]! : STREET[L.level[k]!]!; cx.fillRect(x, y, px, px);
    if (kind === KIND.HALL) { cx.strokeStyle = 'rgba(40,30,20,.45)'; cx.lineWidth = 1; cx.beginPath(); for (let q = -px; q < px; q += 5) { cx.moveTo(x + q, y + px); cx.lineTo(x + q + px, y); } cx.save(); cx.rect(x, y, px, px); cx.clip(); cx.stroke(); cx.restore(); }
    if (kind === KIND.STAIRS) { cx.fillStyle = '#7a5a2a'; arrow(x + px / 2, y + px / 2, L.dir[k]!); }
    if (kind !== KIND.HOUSE && L.level[k]! > 0) { cx.fillStyle = 'rgba(20,20,20,.55)'; cx.font = `${Math.round(px * 0.34)}px system-ui`; cx.fillText(String(L.level[k]), x + 2, y + px * 0.34); }
  }
  cx.strokeStyle = 'rgba(0,0,0,.12)'; cx.lineWidth = 1; cx.beginPath(); for (let i = 0; i <= L.w; i++) { cx.moveTo(i * px + 0.5, 0); cx.lineTo(i * px + 0.5, L.h * px); } for (let j = 0; j <= L.h; j++) { cx.moveTo(0, j * px + 0.5); cx.lineTo(L.w * px, j * px + 0.5); } cx.stroke();
  for (const [i, j] of L.crates) { cx.fillStyle = '#8a5a2b'; cx.fillRect(i * px + px * 0.25, j * px + px * 0.25, px * 0.5, px * 0.5); cx.strokeStyle = '#3d2610'; cx.strokeRect(i * px + px * 0.25, j * px + px * 0.25, px * 0.5, px * 0.5); }
  for (const [id, r, c] of [['A', L.siteA, '#f2b705'], ['B', L.siteB, '#ff8c42']] as const) {
    cx.strokeStyle = c; cx.lineWidth = 3; cx.setLineDash([6, 4]); cx.strokeRect(r[0] * px + 1.5, r[1] * px + 1.5, (r[2] - r[0] + 1) * px - 3, (r[3] - r[1] + 1) * px - 3); cx.setLineDash([]);
    cx.fillStyle = c; cx.font = `bold ${Math.round(px * 1.2)}px system-ui`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(id, ((r[0] + r[2] + 1) / 2) * px, ((r[1] + r[3] + 1) / 2) * px); cx.textAlign = 'start'; cx.textBaseline = 'alphabetic';
  }
  for (const [t, c, s] of [['att', '#d8463c', 'Ш'], ['def', '#3a7bd5', 'Қ']] as const) {
    const [i, j] = L[t]; cx.fillStyle = c; cx.beginPath(); cx.arc((i + 0.5) * px, (j + 0.5) * px, px * 0.45, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = '#fff'; cx.font = `bold ${Math.round(px * 0.5)}px system-ui`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(s, (i + 0.5) * px, (j + 0.55) * px); cx.textAlign = 'start'; cx.textBaseline = 'alphabetic';
  }
  for (const p of problems) if (!p.soft) for (const [i, j] of p.cells ?? []) { cx.strokeStyle = '#ff3b30'; cx.lineWidth = 2; cx.strokeRect(i * px + 2, j * px + 2, px - 4, px - 4); }
  if (drag && (tool === 'siteA' || tool === 'siteB') && hover) { const [i0, j0] = drag, [i1, j1] = hover; cx.fillStyle = 'rgba(242,183,5,.25)'; cx.fillRect(Math.min(i0, i1) * px, Math.min(j0, j1) * px, (Math.abs(i1 - i0) + 1) * px, (Math.abs(j1 - j0) + 1) * px); }
}

// ---------------------------------------------------------------- painting
let hover: [number, number] | null = null;
const cellAt = (e: PointerEvent): [number, number] => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / px), Math.floor((e.clientY - r.top) / px)]; };
function paint(i: number, j: number, first: boolean): void {
  if (!inside(L, i, j)) return; const k = at(L, i, j);
  if (tool === 'street' || tool === 'hall') { L.kind[k] = tool === 'street' ? KIND.STREET : KIND.HALL; L.level[k] = lv; }
  else if (tool === 'house') { L.kind[k] = KIND.HOUSE; L.level[k] = 0; L.dir[k] = hh; L.crates = L.crates.filter(([a, b]) => a !== i || b !== j); }
  else if (tool === 'stairs') { if (first && L.kind[k] === KIND.STAIRS) L.dir[k] = (L.dir[k]! + 1) % 4; else { L.kind[k] = KIND.STAIRS; L.level[k] = Math.min(lv, LEVELS - 2); L.dir[k] = L.dir[k]! % 4; } }
  else if (tool === 'att' || tool === 'def') L[tool] = [i, j];
  else if (tool === 'crate' && first) { const n = L.crates.findIndex(([a, b]) => a === i && b === j); if (n >= 0) L.crates.splice(n, 1); else if (L.kind[k] === KIND.STREET) L.crates.push([i, j]); }
}
cv.addEventListener('pointerdown', (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); const [i, j] = cellAt(e); snapshot(); drag = [i, j]; hover = [i, j]; last = `${i},${j}`; paint(i, j, true); changed(); });
cv.addEventListener('pointermove', (e) => {
  const [i, j] = cellAt(e); hover = [i, j]; if (!drag) return;
  if (tool === 'siteA' || tool === 'siteB') { draw(); return; }
  if (tool === 'crate' || tool === 'att' || tool === 'def') { if (tool !== 'crate') { paint(i, j, false); changed(); } return; }
  if (`${i},${j}` !== last) { last = `${i},${j}`; paint(i, j, false); changed(); }
});
cv.addEventListener('pointerup', (e) => {
  if (drag && (tool === 'siteA' || tool === 'siteB')) { const [i0, j0] = drag, [i1, j1] = cellAt(e), c = (v: number, n: number): number => Math.max(0, Math.min(n - 1, v)); L[tool] = [c(Math.min(i0, i1), L.w), c(Math.min(j0, j1), L.h), c(Math.max(i0, i1), L.w), c(Math.max(j0, j1), L.h)]; }
  drag = null; changed();
});
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) { e.preventDefault(); const from = e.shiftKey ? redo : undo, to = e.shiftKey ? undo : redo, s = from.pop(); if (s) { to.push(JSON.stringify(L)); L = sane(JSON.parse(s)); changed(); } }
});

// ---------------------------------------------------------------- the panel
const toolbox = $('#tools');
for (const [id, name, hint] of TOOLS) { const b = el('button', 'tool', name); b.type = 'button'; b.title = hint; b.dataset.tool = id; b.setAttribute('aria-pressed', String(id === tool)); b.onclick = () => { tool = id; toolbox.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }; toolbox.append(b); }
const levels = $('#levels'); for (let q = 0; q < LEVELS; q++) { const b = el('button', 'lv', `${q}-деңгей`); b.type = 'button'; b.setAttribute('aria-pressed', String(q === lv)); b.onclick = () => { lv = q; levels.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }; levels.append(b); }
const heights = $('#heights'); ['Аласа', 'Орташа', 'Биік'].forEach((n, q) => { const b = el('button', 'lv', `${n} үй`); b.type = 'button'; b.title = `${HOUSE_H[q]} HU`; b.setAttribute('aria-pressed', String(q === hh)); b.onclick = () => { hh = q; heights.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }; heights.append(b); });
const nameIn = $<HTMLInputElement>('#name'), themeIn = $<HTMLSelectElement>('#theme'), wIn = $<HTMLInputElement>('#w'), hIn = $<HTMLInputElement>('#h');
for (const t of THEMES) { const o = el('option', '', THEME_NAMES[t] ?? t); o.value = t; themeIn.append(o); }
function fillPanel(): void { nameIn.value = L.name; themeIn.value = L.theme; wIn.value = String(L.w); hIn.value = String(L.h); wIn.min = hIn.min = String(MIN_SIDE); wIn.max = hIn.max = String(MAX_SIDE); }
nameIn.oninput = () => { L.name = nameIn.value.slice(0, 40); remember(); };
themeIn.onchange = () => { snapshot(); L.theme = themeIn.value as Layout['theme']; changed(); };
$('#resize').onclick = () => {
  const w = Math.max(MIN_SIDE, Math.min(MAX_SIDE, Math.round(+wIn.value))), h = Math.max(MIN_SIDE, Math.min(MAX_SIDE, Math.round(+hIn.value))); if (w === L.w && h === L.h) return; snapshot();
  const N: Layout = { ...L, w, h, kind: [], level: [], dir: [] };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const old = i < L.w && j < L.h ? at(L, i, j) : -1; N.kind.push(old < 0 ? KIND.HOUSE : L.kind[old]!); N.level.push(old < 0 ? 0 : L.level[old]!); N.dir.push(old < 0 ? 1 : L.dir[old]!); }
  const c = (v: number, n: number): number => Math.min(n - 1, v); N.att = [c(L.att[0], w), c(L.att[1], h)]; N.def = [c(L.def[0], w), c(L.def[1], h)]; N.siteA = [c(L.siteA[0], w), c(L.siteA[1], h), c(L.siteA[2], w), c(L.siteA[3], h)]; N.siteB = [c(L.siteB[0], w), c(L.siteB[1], h), c(L.siteB[2], w), c(L.siteB[3], h)]; N.crates = L.crates.filter(([i, j]) => i < w && j < h);
  L = N; changed();
};
$('#new').onclick = () => { if (!confirm('Жаңа қала бастау керек пе? Қазіргі сызба үлгімен ауысады (Ctrl+Z қайтарады).')) return; snapshot(); L = starter(); fillPanel(); changed(); };

const list = $('#problems'), state = $('#state'), bakeBtn = $<HTMLButtonElement>('#bake');
function report(): void {
  list.innerHTML = ''; const hard = problems.filter((p) => !p.soft);
  state.textContent = hard.length ? 'Қаланы әлі ойнауға болмайды:' : problems.length ? 'Ойнауға болады. Кеңестер:' : 'Қала дайын: екі команда да екі алаңға жетеді, қорғаушылар ертерек келеді.';
  state.className = hard.length ? 'bad' : 'ok';
  for (const p of problems) { const li = el('li', p.soft ? 'soft' : 'hard', p.kk); list.append(li); }
  bakeBtn.disabled = hard.length > 0 || baking;
}

// ---------------------------------------------------------------- passing a town on
const say = (t: string, bad = false): void => { const s = $('#share-out'); s.textContent = t; s.className = bad ? 'bad' : 'ok'; };
$('#link').onclick = async () => { const code = await encode(L), url = `${location.origin}${location.pathname}#${code}`; try { await navigator.clipboard.writeText(url); say('Сілтеме көшірілді. Досыңа жібер: ол ашқанда осы қала редакторда ашылады.'); } catch { prompt('Мына сілтемені көшір:', url); } };
$('#open-code').onclick = async () => { const c = prompt('Картаның сілтемесін не кодын қой:'); if (!c) return; try { const code = c.slice(c.indexOf('Q1')); snapshot(); L = await decode(code.trim()); fillPanel(); changed(); say('Қала ашылды.'); } catch (e) { say(String((e as Error).message), true); } };
$('#save-file').onclick = () => { const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(L)], { type: 'application/json' })); a.download = `${(L.name || 'qala').replace(/[^\p{L}\p{N}]+/gu, '-')}.qamal.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
$<HTMLInputElement>('#load-file').onchange = async (e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (!f || f.size > 400_000) return; try { snapshot(); L = sane(JSON.parse(await f.text())); fillPanel(); changed(); say('Файлдан ашылды.'); } catch (err) { say(String((err as Error).message), true); } };

// ---------------------------------------------------------------- light, then play
let baking = false;
const bar = $<HTMLProgressElement>('#progress'), bakeSay = $('#bake-say'), kept = $('#kept');
async function picture(radar: { size: number; upper: Uint8Array }): Promise<string> {
  const c = el('canvas'); c.width = c.height = radar.size; const g = c.getContext('2d')!, im = g.createImageData(radar.size, radar.size); im.data.set(radar.upper); g.fillStyle = '#171c23'; g.fillRect(0, 0, c.width, c.height);
  const t = el('canvas'); t.width = t.height = radar.size; t.getContext('2d')!.putImageData(im, 0, 0); g.drawImage(t, 0, 0);
  const s = el('canvas'); s.width = 320; s.height = 200; const q = s.getContext('2d')!; q.fillStyle = '#171c23'; q.fillRect(0, 0, 320, 200); q.drawImage(c, 60, 0, 200, 200); return s.toDataURL('image/webp', 0.82);
}
bakeBtn.onclick = () => {
  if (baking) return; baking = true; bakeBtn.disabled = true; bar.hidden = false; bar.value = 0; bakeSay.textContent = 'Қала салынып жатыр...';
  const w = new Worker(new URL('./bake.worker.ts', import.meta.url), { type: 'module' }), snap = sane(JSON.parse(JSON.stringify(L))), t0 = performance.now();
  w.onmessage = async (e: MessageEvent<{ say?: string; share?: number; done?: Uint8Array; radar?: { size: number; upper: Uint8Array }; error?: string }>) => {
    const d = e.data;
    if (d.share !== undefined) { bar.value = d.share; bakeSay.textContent = `Жарық пен боттардың жолы есептелуде: ${Math.round(d.share * 100)}% (${Math.round((performance.now() - t0) / 1000)} с). Бетті жаппа.`; return; }
    w.terminate(); baking = false; bar.hidden = true;
    if (d.error || !d.done) { bakeSay.textContent = `Есептеу сәтсіз аяқталды: ${d.error ?? 'белгісіз қате'}`; report(); return; }
    const id = townId(snap); await keepTown({ id, layout: snap, qmap: d.done, picture: d.radar ? await picture(d.radar) : '', at: Date.now() });
    bakeSay.innerHTML = ''; const a = el('a', 'play', `«${snap.name || 'Менің қалам'}» қаласында ойнау`); a.href = `./?town=${id}`; bakeSay.append(el('span', '', `Дайын (${Math.round((performance.now() - t0) / 1000)} с). Қала осы құрылғыда сақталды және ойынның қалалар тізімінде тұр. `), a);
    report(); showKept();
  };
  w.onerror = (e) => { w.terminate(); baking = false; bar.hidden = true; bakeSay.textContent = `Есептеу сәтсіз: ${e.message}`; report(); };
  w.postMessage({ layout: snap });
};
async function showKept(): Promise<void> {
  kept.innerHTML = ''; let all: Awaited<ReturnType<typeof keptTowns>> = []; try { all = await keptTowns(); } catch { /* none */ }
  if (!all.length) { kept.append(el('p', 'muted', 'Әзірге сақталған қала жоқ.')); return; }
  for (const k of all) {
    const row = el('div', 'kept'), img = el('img'); img.src = k.picture; img.alt = ''; const a = el('a', '', k.layout.name || 'Менің қалам'); a.href = `./?town=${k.id}`;
    const edit = el('button', 'small', 'Өңдеу'); edit.type = 'button'; edit.onclick = () => { snapshot(); L = sane(k.layout); fillPanel(); changed(); scrollTo({ top: 0 }); };
    const del = el('button', 'small', 'Өшіру'); del.type = 'button'; del.onclick = async () => { if (!confirm(`«${k.layout.name}» қаласын бұл құрылғыдан өшіру керек пе?`)) return; await forgetTown(k.id); showKept(); };
    row.append(img, a, edit, del); kept.append(row);
  }
}

// ---------------------------------------------------------------- start
(async () => {
  const code = location.hash.slice(1); if (code.startsWith('Q1')) { try { L = await decode(decodeURIComponent(code)); say('Сілтемедегі қала ашылды.'); } catch (e) { say(String((e as Error).message), true); } }
  fillPanel(); changed(); showKept(); addEventListener('resize', draw);
})();
