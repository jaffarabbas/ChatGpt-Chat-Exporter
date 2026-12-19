export const DEFAULTS = {
  quickFormat: 'md',          // used by sidebar buttons, auto-backup
  mdImages: 'placeholder',    // 'placeholder' | 'embed' | 'files'
  timestamps: true,
  reasoning: false,
  tools: false,
  versions: false,
  rangeMode: 'all',           // 'all' | 'range' | 'last'
  rangeFrom: 1,
  rangeTo: '',
  rangeLast: 50,
  useFolder: false,
  sidebarButtons: true,
  autoBackup: false,
  bulkFormats: ['md'],
  bulkImages: false,
  bulkSkipUnchanged: true,
  panelOpen: true,
};

let current = { ...DEFAULTS };
const listeners = new Set();

export async function loadSettings() {
  const s = (await chrome.storage.local.get('settings')).settings || {};
  current = { ...DEFAULTS, ...s };
  return current;
}

export function settings() { return current; }

export async function saveSettings(patch) {
  current = { ...current, ...patch };
  await chrome.storage.local.set({ settings: current });
  listeners.forEach((fn) => fn(current));
}

export function onSettings(fn) { listeners.add(fn); }

export function parseOpts(s = current) {
  return { reasoning: s.reasoning, tools: s.tools, versions: s.versions };
}

export function rangeOpts(s = current) {
  return { mode: s.rangeMode, from: s.rangeFrom, to: s.rangeTo, last: s.rangeLast };
}

// Remember what was exported (for "skip unchanged" in bulk)
export async function getExportLog() {
  return (await chrome.storage.local.get('exportLog')).exportLog || {};
}
export async function markExported(entries) {
  const log = await getExportLog();
  for (const [id, t] of entries) log[id] = t;
  await chrome.storage.local.set({ exportLog: log });
}
