// Turns raw conversation JSON into a clean, render-ready structure.
//
// conv = { id, title, url, update_time, messages: [{ n, role, time, blocks }] }
// block types:
//   {type:'text', text}            markdown (assistant) / plain (user)
//   {type:'image', key}            image asset pointer (resolved later)
//   {type:'reasoning', text}       model's reasoning summary (optional)
//   {type:'tool', title, text}     tool call / result (optional)
//   {type:'versions', items:[text]} other versions of this message (edits / regenerations, optional)

export function cleanText(s) {
  return (s || '')
    .replace(/\ue200[^\ue201]*\ue201/g, '')
    .replace(/【[^】]*】/g, '')
    .replace(/[\ue200-\ue2ff]/g, '')
    .trim();
}

const ALWAYS_SKIP = new Set(['user_editable_context', 'model_editable_context', 'system_error']);

function partsOf(c) {
  if (Array.isArray(c.parts)) return c.parts;
  if (typeof c.text === 'string') return [c.text];
  if (typeof c.result === 'string') return [c.result];
  return [];
}

function plainText(m) {
  if (!m || !m.content) return '';
  return partsOf(m.content).filter((p) => typeof p === 'string').map(cleanText).join('\n\n').trim();
}

export function parseConversation(raw, opts = {}) {
  const o = { reasoning: false, tools: false, versions: false, ...opts };
  const map = raw.mapping || {};
  const chain = [];
  let node = raw.current_node;
  while (node && map[node]) { chain.push(map[node]); node = map[node].parent; }
  chain.reverse();

  const messages = [];
  const push = (role, time, blocks) => {
    if (!blocks.length) return;
    const last = messages[messages.length - 1];
    if (last && last.role === role && role === 'assistant') last.blocks.push(...blocks);
    else messages.push({ role, time, blocks });
  };

  for (const n of chain) {
    const m = n.message;
    if (!m || !m.content) continue;
    const role0 = m.author && m.author.role;
    const c = m.content;
    const ct = c.content_type;
    const time = m.create_time ? m.create_time * 1000 : null;
    if (role0 === 'system') continue;
    if (ALWAYS_SKIP.has(ct)) continue;
    const hidden = m.metadata && m.metadata.is_visually_hidden_from_conversation;

    // Reasoning ("thinking")
    if (ct === 'thoughts' || ct === 'reasoning_recap') {
      if (!o.reasoning) continue;
      let text = '';
      if (ct === 'thoughts' && Array.isArray(c.thoughts)) {
        text = c.thoughts.map((t) => [t.summary ? `**${t.summary}**` : '', t.content || ''].filter(Boolean).join('\n')).join('\n\n');
      } else if (typeof c.content === 'string') text = c.content;
      text = cleanText(text);
      if (text) push('assistant', time, [{ type: 'reasoning', text }]);
      continue;
    }

    // Tool calls (assistant → tool) and tool output
    const isToolCall = m.recipient && m.recipient !== 'all';
    if (isToolCall || role0 === 'tool' || ct === 'execution_output' || ct === 'tether_browsing_display' || ct === 'tether_quote') {
      const blocks = [];
      // generated images always kept
      for (const p of partsOf(c)) {
        if (p && typeof p === 'object' && p.content_type === 'image_asset_pointer' && p.asset_pointer) {
          blocks.push({ type: 'image', key: p.asset_pointer });
        }
      }
      if (o.tools && !hidden) {
        const text = partsOf(c).filter((p) => typeof p === 'string').join('\n').trim();
        if (text) {
          const title = isToolCall
            ? `Tool call → ${m.recipient}`
            : `Tool result${m.author && m.author.name ? ` (${m.author.name})` : ''}`;
          blocks.unshift({ type: 'tool', title, text: text.length > 20000 ? text.slice(0, 20000) + '\n… (truncated)' : text });
        }
      }
      push('assistant', time, blocks);
      continue;
    }
    if (hidden) continue;

    const blocks = [];
    for (const p of partsOf(c)) {
      if (typeof p === 'string') {
        const t = ct === 'code' ? '```\n' + p + '\n```' : cleanText(p);
        if (t) blocks.push({ type: 'text', text: t });
      } else if (p && p.content_type === 'image_asset_pointer' && p.asset_pointer) {
        blocks.push({ type: 'image', key: p.asset_pointer });
      } else if (p && typeof p.text === 'string') {
        const t = cleanText(p.text);
        if (t) blocks.push({ type: 'text', text: t });
      }
    }

    // Other versions (siblings = edited prompts / regenerated answers)
    if (o.versions && n.parent && map[n.parent] && (map[n.parent].children || []).length > 1) {
      const items = map[n.parent].children
        .filter((cid) => cid !== n.id)
        .map((cid) => plainText(map[cid] && map[cid].message))
        .filter(Boolean);
      if (items.length) blocks.push({ type: 'versions', items });
    }

    push(role0 === 'user' ? 'user' : 'assistant', time, blocks);
  }

  messages.forEach((m, i) => { m.n = i + 1; });
  return {
    id: raw.conversation_id || raw.id,
    title: raw.title || 'ChatGPT chat',
    update_time: raw.update_time ? raw.update_time * 1000 : null,
    messages,
  };
}

/** Message range: {mode:'all'|'range'|'last', from, to, last} */
export function applyRange(conv, r) {
  if (!r || r.mode === 'all') return conv;
  let msgs = conv.messages;
  if (r.mode === 'range') {
    const from = Math.max(1, +r.from || 1), to = +r.to || Infinity;
    msgs = msgs.filter((m) => m.n >= from && m.n <= to);
  } else if (r.mode === 'last') {
    msgs = msgs.slice(-Math.max(1, +r.last || 1));
  }
  return { ...conv, messages: msgs };
}

export function imageKeys(conv) {
  return [...new Set(conv.messages.flatMap((m) => m.blocks.filter((b) => b.type === 'image').map((b) => b.key)))];
}
