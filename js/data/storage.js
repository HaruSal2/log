// 이 기기의 저장소(IndexedDB). 책장은 둘 중 하나다: 로그인 전 책장 'log-shelf', 로그인한 계정의 책장 'log-shelf-계정번호'.
//   meta: 책 정보 (제목, 인물, 표지, 책갈피)   body: 본문 (줄 목록)
// 서버와 맞추는 일은 sync.js 가 한다. 여기서는 바뀐 책에 표시(up 고친 때, dirty 아직 안 올림)만 하고 hook 으로 알린다.
import { ls, uid, toast } from '../core/util.js';

const GUEST = 'log-shelf'; // 바꾸면 전에 꽂아 둔 책이 안 보인다
let shelf = GUEST;
export const hook = { changed() {}, fetchBody: null }; // sync.js 가 채운다

const mems = {}, dbs = {}; // mems: IndexedDB를 못 쓰는 창에서 쓰는 임시 자리
const mem = n => mems[n] ??= { meta: new Map(), body: new Map() };
const open = n => dbs[n] ??= new Promise(y => {
  try {
    const r = indexedDB.open(n, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('meta'); r.result.createObjectStore('body'); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); delete dbs[n]; }; y(r.result); }; r.onerror = () => y(null);
  } catch { y(null); }
});
async function op(name, mode, f, alt, at = shelf) {
  const d = await open(at); if (!d) return alt(mem(at)[name]);
  return new Promise((y, n) => { const t = d.transaction(name, mode), r = f(t.objectStore(name)); t.oncomplete = () => y(r.result); t.onerror = t.onabort = () => n(t.error); });
}
const get = (name, k, at) => op(name, 'readonly', o => o.get(k), x => x.get(k), at);
const all = at => op('meta', 'readonly', o => o.getAll(), x => [...x.values()], at);
const put = (name, v, k, at) => op(name, 'readwrite', o => o.put(v, k), x => x.set(k, v), at);
const drop = (name, k, at) => op(name, 'readwrite', o => o.delete(k), x => x.delete(k), at);

export const signedShelf = () => shelf !== GUEST;
export async function useShelf(user) { await flush(); cache.clear(); shelf = user ? `${GUEST}-${user}` : GUEST; }
// 로그아웃할 때 이 기기에 받아 둔 계정 책장을 지운다
export async function wipeShelf(user) {
  const n = `${GUEST}-${user}`; (await dbs[n])?.close(); delete dbs[n]; delete mems[n];
  await new Promise(y => { try { const r = indexedDB.deleteDatabase(n); r.onsuccess = r.onerror = r.onblocked = y; } catch { y(); } });
}

const isBook = m => m.title !== undefined && !m.gone;
export const allMeta = async () => (await all()).filter(isBook);
export const putMeta = m => put('meta', m, m.id);
export const dropBook = async m => { await drop('meta', m.id); await drop('body', m.body); };
export async function addBody(b, r = 'l-' + uid()) { await put('body', b, r); navigator.storage?.persist?.().catch(() => {}); return r; }
// 책 버리기. 계정 책장이면 서버에서도 지울 때까지 자리(gone)를 남겨 둔다
export async function remove(m) {
  clearTimeout(timers[m.id]?.t); delete timers[m.id];
  if (signedShelf()) { await put('meta', { id: m.id, gone: 1, n: m.bn || 0 }, m.id); await drop('body', m.body); } else await dropBook(m);
  hook.changed();
}
export const goneBooks = async () => (await all()).filter(m => m.gone);
export const forget = id => drop('meta', id);
// 서버에서 어디까지 받았는지
export const mark = { get: async () => (await get('meta', '~since'))?.at, set: at => put('meta', { id: '~since', at }, '~since') };

const cache = new Map();
export async function bodyOf(m) {
  if (m.sample) return m.sample;
  if (!cache.has(m.body)) {
    let b = await get('body', m.body);
    if (!b && m.bn && hook.fetchBody) { b = await hook.fetchBody(m); await addBody(b, m.body).catch(() => {}); }
    if (!b) throw Error('missing');
    cache.set(m.body, b); if (cache.size > 12) cache.delete(cache.keys().next().value);
  }
  return cache.get(m.body);
}

// 이름·색처럼 연달아 바뀌는 값은 잠깐 모았다가 한 번에 저장한다
const timers = {};
export function save(m, now) {
  if (m.shared) ls.set('marks:' + m.id, m.marks); // 공유받은 로그는 책갈피만 내 브라우저에 남는다
  if (m.sample) return Promise.resolve();
  clearTimeout(timers[m.id]?.t); delete timers[m.id]; m.up = Math.max(Date.now(), (m.up || 0) + 1); m.dirty = 1;
  const go = () => { delete timers[m.id]; return putMeta(m).then(() => hook.changed(), e => { toast(e?.name === 'QuotaExceededError' ? '저장 공간이 가득 찼어요. 책을 정리하고 다시 해 주세요.' : '저장하지 못했어요. 잠시 뒤 다시 해 주세요.'); throw e; }); };
  if (now) return go();
  timers[m.id] = { go, t: setTimeout(() => go().catch(() => {}), 400) }; return Promise.resolve();
}
export const flush = () => Promise.all(Object.values(timers).map(x => { clearTimeout(x.t); return x.go().catch(() => {}); }));

// 로그인 전 책장. 로그인한 뒤에 계정으로 옮길 때 쓴다
export const guest = {
  all: async () => (await all(GUEST)).filter(isBook),
  body: m => get('body', m.body, GUEST),
  drop: async m => { await drop('meta', m.id, GUEST); await drop('body', m.body, GUEST); },
};
