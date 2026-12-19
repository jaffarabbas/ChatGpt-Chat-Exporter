// Builds a .docx from a conversation. Loaded on demand (keeps ChatGPT page fast).
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell,
  WidthType, ImageRun, ExternalHyperlink, ShadingType, BorderStyle, LevelFormat, AlignmentType,
} from 'docx';
import { Lexer } from 'marked';

const MATH_FONT = 'Cambria Math';
let MATH = [];

const SYM = { alpha:'α',beta:'β',gamma:'γ',delta:'δ',epsilon:'ε',varepsilon:'ε',zeta:'ζ',eta:'η',theta:'θ',lambda:'λ',mu:'μ',nu:'ν',xi:'ξ',pi:'π',rho:'ρ',sigma:'σ',tau:'τ',phi:'φ',varphi:'φ',chi:'χ',psi:'ψ',omega:'ω',
  Gamma:'Γ',Delta:'Δ',Theta:'Θ',Lambda:'Λ',Pi:'Π',Sigma:'Σ',Phi:'Φ',Psi:'Ψ',Omega:'Ω',
  pm:'±',mp:'∓',times:'×',cdot:'·',div:'÷',le:'≤',leq:'≤',ge:'≥',geq:'≥',neq:'≠',ne:'≠',approx:'≈',equiv:'≡',sim:'∼',propto:'∝',
  infty:'∞',sum:'∑',prod:'∏',int:'∫',oint:'∮',partial:'∂',nabla:'∇',sqrt:'√',to:'→',rightarrow:'→',leftarrow:'←',Rightarrow:'⇒',Leftrightarrow:'⇔',
  in:'∈',notin:'∉',subset:'⊂',subseteq:'⊆',cup:'∪',cap:'∩',forall:'∀',exists:'∃',emptyset:'∅',ldots:'…',cdots:'⋯',dots:'…',circ:'∘',degree:'°',
  left:'',right:'',quad:'  ',qquad:'    ',displaystyle:'',text:'',mathrm:'',mathbf:'',mathit:'',operatorname:'',log:'log',ln:'ln',sin:'sin',cos:'cos',tan:'tan',lim:'lim',max:'max',min:'min',exp:'exp' };
const SUP = { '0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','=':'⁼','(':'⁽',')':'⁾','n':'ⁿ','i':'ⁱ','x':'ˣ','y':'ʸ','a':'ᵃ','b':'ᵇ','c':'ᶜ','k':'ᵏ','m':'ᵐ','T':'ᵀ' };
const SUB = { '0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋','=':'₌','(':'₍',')':'₎','i':'ᵢ','j':'ⱼ','n':'ₙ','k':'ₖ','x':'ₓ','a':'ₐ','e':'ₑ','o':'ₒ','m':'ₘ','t':'ₜ' };

// Readable plain-text version of LaTeX (Word has no LaTeX renderer)
function latexToText(tex) {
  let s = tex.trim();
  for (let k = 0; k < 4; k++) {
    s = s.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, a, b) => `${a.length > 1 ? '(' + a + ')' : a}⁄${b.length > 1 ? '(' + b + ')' : b}`);
    s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, (_, a) => `√${a.length > 1 ? '(' + a + ')' : a}`);
    s = s.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\s*\{([^{}]*)\}/g, '$1');
  }
  const conv = (str, table) => [...str].every((c) => table[c]) ? [...str].map((c) => table[c]).join('') : null;
  s = s.replace(/\^\{([^{}]*)\}|\^(\\?\w)/g, (m, a, b) => { const t = a ?? b; return conv(t, SUP) ?? `^(${t})`; });
  s = s.replace(/_\{([^{}]*)\}|_(\\?\w)/g, (m, a, b) => { const t = a ?? b; return conv(t, SUB) ?? `_(${t})`; });
  s = s.replace(/\\([A-Za-z]+)/g, (m, w) => (w in SYM ? SYM[w] : w));
  s = s.replace(/\\[,;: !]/g, ' ').replace(/\\\\/g, ' ').replace(/[{}]/g, '').replace(/\s+/g, ' ');
  return s.trim();
}

function protectMath(src) {
  const segs = src.split(/(```[\s\S]*?(?:```|$)|`[^`\n]+`)/);
  for (let i = 0; i < segs.length; i += 2) {
    segs[i] = segs[i]
      .replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => ph(t, true))
      .replace(/\\\[([\s\S]+?)\\\]/g, (_, t) => ph(t, true))
      .replace(/\\\(([\s\S]+?)\\\)/g, (_, t) => ph(t, false));
  }
  function ph(tex, display) { MATH.push({ text: latexToText(tex), display }); return `KXMATH${MATH.length - 1}XK`; }
  return segs.join('');
}

// Split plain text on math placeholders into normal + math runs
function textRuns(text, st) {
  const out = [];
  const parts = decode(text).split(/KXMATH(\d+)XK/);
  parts.forEach((p, i) => {
    if (i % 2 === 0) { if (p) out.push(new TextRun({ text: p, ...st })); }
    else {
      const m = MATH[+p];
      out.push(new TextRun({ text: m ? m.text : '', font: MATH_FONT, italics: true, ...st }));
    }
  });
  return out;
}

const MAX_IMG_W = 600; // px, fits a Letter/A4 page with 1" margins
const CODE_FONT = 'Consolas';

function decode(s) {
  return (s || '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
}

// ---------- inline ----------
function inline(tokens, st = {}) {
  const out = [];
  for (const t of tokens || []) {
    switch (t.type) {
      case 'strong': out.push(...inline(t.tokens, { ...st, bold: true })); break;
      case 'em': out.push(...inline(t.tokens, { ...st, italics: true })); break;
      case 'del': out.push(...inline(t.tokens, { ...st, strike: true })); break;
      case 'codespan':
        out.push(new TextRun({ text: decode(t.text), font: CODE_FONT, size: 19, shading: { type: ShadingType.CLEAR, fill: 'EFEFEF', color: 'auto' }, ...st }));
        break;
      case 'br': out.push(new TextRun({ text: '', break: 1 })); break;
      case 'link': {
        let kids = inline(t.tokens, { ...st, style: 'Hyperlink' });
        if (!kids.length) kids = [new TextRun({ text: t.href, style: 'Hyperlink' })];
        if (/^https?:\/\//i.test(t.href)) out.push(new ExternalHyperlink({ link: t.href, children: kids }));
        else out.push(...kids);
        break;
      }
      case 'image': out.push(new TextRun({ text: `[image: ${t.text || t.href}]`, italics: true, ...st })); break;
      case 'text':
        if (t.tokens && t.tokens.length) out.push(...inline(t.tokens, st));
        else out.push(...textRuns(t.text, st));
        break;
      case 'checkbox': break;
      case 'escape': case 'html': default:
        if (t.text) out.push(...textRuns(t.text, st));
    }
  }
  return out;
}

// ---------- blocks ----------
function codeBlock(text, lang) {
  const lines = text.replace(/\n$/, '').split('\n');
  const border = { style: BorderStyle.SINGLE, size: 4, color: 'D0D0D0', space: 4 };
  const paras = [];
  if (lang) paras.push(new Paragraph({ children: [new TextRun({ text: lang, size: 16, color: '777777', font: CODE_FONT })], spacing: { before: 120, after: 0 } }));
  lines.forEach((ln, i) => paras.push(new Paragraph({
    children: [new TextRun({ text: ln.replace(/\t/g, '    ') || ' ', font: CODE_FONT, size: 18 })],
    shading: { type: ShadingType.CLEAR, fill: 'F5F5F5', color: 'auto' },
    border: { left: border, right: border, ...(i === 0 ? { top: border } : {}), ...(i === lines.length - 1 ? { bottom: border } : {}) },
    spacing: { before: 0, after: i === lines.length - 1 ? 160 : 0, line: 260 },
  })));
  return paras;
}

function table(t) {
  const cellBorder = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF' };
  const borders = { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder };
  const mkRow = (cells, header) => new TableRow({
    tableHeader: header,
    children: cells.map((c) => new TableCell({
      borders,
      shading: header ? { type: ShadingType.CLEAR, fill: 'EDEDED', color: 'auto' } : undefined,
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [new Paragraph({ children: inline(c.tokens, header ? { bold: true } : {}) })],
    })),
  });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [mkRow(t.header, true), ...t.rows.map((r) => mkRow(r, false))],
  });
}

function blocks(tokens, ctx) {
  const out = [];
  for (const t of tokens || []) {
    switch (t.type) {
      case 'heading':
        out.push(new Paragraph({ heading: HeadingLevel[`HEADING_${Math.min(6, t.depth + 1)}`], children: inline(t.tokens) }));
        break;
      case 'paragraph': {
        const only = t.text.trim().match(/^KXMATH(\d+)XK$/);
        if (only && MATH[+only[1]] && MATH[+only[1]].display) {
          out.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 120 },
            children: [new TextRun({ text: MATH[+only[1]].text, font: MATH_FONT, italics: true, size: 24 })] }));
          break;
        }
        out.push(new Paragraph({ children: inline(t.tokens), spacing: { after: 120 }, indent: ctx.indent ? { left: ctx.indent } : undefined }));
        break;
      }
      case 'text':
        out.push(new Paragraph({ children: inline(t.tokens || [{ type: 'text', text: t.text }]), spacing: { after: 120 } }));
        break;
      case 'code': out.push(...codeBlock(t.text, t.lang)); break;
      case 'table': out.push(table(t), new Paragraph({ children: [] })); break;
      case 'hr':
        out.push(new Paragraph({ children: [], border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CCCCCC', space: 1 } } }));
        break;
      case 'blockquote':
        for (const p of blocks(t.tokens, { ...ctx, indent: (ctx.indent || 0) + 400 })) out.push(p);
        break;
      case 'list': out.push(...list(t, ctx, 0)); break;
      case 'space': break;
      default:
        if (t.text) out.push(new Paragraph({ children: [new TextRun(decode(t.text))] }));
    }
  }
  return out;
}

function list(t, ctx, level) {
  const out = [];
  const instance = t.ordered ? ++ctx.olCount : 0;
  for (const item of t.items) {
    let first = true;
    for (const sub of item.tokens) {
      if (sub.type === 'list') { out.push(...list(sub, ctx, level + 1)); continue; }
      if (sub.type === 'space' || sub.type === 'checkbox') continue;
      if (sub.type === 'code') { out.push(...codeBlock(sub.text, sub.lang)); continue; }
      if (sub.type === 'table') { out.push(table(sub)); continue; }
      const children = inline(sub.tokens || [{ type: 'text', text: sub.text || '' }]);
      if (item.task && first) children.unshift(new TextRun(item.checked ? '☑ ' : '☐ '));
      const opts = { children, spacing: { after: 60 } };
      if (first) {
        if (t.ordered) opts.numbering = { reference: 'ol', level: Math.min(level, 8), instance };
        else opts.bullet = { level: Math.min(level, 8) };
      } else {
        opts.indent = { left: 720 * (level + 1) };
      }
      out.push(new Paragraph(opts));
      first = false;
    }
  }
  return out;
}

function imagePara(img) {
  if (!img) return new Paragraph({ children: [new TextRun({ text: '[image could not be downloaded]', italics: true, color: '999999' })] });
  let w = img.width || MAX_IMG_W, h = img.height || MAX_IMG_W;
  if (w > MAX_IMG_W) { h = Math.round(h * MAX_IMG_W / w); w = MAX_IMG_W; }
  const type = img.mime === 'image/jpeg' ? 'jpg' : img.mime === 'image/gif' ? 'gif' : 'png';
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 120 },
    children: [new ImageRun({ type, data: img.bytes, transformation: { width: w, height: h } })],
  });
}

function plainUserText(text) {
  return text.split('\n').map((ln) => new Paragraph({ children: [new TextRun(ln)], spacing: { after: 40 } }));
}

function extraBox(title, inner, color) {
  return [
    new Paragraph({ children: [new TextRun({ text: title, bold: true, color: '57606A', size: 19 })],
      border: { left: { style: BorderStyle.SINGLE, size: 18, color, space: 8 } }, spacing: { before: 120, after: 60 }, indent: { left: 200 } }),
    ...inner,
    new Paragraph({ children: [], spacing: { after: 60 } }),
  ];
}

export async function buildDocx(conv, images = {}, opts = {}) {
  const ctx = { olCount: 0 };
  MATH = [];
  const children = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(conv.title)] }),
    new Paragraph({ children: [new TextRun({ text: `Exported ${new Date().toLocaleString()} · ${conv.messages.length} messages`, color: '777777', size: 18 })] }),
    ...(conv.url ? [new Paragraph({ children: [new ExternalHyperlink({ link: conv.url, children: [new TextRun({ text: conv.url, style: 'Hyperlink', size: 18 })] })], spacing: { after: 300 } })] : []),
  ];

  for (const m of conv.messages) {
    const isUser = m.role === 'user';
    children.push(new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 360, after: 120 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: isUser ? '4F81BD' : '10A37F', space: 2 } },
      children: [
        new TextRun({ text: isUser ? 'You' : 'ChatGPT', color: isUser ? '2F5496' : '0E7C61' }),
        new TextRun({ text: `  #${m.n}`, size: 18, color: '999999', bold: false }),
        ...(opts.timestamps !== false && m.time ? [new TextRun({ text: '   ' + new Date(m.time).toLocaleString(), size: 18, color: '999999', bold: false })] : []),
      ],
    }));
    for (const b of m.blocks) {
      if (b.type === 'image') children.push(imagePara(images[b.key]));
      else if (b.type === 'reasoning') children.push(...extraBox('💭 Reasoning', blocks(new Lexer({ gfm: true }).lex(protectMath(b.text)), ctx), 'B48EAD'));
      else if (b.type === 'tool') children.push(...extraBox('🔧 ' + b.title, codeBlock(b.text, ''), '999999'));
      else if (b.type === 'versions') {
        const inner = [];
        b.items.forEach((t, i) => {
          inner.push(new Paragraph({ children: [new TextRun({ text: `Version ${i + 1}`, bold: true, size: 19 })], spacing: { before: 80 } }));
          inner.push(...(isUser ? plainUserText(t) : blocks(new Lexer({ gfm: true }).lex(protectMath(t)), ctx)));
        });
        children.push(...extraBox(`✏️ ${b.items.length} other version(s) of this message`, inner, 'D4A72C'));
      }
      else if (isUser) children.push(...plainUserText(b.text));
      else children.push(...blocks(new Lexer({ gfm: true }).lex(protectMath(b.text)), ctx));
    }
  }

  const olLevels = Array.from({ length: 9 }, (_, i) => ({
    level: i, format: [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN][i % 3],
    text: `%${i + 1}.`, alignment: AlignmentType.START,
    style: { paragraph: { indent: { left: 720 * (i + 1), hanging: 360 } } },
  }));

  const doc = new Document({
    creator: 'ChatGPT Markdown Exporter',
    title: conv.title,
    styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
    numbering: { config: [{ reference: 'ol', levels: olLevels }] },
    sections: [{ properties: { page: { margin: { top: 1080, bottom: 1080, left: 1080, right: 1080 } } }, children }],
  });
  return Packer.toBlob(doc);
}
