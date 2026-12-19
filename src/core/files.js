// Saving files: either to a folder the user picked (no Save dialog) or a normal download.
import { settings } from './settings.js';

export function safeName(s) {
  return (s || 'chatgpt-chat').replace(/[^\p{L}\p{N} _.-]+/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'chatgpt-chat';
}

export function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}

// ---- folder handle kept in IndexedDB ----
const DB = 'cgpt-exporter', STORE = 'kv';
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbGet(k) {
  const db = await idb();
  return new Promise((res) => { const q = db.transaction(STORE).objectStore(STORE).get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); });
}
async function idbSet(k, v) {
  const db = await idb();
  return new Promise((res, rej) => { const t = db.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); });
}

let folder = null;
export async function getFolder() {
  if (folder) return folder;
  try { folder = (await idbGet('folder')) || null; } catch (_) { folder = null; }
  return folder;
}

export function folderSupported() { return typeof window.showDirectoryPicker === 'function'; }

export async function pickFolder() {
  if (!folderSupported()) throw new Error('This browser cannot save to folders');
  const h = await window.showDirectoryPicker({ id: 'cgpt-exporter', mode: 'readwrite' });
  folder = h;
  await idbSet('folder', h);
  return h;
}

/** Must be called at the start of a click handler (needs the user gesture). */
export async function ensureFolderPermission(interactive = true) {
  if (!settings().useFolder) return false;
  const h = await getFolder();
  if (!h) return false;
  let p = await h.queryPermission({ mode: 'readwrite' });
  if (p === 'prompt' && interactive) {
    try { p = await h.requestPermission({ mode: 'readwrite' }); } catch (_) { /* no gesture */ }
  }
  return p === 'granted';
}

async function folderReady() {
  if (!settings().useFolder) return null;
  const h = await getFolder();
  if (!h) return null;
  return (await h.queryPermission({ mode: 'readwrite' })) === 'granted' ? h : null;
}

/** path may contain sub-folders: "Bulk 2026-12-19/chat.md" */
export async function writeToFolder(dir, path, blob) {
  const parts = path.split('/').filter(Boolean);
  let d = dir;
  for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p, { create: true });
  const fh = await d.getFileHandle(parts[parts.length - 1], { create: true });
  const w = await fh.createWritable();
  await w.write(blob);
  await w.close();
}

/** Save one file. Returns 'folder' or 'download'. */
export async function saveFile(name, blob) {
  const dir = await folderReady();
  if (dir) {
    try { await writeToFolder(dir, name, blob); return 'folder'; }
    catch (e) { console.warn('[exporter] folder write failed, downloading instead', e); }
  }
  downloadBlob(blob, name.split('/').pop());
  return 'download';
}

export { folderReady };
