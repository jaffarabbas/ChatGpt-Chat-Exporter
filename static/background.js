// Toolbar icon: show/hide the export panel on ChatGPT tabs.
const isChat = (u) => /^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(u || '');

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !isChat(tab.url)) { chrome.tabs.create({ url: 'https://chatgpt.com/' }); return; }
  try { await chrome.tabs.sendMessage(tab.id, { type: 'toggle-panel' }); }
  catch (e) { chrome.tabs.reload(tab.id); } // content script not injected yet
});

// Keyboard shortcuts → active ChatGPT tab
chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !isChat(tab.url)) return;
  chrome.tabs.sendMessage(tab.id, { type: 'command', command }).catch(() => {});
});

function toB64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(s);
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'fetch-binary') {
    // Cross-origin image download (CDN links) — no CORS limits here.
    fetch(msg.url)
      .then(async (r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const mime = (r.headers.get('content-type') || '').split(';')[0];
        sendResponse({ ok: true, mime, b64: toB64(await r.arrayBuffer()) });
      })
      .catch((e) => sendResponse({ ok: false, error: String(e) }));
    return true;
  }
  if (msg.type === 'open-export') {
    chrome.tabs.create({
      url: chrome.runtime.getURL('export.html?job=' + encodeURIComponent(msg.key)),
      index: sender.tab ? sender.tab.index + 1 : undefined,
    });
    sendResponse({ ok: true });
  }
});

chrome.runtime.onStartup.addListener(async () => {
  const all = await chrome.storage.local.get(null);
  const old = Object.keys(all).filter((k) => k.startsWith('pdfjob_'));
  if (old.length) chrome.storage.local.remove(old);
});
