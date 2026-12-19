// Builds the extension into ./extension (ready for chrome://extensions → Load unpacked)
import { build } from 'esbuild';
import { rmSync, mkdirSync, cpSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'extension';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'vendor/katex'), { recursive: true });

const common = { bundle: true, minify: true, target: 'chrome110', loader: { '.css': 'text' }, logLevel: 'warning' };
await Promise.all([
  build({ ...common, entryPoints: ['src/content/index.js'], format: 'iife', outfile: `${OUT}/content.js` }),
  build({ ...common, entryPoints: ['src/export-page.js'], format: 'iife', outfile: `${OUT}/export.js` }),
  build({ ...common, entryPoints: ['src/lazy/docx-builder.js'], format: 'esm', outfile: `${OUT}/docx-builder.js` }),
  build({ ...common, entryPoints: ['src/lazy/html-export.js'], format: 'esm', outfile: `${OUT}/html-export.js` }),
  build({ ...common, entryPoints: ['src/lazy/zip.js'], format: 'esm', outfile: `${OUT}/zip.js` }),
]);

for (const f of ['manifest.json', 'background.js', 'export.html', 'export.css']) cpSync(`static/${f}`, `${OUT}/${f}`);
cpSync('static/icons', `${OUT}/icons`, { recursive: true });
cpSync('node_modules/katex/dist/katex.min.css', `${OUT}/vendor/katex/katex.min.css`);
cpSync('node_modules/katex/dist/fonts', `${OUT}/vendor/katex/fonts`, { recursive: true });
for (const f of readdirSync(`${OUT}/vendor/katex/fonts`)) if (!f.endsWith('.woff2')) unlinkSync(`${OUT}/vendor/katex/fonts/${f}`);
cpSync('node_modules/highlight.js/styles/github.min.css', `${OUT}/vendor/hljs-github.css`);

const size = (d) => readdirSync(d).reduce((a, f) => { const p = join(d, f); const s = statSync(p); return a + (s.isDirectory() ? size(p) : s.size); }, 0);
console.log(`✔ Built ./${OUT} (${(size(OUT) / 1024).toFixed(0)} KB)`);
