// Adds a small ⬇ button to every chat in the left sidebar (export without opening the chat).
import { convIdFromUrl } from '../core/api.js';

const CLS = 'cgx-side-btn';
let observer = null;
let handler = null;

function ensureStyle() {
  if (document.getElementById('cgx-side-style')) return;
  const st = document.createElement('style');
  st.id = 'cgx-side-style';
  st.textContent = `
    .${CLS}{position:absolute;right:38px;top:50%;transform:translateY(-50%);display:none;z-index:20;
      background:#10a37f;color:#fff;border-radius:6px;padding:0 6px;font:600 12px/20px system-ui,sans-serif;cursor:pointer;
      box-shadow:0 1px 4px rgba(0,0,0,.3)}
    .${CLS}:hover{background:#0d8a6b}
    a:hover > .${CLS}, a:focus-within > .${CLS}{display:block}
    .${CLS}.busy{display:block;background:#555}`;
  document.head.appendChild(st);
}

function decorate(a) {
  if (a.querySelector(':scope > .' + CLS)) return;
  const id = convIdFromUrl(a.getAttribute('href') || '');
  if (!id) return;
  if (getComputedStyle(a).position === 'static') a.style.position = 'relative';
  const b = document.createElement('span');
  b.className = CLS;
  b.textContent = '⬇';
  b.title = 'Export this chat';
  const stop = (e) => { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); };
  ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach((ev) => b.addEventListener(ev, stop, true));
  b.addEventListener('click', async (e) => {
    stop(e);
    if (b.classList.contains('busy') || !handler) return;
    b.classList.add('busy');
    b.textContent = '…';
    try { await handler(id); b.textContent = '✓'; }
    catch (_) { b.textContent = '✕'; }
    setTimeout(() => { b.classList.remove('busy'); b.textContent = '⬇'; }, 1500);
  }, true);
  a.appendChild(b);
}

function scan() {
  document.querySelectorAll('nav a[href*="/c/"], aside a[href*="/c/"], #history a[href*="/c/"]').forEach(decorate);
}

export function enableSidebar(onExport) {
  handler = onExport;
  ensureStyle();
  scan();
  if (observer) return;
  let t;
  observer = new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 250); });
  observer.observe(document.body, { childList: true, subtree: true });
}

export function disableSidebar() {
  if (observer) observer.disconnect();
  observer = null;
  document.querySelectorAll('.' + CLS).forEach((b) => b.remove());
}
