// Export engine: one conversation → any format; bulk export; copy.
import { getConversationRaw } from '../core/api.js';
import { parseConversation, applyRange, imageKeys } from '../core/parse.js';
import { loadImages } from '../core/images.js';
import { toMarkdown } from '../core/markdown.js';
import { settings, parseOpts, rangeOpts, markExported, getExportLog } from '../core/settings.js';
import { safeName, saveFile, folderReady, writeToFolder, downloadBlob } from '../core/files.js';

const lazyCache = {};
export function lazy(file) {
  return (lazyCache[file] ||= import(chrome.runtime.getURL(file)));
}

export const FORMATS = {
  md: { label: 'Markdown', ext: 'md', dir: 'Markdown' },
  pdf: { label: 'PDF', ext: 'pdf', dir: 'PDF' },
  docx: { label: 'Word', ext: 'docx', dir: 'Word' },
  html: { label: 'HTML', ext: 'html', dir: 'HTML' },
  json: { label: 'JSON', ext: 'json', dir: 'JSON' },
};

function needsImages(format, s) {
  if (format === 'html' || format === 'docx' || format === 'pdf') return true;
  if (format === 'md') return s.mdImages !== 'placeholder';
  return false;
}

async function prepare(id, { withImages, useRange = true, onStatus } = {}) {
  const s = settings();
  onStatus && onStatus('Downloading conversation…');
  const raw = await getConversationRaw(id);
  let conv = parseConversation(raw, parseOpts(s));
  conv.id = id;
  conv.url = `${location.origin}/c/${id}`;
  if (useRange) conv = applyRange(conv, rangeOpts(s));
  if (!conv.messages.length) throw new Error('No messages in the chosen range');
  let images = {};
  if (withImages && imageKeys(conv).length) {
    images = await loadImages(conv, (d, t) => onStatus && onStatus(`Downloading images ${d}/${t}…`));
  }
  return { raw, conv, images };
}

const dataUrls = (images) => Object.fromEntries(Object.entries(images).map(([k, v]) => [k, v ? v.dataUrl : null]));

/** Builds files for one conversation. Returns [{ path, data: Blob|Uint8Array|string }] */
async function buildFiles(format, { raw, conv, images }, { base, imgDir = 'images' } = {}) {
  const s = settings();
  if (format === 'json') {
    return [{ path: `${base}.json`, data: new Blob([JSON.stringify(raw, null, 2)], { type: 'application/json' }) }];
  }
  if (format === 'md') {
    const { md, files } = toMarkdown(conv, images, { imgMode: s.mdImages, timestamps: s.timestamps, imgDir });
    return [{ path: `${base}.md`, data: new Blob([md], { type: 'text/markdown;charset=utf-8' }) },
      ...Object.entries(files).map(([p, bytes]) => ({ path: p, data: bytes }))];
  }
  if (format === 'html') {
    const { buildHtml } = await lazy('html-export.js');
    const html = buildHtml({ title: conv.title, url: conv.url, exported: Date.now(), timestamps: s.timestamps, messages: conv.messages, images: dataUrls(images) });
    return [{ path: `${base}.html`, data: new Blob([html], { type: 'text/html;charset=utf-8' }) }];
  }
  if (format === 'docx') {
    const { buildDocx } = await lazy('docx-builder.js');
    return [{ path: `${base}.docx`, data: await buildDocx(conv, images, { timestamps: s.timestamps }) }];
  }
  throw new Error('Unknown format ' + format);
}

const toBlob = (d) => (d instanceof Blob ? d : new Blob([d]));

/** Export a single conversation. Returns a status message. */
export async function exportOne(id, format, { onStatus } = {}) {
  const s = settings();
  if (format === 'docx') lazy('docx-builder.js'); // start loading in parallel
  if (format === 'html') lazy('html-export.js');
  const data = await prepare(id, { withImages: needsImages(format, s), useRange: format !== 'json', onStatus });

  if (format === 'pdf') {
    onStatus && onStatus('Preparing PDF…');
    const key = 'pdfjob_' + Date.now();
    await chrome.storage.local.set({ [key]: {
      title: data.conv.title, url: data.conv.url, exported: Date.now(), timestamps: s.timestamps,
      messages: data.conv.messages, images: dataUrls(data.images),
    } });
    await chrome.runtime.sendMessage({ type: 'open-export', key });
    return '✅ PDF opened in a new tab → Save as PDF';
  }

  onStatus && onStatus(`Building ${FORMATS[format].label}…`);
  const base = safeName(data.conv.title);
  const files = await buildFiles(format, data, { base });
  let where;
  if (files.length === 1) {
    where = await saveFile(files[0].path, toBlob(files[0].data));
  } else {
    // markdown + image files
    const dir = await folderReady();
    if (dir) {
      for (const f of files) await writeToFolder(dir, f.path, toBlob(f.data));
      where = 'folder';
    } else {
      const { makeZip } = await lazy('zip.js');
      const zipFiles = {};
      for (const f of files) zipFiles[f.path] = f.data instanceof Blob ? new Uint8Array(await f.data.arrayBuffer()) : f.data;
      downloadBlob(makeZip(zipFiles), base + '.zip');
      where = 'download';
    }
  }
  return `✅ ${FORMATS[format].label} ${where === 'folder' ? 'saved to your folder' : 'downloaded'} (${data.conv.messages.length} messages)`;
}

/** Copy the chat as Markdown. Keeps the click's user-gesture by passing a promise to the clipboard. */
export async function copyMarkdown(id, { onStatus } = {}) {
  const s = settings();
  let count = 0;
  const mdPromise = (async () => {
    const { conv } = await prepare(id, { withImages: false, onStatus });
    count = conv.messages.length;
    return toMarkdown(conv, {}, { imgMode: 'placeholder', timestamps: s.timestamps }).md;
  })();
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': mdPromise.then((t) => new Blob([t], { type: 'text/plain' })) })]);
  } catch (_) {
    const text = await mdPromise;
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    if (!ok) throw new Error('Clipboard blocked by the browser — click the page and try again');
  }
  await mdPromise;
  return `✅ Copied ${count} messages as Markdown`;
}

/**
 * Bulk export. items: [{id,title,update_time}], formats: ['md','docx','html','json']
 * Writes straight into the chosen folder when allowed, otherwise downloads one zip.
 */
export async function exportMany(items, formats, { withImages, onProgress, isCancelled } = {}) {
  const s = settings();
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ').replace(':', '-');
  const root = `ChatGPT export ${stamp}`;
  const dir = await folderReady();
  const zipFiles = {};
  const errors = [];
  if (formats.includes('docx')) lazy('docx-builder.js');
  if (formats.includes('html')) lazy('html-export.js');
  const imgsNeeded = withImages && formats.some((f) => f !== 'json');

  let done = 0, next = 0;
  const exported = [];
  async function worker() {
    while (next < items.length) {
      if (isCancelled && isCancelled()) return;
      const it = items[next++];
      try {
        const raw = await getConversationRaw(it.id);
        const conv = parseConversation(raw, parseOpts(s));
        conv.id = it.id;
        conv.url = `${location.origin}/c/${it.id}`;
        const images = imgsNeeded && imageKeys(conv).length ? await loadImages(conv) : {};
        const base = `${safeName(conv.title || it.title)}-${it.id.slice(0, 6)}`;
        for (const f of formats) {
          const files = await buildFiles(f, { raw, conv, images }, { base, imgDir: 'images' });
          for (const file of files) {
            const path = `${root}/${FORMATS[f].dir}/${file.path}`;
            if (dir) await writeToFolder(dir, path, toBlob(file.data));
            else zipFiles[path] = file.data instanceof Blob ? new Uint8Array(await file.data.arrayBuffer()) : file.data;
          }
        }
        exported.push([it.id, it.update_time || Date.now()]);
      } catch (e) {
        console.warn('[exporter] bulk failed for', it.id, e);
        errors.push(`${it.title}: ${e.message}`);
      }
      onProgress && onProgress(++done, items.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(3, items.length) }, worker));
  if (exported.length) await markExported(exported);

  if (!dir && Object.keys(zipFiles).length) {
    if (errors.length) zipFiles[`${root}/errors.txt`] = errors.join('\n');
    const { makeZip } = await lazy('zip.js');
    downloadBlob(makeZip(zipFiles), `${root}.zip`);
  }
  return { ok: exported.length, failed: errors.length, where: dir ? 'folder' : 'zip', cancelled: isCancelled && isCancelled() };
}

export async function filterUnchanged(items) {
  const log = await getExportLog();
  return items.filter((it) => !(log[it.id] && it.update_time && log[it.id] >= it.update_time));
}
