// Auto-backup: re-saves the open chat to your folder whenever a new reply has finished.
import { convIdFromUrl } from '../core/api.js';

let observer = null;
let timer = null;
let lastSig = null;
let lastId = null;

function signature() {
  const els = document.querySelectorAll('[data-message-author-role]');
  const last = els[els.length - 1];
  return `${els.length}:${last ? last.textContent.length : 0}`;
}

function streaming() {
  return !!document.querySelector('[data-testid="stop-button"], button[aria-label*="Stop" i]');
}

export function enableAutoBackup(doBackup) {
  if (observer) return;
  lastId = convIdFromUrl();
  lastSig = signature(); // baseline: don't save on page load
  observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const id = convIdFromUrl();
      if (!id) return;
      if (id !== lastId) { lastId = id; lastSig = signature(); return; } // switched chat
      if (streaming()) return;
      const sig = signature();
      if (sig === lastSig) return;
      lastSig = sig;
      try { await doBackup(id); } catch (e) { console.warn('[exporter] auto-backup failed', e); }
    }, 4000); // wait until the page is quiet (reply finished)
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

export function disableAutoBackup() {
  if (observer) observer.disconnect();
  observer = null;
  clearTimeout(timer);
}
