// Fallback: capture messages from the page while scrolling (no API needed).
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createScrollCapture({ setStatus, onState, save }) {
  // ---------- HTML → Markdown (for scroll mode) ----------
  function md(node, ctx = { list: [] }) {
    if (node.nodeType === 3) return node.nodeValue.replace(/\s+/g, ' ');
    if (node.nodeType !== 1) return '';
    const el = node;
    const tag = el.tagName.toLowerCase();
    if (['button', 'svg', 'style', 'script'].includes(tag)) return '';
    const kids = () => Array.from(el.childNodes).map((c) => md(c, ctx)).join('');

    switch (tag) {
      case 'pre': {
        const code = $('code', el) || el;
        const lang = ((code.className || '').match(/language-([\w+#-]+)/) || [])[1] || '';
        return `\n\n\`\`\`${lang}\n${code.innerText.replace(/\n$/, '')}\n\`\`\`\n\n`;
      }
      case 'code': return '`' + el.innerText + '`';
      case 'p': return '\n\n' + kids().trim() + '\n\n';
      case 'br': return '  \n';
      case 'hr': return '\n\n---\n\n';
      case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6':
        return '\n\n' + '#'.repeat(+tag[1]) + ' ' + kids().trim() + '\n\n';
      case 'strong': case 'b': return '**' + kids() + '**';
      case 'em': case 'i': return '*' + kids() + '*';
      case 'del': case 's': return '~~' + kids() + '~~';
      case 'a': return `[${kids()}](${el.getAttribute('href') || ''})`;
      case 'img': return `![${el.alt || 'image'}](${el.src})`;
      case 'blockquote': return '\n\n' + kids().trim().split('\n').map((l) => '> ' + l).join('\n') + '\n\n';
      case 'ul': case 'ol': {
        ctx.list.push({ type: tag, i: 0 });
        const s = kids();
        ctx.list.pop();
        return '\n' + s + (ctx.list.length ? '' : '\n');
      }
      case 'li': {
        const L = ctx.list[ctx.list.length - 1] || { type: 'ul', i: 0 };
        L.i++;
        const indent = '  '.repeat(Math.max(0, ctx.list.length - 1));
        const bullet = L.type === 'ol' ? `${L.i}. ` : '- ';
        return indent + bullet + kids().trim().replace(/\n{2,}/g, '\n') + '\n';
      }
      case 'table': {
        const rows = $$('tr', el).map((tr) => $$('th,td', tr).map((td) => td.innerText.trim().replace(/\|/g, '\\|').replace(/\n/g, ' ')));
        if (!rows.length) return '';
        const w = Math.max(...rows.map((r) => r.length));
        const line = (r) => '| ' + Array.from({ length: w }, (_, i) => r[i] || '').join(' | ') + ' |';
        return '\n\n' + [line(rows[0]), '|' + ' --- |'.repeat(w), ...rows.slice(1).map(line)].join('\n') + '\n\n';
      }
      default: return kids();
    }
  }

  function messageToMd(el) {
    const role = el.getAttribute('data-message-author-role');
    let body;
    if (role === 'user') {
      body = el.innerText.trim(); // user text is plain
    } else {
      const content = $('.markdown', el) || el;
      body = md(content).replace(/\n{3,}/g, '\n\n').trim();
    }
    return { role, body };
  }

  // ---------- METHOD 2: capture while scrolling ----------
  const captured = new Map(); // id -> {role, body, order}
  let observer = null;
  let orderCounter = 0;

  function grabVisible() {
    const els = $$('[data-message-author-role]');
    els.forEach((el, idx) => {
      const id = el.getAttribute('data-message-id') || `idx-${idx}-${el.innerText.slice(0, 40)}`;
      const { role, body } = messageToMd(el);
      if (!body) return;
      const prev = captured.get(id);
      // Order by DOM position relative to neighbours already captured
      const order = prev ? prev.order : domOrder(el);
      // Keep the longest version (handles streaming / partial render)
      if (!prev || body.length > prev.body.length) captured.set(id, { role, body, order });
    });
    setStatus(`Captured ${captured.size} messages`);
  }

  function domOrder(el) {
    // Use the turn's index among all turns + a running counter as tiebreaker
    const all = $$('[data-message-author-role]');
    const pos = all.indexOf(el);
    // Find the nearest already-captured neighbour to anchor ordering
    for (let i = pos - 1; i >= 0; i--) {
      const nid = all[i].getAttribute('data-message-id');
      if (nid && captured.has(nid)) return captured.get(nid).order + 0.001 * (pos - i);
    }
    for (let i = pos + 1; i < all.length; i++) {
      const nid = all[i].getAttribute('data-message-id');
      if (nid && captured.has(nid)) return captured.get(nid).order - 0.001 * (i - pos);
    }
    return ++orderCounter;
  }

  function startCapture() {
    if (observer) return;
    grabVisible();
    let t;
    observer = new MutationObserver(() => { clearTimeout(t); t = setTimeout(grabVisible, 300); });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    window.addEventListener('scroll', grabVisible, true);
    onState(true);
  }

  function stopCapture() {
    if (observer) observer.disconnect();
    observer = null;
    window.removeEventListener('scroll', grabVisible, true);
    onState(false);
  }

  function scroller() {
    const first = $('[data-message-author-role]');
    let n = first;
    while (n && n !== document.body) {
      const s = getComputedStyle(n);
      if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight) return n;
      n = n.parentElement;
    }
    return document.scrollingElement;
  }

  async function autoScroll() {
    startCapture();
    const sc = scroller();
    setStatus('Scrolling to top…');
    // Go to top, waiting for older messages to load
    let lastH = -1, stable = 0;
    while (stable < 4) {
      sc.scrollTop = 0;
      await sleep(700);
      grabVisible();
      if (sc.scrollHeight === lastH) stable++; else { stable = 0; lastH = sc.scrollHeight; }
    }
    setStatus('Scrolling down & capturing…');
    while (sc.scrollTop + sc.clientHeight < sc.scrollHeight - 5) {
      sc.scrollTop += Math.max(300, sc.clientHeight * 0.7);
      await sleep(350);
      grabVisible();
    }
    grabVisible();
    setStatus(`✅ Auto-scroll done: ${captured.size} messages. Click Save.`);
  }

  function saveCaptured() {
    grabVisible();
    if (!captured.size) { setStatus('Nothing captured yet.'); return; }
    const msgs = [...captured.values()].sort((a, b) => a.order - b.order);
    const title = (document.title || 'ChatGPT chat').replace(/\s*[-|]\s*ChatGPT\s*$/i, '');
    const head = `# ${title}\n\n- Source: ${location.href}\n- Exported: ${new Date().toLocaleString()}\n- Messages: ${msgs.length}\n- Method: Scroll capture\n\n---\n\n`;
    const body = msgs.map((m) => `## ${m.role === 'user' ? '🧑 You' : '🤖 ChatGPT'}\n\n${m.body}\n`).join('\n---\n\n');
    save(head + body, title);
    setStatus(`✅ Saved ${msgs.length} messages`);
  }

  function clear() { captured.clear(); orderCounter = 0; setStatus('Cleared'); }
  return {
    start: startCapture, stop: stopCapture, auto: autoScroll, save: saveCaptured, clear,
    get active() { return !!observer; },
    reset() { captured.clear(); orderCounter = 0; stopCapture(); },
  };
}
