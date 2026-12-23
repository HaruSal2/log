// 로그 저장소. 전부 이 브라우저의 IndexedDB 안에만 있고 어디로도 보내지 않는다.
//   meta: 책 정보 (제목, 인물, 표지, 책갈피)   body: 본문 (줄 목록)
import { ls, uid, toast } from '../core/util.js';

const mem = { meta: new Map(), body: new Map() }; // IndexedDB를 못 쓰는 창에서 쓰는 임시 자리
let opened;
const open = () => opened ??= new Promise(y => {
  try {
    const r = indexedDB.open('log-shelf', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('meta'); r.result.createObjectStore('body'); };
    r.onsuccess = () => y(r.result); r.onerror = () => y(null);
  } catch { y(null); }
});
async function op(name, mode, f, alt) {
  const d = await open(); if (!d) return alt();
  return new Promise((y, n) => { const t = d.transaction(name, mode), r = f(t.objectStore(name)); t.oncomplete = () => y(r.result); t.onerror = t.onabort = () => n(t.error); });
}
export const allMeta = () => op('meta', 'readonly', o => o.getAll(), () => [...mem.meta.values()]);
export const putMeta = m => op('meta', 'readwrite', o => o.put(m, m.id), () => mem.meta.set(m.id, m));
export async function addBody(b) { const r = 'l-' + uid(); await op('body', 'readwrite', o => o.put(b, r), () => mem.body.set(r, b)); navigator.storage?.persist?.().catch(() => {}); return r; }
export async function remove(m) {
  await op('meta', 'readwrite', o => o.delete(m.id), () => mem.meta.delete(m.id));
  await op('body', 'readwrite', o => o.delete(m.body), () => mem.body.delete(m.body));
}
const cache = new Map();
export async function bodyOf(m) {
  if (m.sample) return m.sample;
  if (!cache.has(m.body)) {
    const b = await op('body', 'readonly', o => o.get(m.body), () => mem.body.get(m.body));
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
  clearTimeout(timers[m.id]);
  const go = () => putMeta(m).catch(e => { toast(e?.name === 'QuotaExceededError' ? '저장 공간이 가득 찼어요. 책을 정리하고 다시 해 주세요.' : '저장하지 못했어요. 잠시 뒤 다시 해 주세요.'); throw e; });
  if (now) return go();
  timers[m.id] = setTimeout(() => go().catch(() => {}), 400); return Promise.resolve();
}
