import { convIdFromUrl, listConversations } from '../core/api.js';
import { loadSettings, settings, saveSettings } from '../core/settings.js';
import { getFolder, pickFolder, ensureFolderPermission, folderSupported, folderReady, downloadBlob, safeName } from '../core/files.js';
import { exportOne, copyMarkdown, exportMany, filterUnchanged, FORMATS } from './exporter.js';
import { createScrollCapture } from './scroll.js';
import { enableSidebar, disableSidebar } from './sidebar.js';
import { enableAutoBackup, disableAutoBackup } from './autobackup.js';

(async function main() {
  if (window.__cgptExporter) return;
  window.__cgptExporter = true;
  await loadSettings();

  // ---------- shadow-DOM panel (isolated from ChatGPT's CSS) ----------
  const host = document.createElement('div');
  host.id = 'cgx-host';
  host.style.cssText = 'all:initial;position:fixed;z-index:2147483000;bottom:90px;right:16px';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
<style>
  :host{all:initial}
  *{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  .panel{width:272px;background:#1f1f1f;color:#ececec;border-radius:14px;padding:12px;box-shadow:0 6px 24px rgba(0,0,0,.45);font-size:13px;max-height:calc(100vh - 120px);overflow:auto}
  .hdr{display:flex;align-items:center;gap:8px;margin-bottom:8px}
  .hdr b{flex:1;font-size:14px}
  .icon{background:none;border:0;color:#aaa;cursor:pointer;font-size:15px;padding:2px 4px;border-radius:6px}
  .icon:hover{background:#333;color:#fff}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}
  button.b{border:0;border-radius:9px;padding:8px 9px;cursor:pointer;color:#fff;background:#3a3a3a;text-align:left;font-size:12.5px;line-height:1.2}
  button.b:hover{filter:brightness(1.15)}
  button.b:disabled{opacity:.5;cursor:default}
  button.md{background:#10a37f}button.pdf{background:#c0392b}button.docx{background:#2b579a}button.html{background:#d35400}button.json{background:#6c5ce7}button.copy{background:#555}
  .wide{grid-column:1/-1}
  .sec{margin-top:10px;border-top:1px solid #333;padding-top:8px}
  .sec>summary{cursor:pointer;color:#bbb;font-size:12px;list-style:none;user-select:none}
  .sec>summary::before{content:'▸ '}.sec[open]>summary::before{content:'▾ '}
  .row{display:flex;align-items:center;gap:6px;margin:6px 0;flex-wrap:wrap}
  label{display:flex;align-items:center;gap:6px;cursor:pointer}
  label.row{flex-wrap:nowrap;align-items:flex-start;line-height:1.35}
  label.row input{flex:none;margin:2px 0 0}
  select,input[type=number],input[type=text]{background:#2b2b2b;color:#eee;border:1px solid #444;border-radius:6px;padding:4px 6px;font-size:12px}
  input[type=number]{width:62px}
  .muted{color:#999;font-size:11.5px}
  .status{margin-top:8px;font-size:12px;color:#ddd;min-height:16px;word-wrap:break-word}
  .bar{height:4px;background:#333;border-radius:3px;margin-top:6px;overflow:hidden;display:none}
  .bar>i{display:block;height:100%;width:0;background:#10a37f;transition:width .2s}
  .fab{width:44px;height:44px;border-radius:50%;background:#10a37f;color:#fff;border:0;font-size:20px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.4);display:none}
  kbd{background:#333;border-radius:4px;padding:0 4px;font-size:11px}
  /* bulk modal */
  .ov{position:fixed;inset:0;background:rgba(0,0,0,.55);display:none;align-items:center;justify-content:center}
  .modal{width:min(640px,92vw);max-height:86vh;background:#1f1f1f;color:#eee;border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:8px;box-shadow:0 10px 40px rgba(0,0,0,.6);font-size:13px}
  .list{flex:1;overflow:auto;border:1px solid #333;border-radius:8px;min-height:200px;max-height:46vh}
  .item{display:flex;gap:8px;align-items:center;padding:5px 8px;border-bottom:1px solid #2a2a2a}
  .item:hover{background:#262626}
  .item .t{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .item .d{color:#888;font-size:11px;white-space:nowrap}
  .item.done .t::after{content:' ✓ exported';color:#10a37f;font-size:11px}
</style>
<button class="fab" title="Export chat">⬇</button>
<div class="panel">
  <div class="hdr"><b>📄 Export this chat</b><button class="icon" data-a="min" title="Minimise">—</button></div>
  <div class="grid">
    <button class="b md" data-f="md">⚡ Markdown</button>
    <button class="b pdf" data-f="pdf">📕 PDF</button>
    <button class="b docx" data-f="docx">📘 Word</button>
    <button class="b html" data-f="html">🌐 HTML</button>
    <button class="b json" data-f="json">🧾 JSON</button>
    <button class="b copy" data-a="copy">📋 Copy MD</button>
    <button class="b wide" data-a="bulk">📚 Bulk export (all / selected chats)…</button>
  </div>
  <div class="bar"><i></i></div>
  <div class="status">Ready</div>

  <details class="sec" data-k="opts">
    <summary>Options</summary>
    <div class="row">Messages:
      <select data-s="rangeMode"><option value="all">All</option><option value="range">Range</option><option value="last">Last N</option></select>
      <span data-show="range">#<input type="number" min="1" data-s="rangeFrom"> to <input type="number" min="1" data-s="rangeTo" placeholder="end"></span>
      <span data-show="last"><input type="number" min="1" data-s="rangeLast"></span>
    </div>
    <div class="row">Markdown images:
      <select data-s="mdImages"><option value="placeholder">[image] text</option><option value="embed">Embedded in .md</option><option value="files">Separate files (.zip)</option></select>
    </div>
    <label class="row"><input type="checkbox" data-s="timestamps"> Timestamps</label>
    <label class="row"><input type="checkbox" data-s="reasoning"> Include model reasoning (thinking)</label>
    <label class="row"><input type="checkbox" data-s="tools"> Include tool / web-browsing steps</label>
    <label class="row"><input type="checkbox" data-s="versions"> Include other versions (edits / regenerations)</label>
    <div class="sec">
      <label class="row"><input type="checkbox" data-s="useFolder"> Save straight to a folder (no Save dialog)</label>
      <div class="row"><button class="b" data-a="pick">📁 Choose folder</button><span class="muted" data-folder>No folder chosen</span></div>
      <label class="row"><input type="checkbox" data-s="autoBackup"> Auto-backup this chat after every new reply (needs folder)</label>
    </div>
    <div class="sec">
      <label class="row"><input type="checkbox" data-s="sidebarButtons"> ⬇ buttons in the sidebar chat list</label>
      <div class="row">Sidebar & auto-backup format:
        <select data-s="quickFormat"><option value="md">Markdown</option><option value="docx">Word</option><option value="html">HTML</option><option value="json">JSON</option><option value="pdf">PDF (sidebar only)</option></select>
      </div>
      <div class="muted">Shortcuts: <kbd>Alt+Shift+M</kbd> Markdown · <kbd>Alt+Shift+P</kbd> PDF · <kbd>Alt+Shift+W</kbd> Word · <kbd>Alt+Shift+C</kbd> copy. Change them at chrome://extensions/shortcuts</div>
    </div>
  </details>

  <details class="sec" data-k="scroll">
    <summary>Fallback: capture while scrolling</summary>
    <div class="grid" style="margin-top:6px">
      <button class="b wide" data-a="cap">⏺ Capture while scrolling</button>
      <button class="b" data-a="auto">🔄 Auto-scroll</button>
      <button class="b" data-a="save">💾 Save .md</button>
      <button class="b wide" data-a="clear" style="background:#5a2a2a">🗑 Clear captured</button>
    </div>
  </details>
</div>

<div class="ov">
  <div class="modal">
    <div class="hdr"><b>📚 Bulk export</b><button class="icon" data-a="bclose">✕</button></div>
    <div class="row"><input type="text" data-q placeholder="Search chats…" style="flex:1">
      <button class="b" data-a="ball">Select all</button><button class="b" data-a="bnone">None</button></div>
    <div class="list"><div class="muted" style="padding:10px">Loading chats…</div></div>
    <div class="row">Formats:
      <label><input type="checkbox" data-bf="md"> Markdown</label>
      <label><input type="checkbox" data-bf="docx"> Word</label>
      <label><input type="checkbox" data-bf="html"> HTML</label>
      <label><input type="checkbox" data-bf="json"> JSON</label>
    </div>
    <div class="row">
      <label><input type="checkbox" data-s="bulkImages"> Include images (slower)</label>
      <label><input type="checkbox" data-s="bulkSkipUnchanged"> Skip chats unchanged since last export</label>
    </div>
    <div class="muted" data-dest></div>
    <div class="bar" data-bbar><i></i></div>
    <div class="row"><span data-bstatus style="flex:1"></span>
      <button class="b" data-a="bcancel" style="display:none;background:#5a2a2a">Cancel</button>
      <button class="b md" data-a="bstart">Export selected</button></div>
  </div>
</div>`;
  document.documentElement.appendChild(host);

  const $ = (s) => root.querySelector(s);
  const $$ = (s) => [...root.querySelectorAll(s)];
  const panel = $('.panel'), fab = $('.fab');
  const statusEl = $('.status'), bar = $('.bar'), barI = $('.bar>i');
  const setStatus = (t) => { statusEl.textContent = t; };
  const setProgress = (d, t) => {
    if (!t) { bar.style.display = 'none'; return; }
    bar.style.display = 'block';
    barI.style.width = Math.round((d / t) * 100) + '%';
  };

  // ---------- open / minimise ----------
  function showPanel(open) {
    panel.style.display = open ? 'block' : 'none';
    fab.style.display = open ? 'none' : 'block';
    if (settings().panelOpen !== open) saveSettings({ panelOpen: open });
  }
  showPanel(settings().panelOpen);
  $('[data-a="min"]').onclick = () => showPanel(false);
  fab.onclick = () => showPanel(true);

  // ---------- run wrapper ----------
  let busy = false;
  async function run(label, fn) {
    if (busy) { setStatus('Busy — please wait…'); return; }
    busy = true;
    const t0 = performance.now();
    try {
      await ensureFolderPermission(true); // needs the click gesture → do it first
      const msg = await fn();
      if (msg) setStatus(msg);
      return true;
    } catch (e) {
      console.error('[exporter]', e);
      setStatus(`${label} failed: ${e.message}`);
      return false;
    } finally {
      busy = false;
      setProgress(0, 0);
      console.log(`[exporter] ${label} took ${Math.round(performance.now() - t0)} ms`);
    }
  }
  const currentId = () => {
    const id = convIdFromUrl();
    if (!id) throw new Error('Open a conversation first');
    return id;
  };
  const onStatus = (t) => {
    setStatus(t);
    const m = t.match(/(\d+)\/(\d+)/);
    if (m) setProgress(+m[1], +m[2]);
  };

  const exportCurrent = (f) => run(FORMATS[f].label, () => exportOne(currentId(), f, { onStatus }));
  const copyCurrent = () => run('Copy', () => copyMarkdown(currentId(), { onStatus }));
  $$('[data-f]').forEach((b) => (b.onclick = () => exportCurrent(b.dataset.f)));
  $('[data-a="copy"]').onclick = copyCurrent;

  // ---------- settings binding ----------
  function syncInputs() {
    const s = settings();
    $$('[data-s]').forEach((el) => {
      const k = el.dataset.s;
      if (el === root.activeElement && el.type !== 'checkbox' && el.tagName !== 'SELECT') return; // don't clobber typing
      if (el.type === 'checkbox') el.checked = !!s[k];
      else el.value = s[k] ?? '';
    });
    $$('[data-show]').forEach((el) => (el.style.display = el.dataset.show === s.rangeMode ? '' : 'none'));
    $$('[data-bf]').forEach((el) => (el.checked = s.bulkFormats.includes(el.dataset.bf)));
  }
  $$('[data-s]').forEach((el) => {
    if (el.type === 'number') el.addEventListener('input', () => { el.dispatchEvent(new Event('change')); });
    el.addEventListener('change', async () => {
      const k = el.dataset.s;
      const v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? (el.value === '' ? '' : +el.value) : el.value;
      await saveSettings({ [k]: v });
      syncInputs();
      applyFeatures();
      if (k === 'useFolder' && v && !(await getFolder())) pickFolderUI();
      if (k === 'autoBackup' && v && !settings().useFolder) setStatus('Tip: auto-backup needs “Save straight to a folder” turned on');
    });
  });
  $$('[data-bf]').forEach((el) => el.addEventListener('change', () => {
    saveSettings({ bulkFormats: $$('[data-bf]').filter((x) => x.checked).map((x) => x.dataset.bf) });
  }));
  syncInputs();

  async function showFolderName() {
    const h = await getFolder();
    $('[data-folder]').textContent = h ? `📁 ${h.name}` : (folderSupported() ? 'No folder chosen' : 'Not supported in this browser');
  }
  async function pickFolderUI() {
    try {
      await pickFolder();
      await saveSettings({ useFolder: true });
      syncInputs();
      showFolderName();
      setStatus('✅ Folder set — exports go straight there');
    } catch (e) {
      if (e.name !== 'AbortError') setStatus('Folder: ' + e.message);
    }
  }
  $('[data-a="pick"]').onclick = pickFolderUI;
  showFolderName();

  // ---------- sidebar + auto-backup ----------
  function applyFeatures() {
    const s = settings();
    if (s.sidebarButtons) enableSidebar(async (id) => {
      if (busy) throw new Error('busy');
      const ok = await run('Sidebar export', () => exportOne(id, settings().quickFormat, { onStatus }));
      if (!ok) throw new Error('failed');
    });
    else disableSidebar();

    if (s.autoBackup) enableAutoBackup(async (id) => {
      if (busy) return;
      const dir = await folderReady();
      if (!dir) { setStatus('⏸ Auto-backup paused: click any export button once to allow folder access'); return; }
      const qf = settings().quickFormat;
      const f = qf === 'pdf' ? 'md' : qf;
      busy = true;
      try { await exportOne(id, f, {}); setStatus(`💾 Auto-backup saved (${new Date().toLocaleTimeString()})`); }
      finally { busy = false; }
    });
    else disableAutoBackup();
  }
  applyFeatures();

  // ---------- scroll capture ----------
  const sc = createScrollCapture({
    setStatus,
    onState: (on) => { $('[data-a="cap"]').textContent = on ? '⏸ Stop capture' : '⏺ Capture while scrolling'; },
    save: (text, title) => downloadBlob(new Blob([text], { type: 'text/markdown;charset=utf-8' }), safeName(title) + '.md'),
  });
  $('[data-a="cap"]').onclick = () => (sc.active ? sc.stop() : sc.start());
  $('[data-a="auto"]').onclick = () => sc.auto().catch((e) => setStatus('Error: ' + e.message));
  $('[data-a="save"]').onclick = () => sc.save();
  $('[data-a="clear"]').onclick = () => sc.clear();

  // ---------- bulk export ----------
  const ov = $('.ov'), list = $('.list');
  let all = [], selected = new Set(), cancelled = false, exportedLog = {};
  const fmtDate = (t) => (t ? new Date(t).toLocaleDateString() : '');

  function renderList() {
    const q = $('[data-q]').value.trim().toLowerCase();
    const shown = q ? all.filter((c) => c.title.toLowerCase().includes(q)) : all;
    const frag = document.createDocumentFragment();
    for (const c of shown) {
      const row = document.createElement('label');
      row.className = 'item' + (exportedLog[c.id] && exportedLog[c.id] >= c.update_time ? ' done' : '');
      row.innerHTML = `<input type="checkbox"><span class="t"></span><span class="d"></span>`;
      row.querySelector('.t').textContent = c.title;
      row.querySelector('.d').textContent = fmtDate(c.update_time);
      const cb = row.querySelector('input');
      cb.checked = selected.has(c.id);
      cb.onchange = () => { cb.checked ? selected.add(c.id) : selected.delete(c.id); updateBulkInfo(); };
      frag.appendChild(row);
    }
    list.replaceChildren(frag);
    if (!shown.length) list.innerHTML = '<div class="muted" style="padding:10px">No chats found</div>';
    updateBulkInfo();
  }
  async function updateBulkInfo() {
    $('[data-bstatus]').textContent = `${selected.size} of ${all.length} selected`;
    const dir = settings().useFolder && (await getFolder());
    $('[data-dest]').textContent = dir
      ? `Saves into your folder “${dir.name}” (sub-folder per export).`
      : 'Downloads one .zip file. (Tip: set a folder in Options to save files directly.)';
  }
  async function openBulk() {
    ov.style.display = 'flex';
    syncInputs();
    exportedLog = (await chrome.storage.local.get('exportLog')).exportLog || {};
    if (all.length) { renderList(); return; }
    list.innerHTML = '<div class="muted" style="padding:10px">Loading chats…</div>';
    try {
      all = await listConversations((n, t) => {
        list.innerHTML = `<div class="muted" style="padding:10px">Loading chats… ${n}${t ? ' / ' + t : ''}</div>`;
      });
      renderList();
    } catch (e) {
      list.innerHTML = `<div class="muted" style="padding:10px">Could not load chats: ${e.message}</div>`;
    }
  }
  $('[data-a="bulk"]').onclick = openBulk;
  $('[data-a="bclose"]').onclick = () => { ov.style.display = 'none'; };
  $('[data-q]').oninput = renderList;
  $('[data-a="ball"]').onclick = () => {
    const q = $('[data-q]').value.trim().toLowerCase();
    (q ? all.filter((c) => c.title.toLowerCase().includes(q)) : all).forEach((c) => selected.add(c.id));
    renderList();
  };
  $('[data-a="bnone"]').onclick = () => { selected.clear(); renderList(); };
  $('[data-a="bcancel"]').onclick = () => { cancelled = true; $('[data-bstatus]').textContent = 'Cancelling…'; };
  $('[data-a="bstart"]').onclick = async () => {
    if (busy) return;
    const formats = settings().bulkFormats;
    if (!formats.length) { $('[data-bstatus]').textContent = 'Pick at least one format'; return; }
    let items = all.filter((c) => selected.has(c.id));
    if (!items.length) { $('[data-bstatus]').textContent = 'Select some chats first'; return; }
    busy = true; cancelled = false;
    const bbar = $('[data-bbar]'), bi = $('[data-bbar]>i');
    const startBtn = $('[data-a="bstart"]'), cancelBtn = $('[data-a="bcancel"]');
    startBtn.disabled = true; cancelBtn.style.display = '';
    try {
      await ensureFolderPermission(true);
      if (settings().bulkSkipUnchanged) {
        const before = items.length;
        items = await filterUnchanged(items);
        if (!items.length) { $('[data-bstatus]').textContent = `All ${before} selected chats are already exported and unchanged`; return; }
      }
      bbar.style.display = 'block';
      const t0 = performance.now();
      const r = await exportMany(items, formats, {
        withImages: settings().bulkImages,
        isCancelled: () => cancelled,
        onProgress: (d, t) => { bi.style.width = Math.round((d / t) * 100) + '%'; $('[data-bstatus]').textContent = `Exporting ${d}/${t}…`; },
      });
      const secs = ((performance.now() - t0) / 1000).toFixed(1);
      exportedLog = (await chrome.storage.local.get('exportLog')).exportLog || {};
      renderList();
      $('[data-bstatus]').textContent = `${r.cancelled ? '⏹ Stopped' : '✅ Done'}: ${r.ok} exported${r.failed ? `, ${r.failed} failed` : ''} in ${secs}s → ${r.where === 'folder' ? 'your folder' : 'zip download'}`;
    } catch (e) {
      $('[data-bstatus]').textContent = 'Bulk export failed: ' + e.message;
    } finally {
      busy = false; startBtn.disabled = false; cancelBtn.style.display = 'none';
    }
  };

  // ---------- messages from toolbar / keyboard shortcuts ----------
  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg) return;
    if (msg.type === 'toggle-panel') showPanel(panel.style.display === 'none');
    if (msg.type === 'command') {
      const c = msg.command;
      if (c === 'copy-md') copyCurrent();
      else if (c === 'toggle-panel') showPanel(panel.style.display === 'none');
      else if (c.startsWith('export-')) exportCurrent(c.slice(7));
    }
  });

  // reset scroll capture when switching chats
  let lastPath = location.pathname;
  setInterval(() => {
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      sc.reset();
      setStatus('Ready');
    }
  }, 1000);
})();
