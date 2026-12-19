// Zip builder (loaded only when needed). Images are already compressed → store them.
import { zipSync, strToU8 } from 'fflate';

export function makeZip(files) {
  const input = {};
  for (const [path, data] of Object.entries(files)) {
    const bytes = typeof data === 'string' ? strToU8(data) : data;
    const stored = /\.(png|jpe?g|gif|webp|docx|zip)$/i.test(path);
    input[path] = [bytes, { level: stored ? 0 : 6 }];
  }
  // sync version: fflate's async mode uses Web Workers, which ChatGPT's page policy may block
  return new Blob([zipSync(input)], { type: 'application/zip' });
}
