/**
 * Towns drawn in the map editor, kept on this device (IndexedDB): the drawing, the light worked out for it, and a picture
 * for the menu. At start the game adds them to its towns before the menu is made, so they are played like any other town.
 */
import { addTown, MAPS } from '../Maps/registry.ts';
import { buildTown, metaOf, sane, type Layout } from './layout.ts';

export interface Kept { id: string; layout: Layout; qmap: Uint8Array; picture: string; at: number }
const DB = 'qamal-towns', STORE = 'towns', files = new Map<string, Uint8Array>(), pictures = new Map<string, string>();

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
}
async function tx<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open(); try { return await new Promise<T>((ok, no) => { const t = db.transaction(STORE, mode), r = act(t.objectStore(STORE)); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); } finally { db.close(); }
}
export const keepTown = (k: Kept): Promise<unknown> => tx('readwrite', (s) => s.put(k));
export const forgetTown = (id: string): Promise<unknown> => tx('readwrite', (s) => s.delete(id));
export const keptTowns = async (): Promise<Kept[]> => ((await tx('readonly', (s) => s.getAll())) as Kept[]).sort((a, b) => b.at - a.at);

/** The light of a town of one's own, if it is one. */
export const townFile = (id: string): Uint8Array | null => files.get(id) ?? null;
export const townPicture = (id: string): string | null => pictures.get(id) ?? null;

/** Adds the towns kept on this device to the game; `?town=<id>` also picks one in the settings. Never fails the game. */
export async function mountTowns(): Promise<void> {
  try {
    if (typeof indexedDB === 'undefined') return;
    for (const k of (await keptTowns()).slice(0, 12)) {
      let L: Layout; try { L = sane(k.layout); } catch { continue; }
      files.set(k.id, k.qmap); pictures.set(k.id, k.picture);
      addTown(k.id, { meta: { ...metaOf(L), id: k.id }, build: () => ({ ...buildTown(L), meta: { ...metaOf(L), id: k.id } }), view: { x: 0, y: -200, z: 760, yaw: 90, pitch: -62, fov: 62 } });
    }
    const want = new URLSearchParams(location.search).get('town');
    if (want && MAPS[want] && files.has(want)) { const key = 'qamal.settings', s = JSON.parse(localStorage.getItem(key) || '{}') as Record<string, unknown>; s.map = want; localStorage.setItem(key, JSON.stringify(s)); }
  } catch { /* the towns of the game are still there */ }
}
