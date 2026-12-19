import { api } from './api.js';
import { imageKeys } from './parse.js';

// ---------- images ----------

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function downloadUrlFor(pointer, convId) {
  const fid = pointer.replace(/^[a-z-]+:\/\//i, '');
  const tries = [
    `/backend-api/files/download/${fid}?conversation_id=${convId}&inline=false`,
    `/backend-api/files/${fid}/download`,
  ];
  for (const t of tries) {
    try {
      const j = await api(t, { retries: 1 });
      if (j && j.download_url) return new URL(j.download_url, location.origin).href;
    } catch (_) { /* try next */ }
  }
  throw new Error('no download url');
}

async function fetchBytes(url) {
  if (new URL(url).origin === location.origin) {
    const r = await fetch(url, { credentials: 'include' });
    if (!r.ok) throw new Error('img ' + r.status);
    return r.blob();
  }
  // cross-origin (signed CDN url) → let the background worker fetch it (no CORS limits)
  const res = await chrome.runtime.sendMessage({ type: 'fetch-binary', url });
  if (!res || !res.ok) throw new Error((res && res.error) || 'background fetch failed');
  return new Blob([b64ToBytes(res.b64)], { type: res.mime || 'application/octet-stream' });
}

// Normalise to PNG/JPEG/GIF (Word can't use WebP) and get the size
async function normalise(blob) {
  const bmp = await createImageBitmap(blob);
  const width = bmp.width, height = bmp.height;
  let type = blob.type;
  if (!/^image\/(png|jpeg|gif)$/.test(type)) {
    const cv = new OffscreenCanvas(width, height);
    cv.getContext('2d').drawImage(bmp, 0, 0);
    blob = await cv.convertToBlob({ type: 'image/png' });
    type = 'image/png';
  }
  bmp.close && bmp.close();
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return { mime: type, bytes, width, height };
}

function bytesToDataUrl(bytes, mime) {
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return `data:${mime};base64,${btoa(s)}`;
}

/** Downloads every image in the conversation in parallel (6 at a time). */
export async function loadImages(conv, onProgress) {
  const keys = imageKeys(conv);
  const images = {};
  let done = 0, i = 0;
  async function worker() {
    while (i < keys.length) {
      const key = keys[i++];
      try {
        const url = await downloadUrlFor(key, conv.id);
        const img = await normalise(await fetchBytes(url));
        img.dataUrl = bytesToDataUrl(img.bytes, img.mime);
        images[key] = img;
      } catch (e) {
        images[key] = null;
        console.warn('[exporter] image failed', key, e);
      }
      onProgress && onProgress(++done, keys.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, keys.length) }, worker));
  return images;
}

export function extFor(mime) {
  return mime === 'image/jpeg' ? 'jpg' : mime === 'image/gif' ? 'gif' : 'png';
}
