import { renderConversation } from './render.js';

async function main() {
  const status = document.getElementById('status');
  const key = new URLSearchParams(location.search).get('job');
  let job;
  if (typeof chrome !== 'undefined' && chrome.storage && key) {
    job = (await chrome.storage.local.get(key))[key];
    chrome.storage.local.remove(key);
  }
  if (!job) { status.textContent = 'Export data not found — run the export again from ChatGPT.'; return; }

  status.textContent = 'Rendering…';
  document.title = job.title;
  document.getElementById('doc').innerHTML = renderConversation(job);
  document.querySelectorAll('#doc a').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
  await Promise.all([...document.images].map((im) => im.decode().catch(() => {})));
  await document.fonts.ready;
  status.textContent = 'Ready. In the print dialog choose “Save as PDF”.';
  document.getElementById('print').onclick = () => window.print();
  document.body.classList.add('ready');
  if (!job.noAutoPrint) setTimeout(() => window.print(), 300);
}
main();
