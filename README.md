# ChatGPT Chat Exporter

**Export any ChatGPT conversation, even huge ones that have hit the message limit, to Markdown, PDF, Word, HTML or JSON. Images, tables, code and math are all kept.**

A free, open-source Chrome extension. One click, no account, no server. Your chats never leave your computer.

![License: MIT](https://img.shields.io/badge/license-MIT-green)
![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-blue)
![No tracking](https://img.shields.io/badge/data%20collected-none-brightgreen)

![The export panel on a ChatGPT page](docs/images/hero.png)

> **Not affiliated with OpenAI.** This is an independent project. "ChatGPT" is a trademark of OpenAI and is used here only to describe what the extension works with.

---

## Why this exists

Very long ChatGPT chats eventually reach the maximum length. After that you can't continue them, the page gets slow, and ChatGPT has no way to export a single conversation. Its built-in data export emails you *every* chat as one big archive.

This extension reads the whole conversation the same way the ChatGPT website does, in **one request**, and saves it in the format you want within a second or so. You don't have to scroll through thousands of messages.

---

## Features

### Export the chat you're viewing

| Button | What you get |
|---|---|
| ⚡ **Markdown** | A clean `.md` file with headings, tables, code blocks and links. Optionally includes images. |
| 📕 **PDF** | A print-ready page with images, tables, syntax-highlighted code, real math formulas (KaTeX) and checkboxes. The text stays selectable and searchable. |
| 📘 **Word** | A `.docx` file with images, tables, numbered and bulleted lists, code blocks, links and readable math. |
| 🌐 **HTML** | One self-contained web page, with images embedded. Opens anywhere. |
| 🧾 **JSON** | The complete raw conversation data, which is the best format for backups. |
| 📋 **Copy MD** | Copies the whole chat to your clipboard as Markdown. |

<table>
<tr>
<td width="50%"><b>PDF output</b><br><img src="docs/images/pdf-code-math.png" alt="PDF export showing a table, highlighted code and math formulas"></td>
<td width="50%"><b>Word output</b><br><img src="docs/images/word-page.png" alt="Word export showing an image and a table"></td>
</tr>
</table>

### 📚 Bulk export

Export many chats, or all of them, at once.

- Search your chat list, tick the chats you want, or use **Select all**.
- Choose any mix of **Markdown, Word, HTML and JSON**.
- You get **one `.zip`** with a folder per format, or the files go straight into your chosen folder.
- **Skip unchanged chats:** chats you already exported are skipped unless they've changed since.
- Chats are downloaded 3 at a time, and the extension slows down and retries automatically if ChatGPT starts limiting requests.

![The bulk export window](docs/images/bulk.png)

### ⬇ Export from the sidebar

Hover over any chat in the left sidebar and click **⬇** to export it **without opening it**. This is handy for chats too long to open comfortably.

<img src="docs/images/sidebar.png" width="320" alt="Export button on a sidebar chat">

### ⌨️ Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Alt+Shift+M` | Export as Markdown |
| `Alt+Shift+P` | Export as PDF |
| `Alt+Shift+W` | Export as Word |
| `Alt+Shift+C` | Copy as Markdown |

You can change these, or add shortcuts for HTML, JSON and show/hide panel, at `chrome://extensions/shortcuts`.

### 📁 Save straight to a folder and auto-backup

- **Save to a folder:** choose a folder once, for example your Obsidian vault, and every export is written there with no Save dialog.
- **Auto-backup:** the chat you have open is saved again to that folder every time a new reply finishes, so a long chat always has an up-to-date copy.

### ⚙️ Options

<img src="docs/images/options.png" width="300" align="right" alt="Options panel">

- **Message range:** export all messages, a range such as `#500` to `#800`, or the last *N* messages. Every message is numbered.
- **Markdown images:**
  - an `[image]` placeholder
  - embedded inside the `.md` file
  - separate image files, delivered as a `.zip` with an `images/` folder
- **Timestamps** on or off.
- **Model reasoning:** include the "thinking" summaries.
- **Tool and web-browsing steps:** include searches, code runs and their results.
- **Other versions:** include earlier versions of prompts you edited and answers you regenerated.

### 🛟 Fallback: capture while scrolling

If ChatGPT ever changes its internal API, the fast buttons may stop working until the extension is updated. The panel also has a fallback mode that reads the messages straight from the page while you scroll, or while it scrolls for you, and saves them as Markdown.

<br clear="right">

---

## Install

### From the latest release (easiest)

1. Go to [**Releases**](../../releases/latest) and download `ChatGPT-Chat-Exporter-vX.Y.Z.zip`, then unzip it.
2. Open `chrome://extensions` in Chrome. It also works in Edge, Brave and other Chromium browsers.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the unzipped folder (the one that contains `manifest.json`).

You can also download the whole repo (**Code → Download ZIP** or `git clone`) and load its **`extension`** folder.
5. Open or reload [chatgpt.com](https://chatgpt.com). The export panel appears in the bottom-right corner.

Click the extension's toolbar icon to show or hide the panel. The **—** button minimises it to a small round button.

---

## How it works

```
ChatGPT tab
 ├─ content.js (36 KB, loads with the page)
 │   ├─ asks ChatGPT for the conversation once: /backend-api/conversation/<id>
 │   ├─ turns it into clean messages (text, images, reasoning, tool steps, versions)
 │   ├─ downloads images, 6 at a time
 │   └─ builds Markdown / JSON itself
 ├─ docx-builder.js ┐
 ├─ html-export.js  ├─ loaded only when you use them, so ChatGPT stays fast
 └─ zip.js          ┘
background.js  → image downloads from ChatGPT's image servers, opens the PDF page, keyboard shortcuts
export.html    → renders the chat (marked + KaTeX + highlight.js), then opens the print dialog for PDF
```

- **Speed:** one request for the whole chat. In testing, single exports took about 10 to 300 ms, and the Word, HTML and zip code only loads when you click those buttons.
- It uses the login session you already have open in ChatGPT. It never asks for or stores your password.

## Privacy

- **No data is collected.** No analytics, no tracking, no external servers.
- Your conversations are read and processed **only in your browser** and saved only where you choose.
- The extension only runs on `chatgpt.com` / `chat.openai.com`. It can also reach ChatGPT's image servers, to download your chat images.
- Settings and the list of already-exported chats are kept in Chrome's local extension storage.

---

## Build from source

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run build      # outputs ./extension
```

Then load the `extension` folder as described above.

### Project structure

```
src/
  core/         api.js (ChatGPT API, retry), parse.js (conversation → messages),
                images.js, markdown.js, settings.js, files.js (folder saving)
  content/      index.js (panel UI + bulk window), exporter.js (all formats),
                sidebar.js, autobackup.js, scroll.js (fallback capture)
  lazy/         docx-builder.js, html-export.js, zip.js   (loaded on demand)
  render.js     shared Markdown → HTML renderer (PDF + HTML export)
  export-page.js
static/         manifest.json, background.js, export.html, export.css, icons
build.mjs       esbuild build script
extension/      built extension (ready to load)
```

Built with [esbuild](https://esbuild.github.io), [marked](https://marked.js.org), [KaTeX](https://katex.org), [highlight.js](https://highlightjs.org), [docx](https://docx.js.org) and [fflate](https://github.com/101arrowz/fflate).

---

## Known limitations

- **PDF** export opens Chrome's print dialog, where you choose *Save as PDF*. This keeps the text selectable instead of turning it into an image. Bulk export doesn't offer PDF, so use HTML there and print any chat you need.
- **Math in Word** is shown as readable text (√, ±, x², fractions), not as Word equation objects. PDF and HTML show fully typeset math.
- **Save to folder** needs you to allow folder access once per browser session. Your first export click asks for it. Auto-backup waits until access is allowed.
- The bulk list shows your normal chat history. Chats inside Projects or in your archive may not be listed.
- The extension relies on ChatGPT's internal web API, which OpenAI can change without notice. If an export button fails, use the scroll-capture fallback and please [open an issue](../../issues).

## Troubleshooting

| Problem | Try this |
|---|---|
| The panel doesn't appear | Reload the ChatGPT tab after installing, or click the extension's toolbar icon. |
| "Open a conversation first" | Open a chat. The address should look like `chatgpt.com/c/…`. |
| `[image could not be downloaded]` | The image link may have expired. Reload ChatGPT and export again. |
| An export button fails | Open *Fallback: capture while scrolling*, then use **Auto-scroll** followed by **Save .md**. |

## Contributing

Issues and pull requests are welcome. Please:

1. Keep the code that runs on every ChatGPT page (`src/content`, `src/core`) small and fast. Heavy libraries go in `src/lazy/`.
2. Run `npm run build` and test on a real long chat before opening a PR.

## License

[MIT](LICENSE) © 2026 Jaffar Abbas
