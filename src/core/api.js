// ChatGPT web API helpers (same endpoints the site itself uses).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let tokenCache = null;
export async function getToken(force) {
  if (!force && tokenCache && tokenCache.exp > Date.now()) return tokenCache.token;
  const s = await fetch('/api/auth/session', { credentials: 'include' }).then((r) => r.json());
  if (!s || !s.accessToken) throw new Error('Could not read session token (are you logged in?)');
  tokenCache = { token: s.accessToken, exp: Date.now() + 5 * 60 * 1000 };
  return s.accessToken;
}

/** GET JSON with auth, retrying on rate-limit / server errors. */
export async function api(path, { retries = 4 } = {}) {
  let wait = 800;
  for (let attempt = 0; ; attempt++) {
    const token = await getToken(attempt > 0 && attempt % 2 === 0);
    const r = await fetch(path, { credentials: 'include', headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) return r.json();
    if ((r.status === 429 || r.status >= 500 || r.status === 401) && attempt < retries) {
      const ra = parseFloat(r.headers.get('retry-after'));
      await sleep(Number.isFinite(ra) ? ra * 1000 : wait);
      wait *= 2;
      continue;
    }
    const err = new Error(`API ${r.status} for ${path.split('?')[0]}`);
    err.status = r.status;
    throw err;
  }
}

export function convIdFromUrl(path = location.pathname) {
  const m = path.match(/\/c\/([0-9a-f-]{20,})/i);
  return m ? m[1] : null;
}

export function getConversationRaw(id) {
  return api(`/backend-api/conversation/${id}`);
}

/** Lists all conversations (newest first). onProgress(countSoFar, total) */
export async function listConversations(onProgress) {
  const out = [];
  const limit = 100;
  let offset = 0, total = Infinity;
  while (offset < total) {
    const j = await api(`/backend-api/conversations?offset=${offset}&limit=${limit}&order=updated`);
    const items = j.items || [];
    total = typeof j.total === 'number' ? j.total : (items.length < limit ? offset + items.length : Infinity);
    for (const it of items) {
      out.push({
        id: it.id,
        title: it.title || 'Untitled',
        update_time: typeof it.update_time === 'number' ? it.update_time * 1000 : Date.parse(it.update_time) || 0,
      });
    }
    onProgress && onProgress(out.length, Number.isFinite(total) ? total : null);
    if (!items.length) break;
    offset += items.length;
  }
  return out;
}
