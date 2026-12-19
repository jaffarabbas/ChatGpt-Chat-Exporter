import { extFor } from './images.js';
import { safeName } from './files.js';

export function roleLabel(role) {
  return role === 'user' ? '🧑 You' : '🤖 ChatGPT';
}

function quote(text) {
  return text.split('\n').map((l) => '> ' + l).join('\n');
}

/**
 * Builds markdown. imgMode: 'placeholder' | 'embed' (base64 inside .md) | 'files' (returns image files)
 * Returns { md, files: { 'images/xx.png': Uint8Array } }
 */
export function toMarkdown(conv, images = {}, { imgMode = 'placeholder', timestamps = true, imgDir = 'images' } = {}) {
  const files = {};
  const imgNames = {};
  let imgCount = 0;
  const imgRef = (key) => {
    const img = images[key];
    if (!img || imgMode === 'placeholder') return '*[image]*';
    if (imgMode === 'embed') return `![image](${img.dataUrl})`;
    if (!imgNames[key]) {
      imgNames[key] = `${imgDir}/${safeName(conv.title).slice(0, 40)}-${++imgCount}.${extFor(img.mime)}`;
      files[imgNames[key]] = img.bytes;
    }
    return `![image](${encodeURI(imgNames[key])})`;
  };

  const head = `# ${conv.title}\n\n` +
    `- Source: ${conv.url || ''}\n` +
    `- Exported: ${new Date().toLocaleString()}\n` +
    `- Messages: ${conv.messages.length}\n\n---\n\n`;

  const body = conv.messages.map((m) => {
    const time = timestamps && m.time ? ` · ${new Date(m.time).toLocaleString()}` : '';
    const parts = m.blocks.map((b) => {
      switch (b.type) {
        case 'image': return imgRef(b.key);
        case 'reasoning': return `> 💭 **Reasoning**\n>\n${quote(b.text)}`;
        case 'tool': return `<details><summary>🔧 ${b.title}</summary>\n\n\`\`\`\n${b.text.replace(/```/g, '``\u200b`')}\n\`\`\`\n\n</details>`;
        case 'versions': return `<details><summary>✏️ ${b.items.length} other version(s) of this message</summary>\n\n${b.items.map((t, i) => `**Version ${i + 1}:**\n\n${t}`).join('\n\n---\n\n')}\n\n</details>`;
        default: return b.text;
      }
    });
    return `## ${roleLabel(m.role)} · #${m.n}${time}\n\n${parts.join('\n\n')}\n`;
  }).join('\n---\n\n');

  return { md: head + body, files };
}
