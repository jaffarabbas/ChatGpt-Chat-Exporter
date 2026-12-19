// Shared renderer: conversation → HTML (used by the PDF page and the HTML export).
import { marked } from 'marked';
import katex from 'katex';
import hljs from 'highlight.js/lib/common';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

marked.use({
  gfm: true,
  renderer: {
    code({ text, lang }) {
      const l = (lang || '').trim().split(/\s+/)[0];
      let html;
      if (l && hljs.getLanguage(l)) {
        try { html = hljs.highlight(text, { language: l, ignoreIllegals: true }).value; } catch (_) { html = esc(text); }
      } else html = esc(text);
      return `<div class="code">${l ? `<div class="lang">${esc(l)}</div>` : ''}<pre><code class="hljs">${html}</code></pre></div>`;
    },
    html({ text }) { return esc(text); }, // never inject raw HTML from the chat
  },
});

export function renderMarkdown(src) {
  const math = [];
  const segs = src.split(/(```[\s\S]*?(?:```|$)|`[^`\n]+`)/);
  for (let i = 0; i < segs.length; i += 2) {
    segs[i] = segs[i]
      .replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => ph(t, true))
      .replace(/\\\[([\s\S]+?)\\\]/g, (_, t) => ph(t, true))
      .replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => ph(t, false));
  }
  function ph(tex, display) { math.push({ tex, display }); return `KXMATH${math.length - 1}XK`; }
  let html = marked.parse(segs.join(''));
  html = html.replace(/KXMATH(\d+)XK/g, (_, i) => {
    const m = math[+i];
    try { return katex.renderToString(m.tex.trim(), { displayMode: m.display, throwOnError: false }); }
    catch (_) { return `<code>${esc(m.tex)}</code>`; }
  });
  return html;
}

/** job: { title, url, exported, timestamps, messages, images: {key: dataUrl|null} } → inner HTML */
export function renderConversation(job) {
  const out = [];
  out.push(`<header class="doc-head"><h1>${esc(job.title)}</h1>
    <div class="meta">Exported ${esc(new Date(job.exported || Date.now()).toLocaleString())} · ${job.messages.length} messages<br>
    ${job.url ? `<a href="${esc(job.url)}">${esc(job.url)}</a>` : ''}</div></header>`);
  for (const m of job.messages) {
    const user = m.role === 'user';
    const time = job.timestamps !== false && m.time ? `<span class="time">${esc(new Date(m.time).toLocaleString())}</span>` : '';
    out.push(`<section class="msg ${user ? 'user' : 'assistant'}" id="m${m.n}">
      <div class="who">${user ? 'You' : 'ChatGPT'}<span class="num">#${m.n}</span>${time}</div>
      <div class="body">`);
    for (const b of m.blocks) {
      if (b.type === 'image') {
        const src = job.images && job.images[b.key];
        out.push(src ? `<figure><img src="${src}" alt=""></figure>` : `<p class="missing">[image could not be downloaded]</p>`);
      } else if (b.type === 'reasoning') {
        out.push(`<details class="extra reasoning" open><summary>💭 Reasoning</summary>${renderMarkdown(b.text)}</details>`);
      } else if (b.type === 'tool') {
        out.push(`<details class="extra tool" open><summary>🔧 ${esc(b.title)}</summary><pre>${esc(b.text)}</pre></details>`);
      } else if (b.type === 'versions') {
        out.push(`<details class="extra versions" open><summary>✏️ ${b.items.length} other version(s) of this message</summary>${
          b.items.map((t, i) => `<div class="ver"><b>Version ${i + 1}</b>${user ? `<div class="plain">${esc(t)}</div>` : renderMarkdown(t)}</div>`).join('')}</details>`);
      } else if (user) {
        out.push(`<div class="plain">${esc(b.text)}</div>`);
      } else {
        out.push(renderMarkdown(b.text));
      }
    }
    out.push(`</div></section>`);
  }
  return out.join('');
}
