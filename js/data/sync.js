// 계정과 맞추기. 책은 늘 이 기기에 먼저 저장하고(storage.js), 여기서 서버(cloud.js)와 주고받는다.
//   받기: 지난번 뒤로 바뀐 책 정보만. 본문은 책을 처음 펼칠 때 받는다.   보내기: dirty 표시가 있는 책, 버린 책.
//   같은 책을 두 기기에서 고쳤으면 나중에 고친 쪽이 남는다. 한쪽에서 버린 책은 버린다.
import { ls, toast } from '../core/util.js';
import { unzip, zip } from '../core/zip.js';
import { S } from './state.js';
import { cleanMeta, fixMeta } from './books.js';
import { MAX_PARTS, owner, split } from './cloud.js';
import * as store from './storage.js';

// state: '' 로그인 안 함, on 다 맞음, busy 맞추는 중, net 연결 안 됨, out 로그인 풀림, full 무료 사용량 다 씀, deny 규칙에 막힘
export const acct = { uid: '', mail: '', state: '', left: 0, big: [] }; // left 아직 안 올라간 권수, big 너무 크거나 본문이 없어 못 올리는 책
const listeners = { status() {}, shelf() {} }; // shelf(버려진 책 번호들): 서버에서 온 것으로 책장이 바뀜
export const onSync = f => Object.assign(listeners, f);
const status = s => { acct.state = s; listeners.status(); };
const codeOf = e => { const c = String(e?.code || ''); return /permission-denied/.test(c) ? 'deny' : /resource-exhausted/.test(c) ? 'full' : /unauthenticated|user-token-expired|user-disabled/.test(c) ? 'out' : 'net'; };

/* ── 받기 ── */
async function pull(o) {
  const rows = await o.shelf.changed(await store.mark.get()); if (!rows.length) return;
  const gone = new Set((await store.goneBooks()).map(x => x.id)), dropped = []; let news = 0;
  for (const r of rows) {
    const here = S.logs.find(m => m.id === r.id); if (gone.has(r.id)) continue; // 여기서 버린 책은 곧 서버에서도 지운다
    if (r.del) { if (here) { await store.dropBook(here); S.logs = S.logs.filter(m => m !== here); dropped.push(r.id); } continue; }
    let m; try { m = cleanMeta({ ...await unzip(r.m), id: r.id }); } catch { continue; } if (here && here.up >= m.up) continue;
    m.bn = r.n; m.dirty = 0;
    if (here) { for (const k in here) delete here[k]; Object.assign(here, m); } else S.logs.push(m); // 읽는 중인 책도 같은 객체로 남긴다
    await store.putMeta(here || m); news++;
  }
  await store.mark.set(rows.at(-1).t); if (news || dropped.length) listeners.shelf(dropped);
}
/* ── 보내기 ── */
async function pushBook(o, m) {
  const up = m.up;
  if (!m.bn) {
    const ps = split(await zip(await store.bodyOf(m))); if (ps.length > MAX_PARTS) return acct.big.push(m.id);
    for (const [i, c] of ps.entries()) await o.shelf.putPart(m.id, i, c); m.bn = ps.length;
  }
  const { dirty, bn, ...rest } = m, info = await zip(rest); if (info.length > 950000) return acct.big.push(m.id);
  await o.shelf.put(m.id, info, m.bn); if (!S.logs.includes(m)) return; // 올리는 사이에 버린 책
  if (m.up === up) m.dirty = 0; await store.putMeta(m);
}
async function push(o) {
  for (const x of await store.goneBooks()) { await o.shelf.del(x.id, x.n || MAX_PARTS); await store.forget(x.id); }
  acct.big = [];
  for (const m of S.logs.filter(m => m.dirty)) { try { await pushBook(o, m); } catch (e) { if (e?.message !== 'missing') throw e; acct.big.push(m.id); } await count(); listeners.status(); }
  const moving = ls.get('moving', []); if (!moving.length) return; // 다 올라간 책만 로그인 전 책장에서 뺀다
  for (const m of await store.guest.all()) if (moving.includes(m.id) && S.logs.some(x => x.id === m.id && !x.dirty)) await store.guest.drop(m);
  ls.set('moving', moving.filter(id => S.logs.some(x => x.id === id && x.dirty)));
}
async function swapPositions(o) {
  const far = await o.shelf.pos(), out = {}; let last = ['', 0];
  for (const { id } of S.logs) {
    const a = ls.get('pos:' + id, null), b = far[id], ta = a ? a.at || 1 : 0, tb = b?.at || 0;
    if (tb > ta) ls.set('pos:' + id, b); else if (ta > tb) out[id] = { ...a, at: ta };
    if (Math.max(ta, tb) > last[1]) last = [id, Math.max(ta, tb)];
  }
  if (last[0]) ls.set('last', last[0]); if (Object.keys(out).length) await o.shelf.putPos(out);
}
const count = async () => { acct.left = S.logs.filter(m => m.dirty).length + (await store.goneBooks()).length; };

/* ── 언제 맞추나 ── */
let chain = Promise.resolve(), queued = false, closing = false, retry, soon, lastRun = 0;
export function sync() {
  if (!acct.uid || queued || closing) return chain; queued = true;
  return chain = chain.then(async () => {
    queued = false; if (!acct.uid || closing) return; clearTimeout(retry); clearTimeout(soon); soon = 0; lastRun = Date.now(); status('busy');
    try {
      const o = await owner(); if (o.user()?.uid !== acct.uid) return status('out');
      await store.flush(); await pull(o); await push(o); await swapPositions(o); await count(); status('on');
    } catch (e) { await count().catch(() => {}); status(codeOf(e)); if (acct.state === 'net') retry = setTimeout(sync, 60000); }
  });
}
const later = ms => { if (acct.uid && !soon) soon = setTimeout(sync, ms); };
store.hook.changed = () => { if (!acct.uid) return; count().then(listeners.status); clearTimeout(soon); soon = 0; later(1200); };
store.hook.fetchBody = async m => {
  if (!acct.uid) throw Error('missing'); toast('본문을 받는 중이에요');
  const o = await owner(); return unzip(await o.shelf.body(m.id, m.bn));
};
export const movedOn = () => later(30000); // 읽던 자리는 30초에 한 번, 그리고 화면을 떠날 때
addEventListener('online', sync);
document.addEventListener('visibilitychange', () => { if (document.hidden ? soon || acct.left : Date.now() - lastRun > 15000) sync(); });
addEventListener('storage', e => { if (e.key === 'shelf:acct') location.reload(); }); // 다른 탭에서 로그인·로그아웃

/* ── 들어오고 나가기 ── */
const loadShelf = async () => { S.logs = (await store.allMeta().catch(() => [])).map(fixMeta); };
export async function start() {
  const a = ls.get('acct', null); if (a?.uid) { Object.assign(acct, a); await store.useShelf(a.uid); }
  await loadShelf(); if (acct.uid) { count(); sync(); }
}
export async function login() {
  const o = await owner(); if (!o.user()) await o.signIn(); const { uid, mail } = o.user();
  await store.useShelf(uid); Object.assign(acct, { uid, mail, state: 'busy' }); ls.set('acct', { uid, mail }); await loadShelf(); return sync();
}
// 이 브라우저의 로그인 전 책장에 있고 계정에는 없는 책
export const guestBooks = async () => (await store.guest.all()).filter(m => !S.logs.some(x => x.id === m.id));
export async function moveGuest() {
  const ids = [];
  for (const g of await guestBooks()) {
    const b = await store.guest.body(g).catch(() => null); if (!b) continue;
    const m = fixMeta({ ...g, bn: 0 }); await store.addBody(b, m.body); await store.save(m, 1); S.logs.push(m); ids.push(m.id);
  }
  ls.set('moving', [...ls.get('moving', []), ...ids]); return sync();
}
async function clear(uid) { Object.assign(acct, { uid: '', mail: '', state: '', left: 0, big: [] }); ls.set('acct', null); ls.set('moving', []); await store.useShelf(''); await store.wipeShelf(uid); await loadShelf(); }
// 나가는 동안에는 새로 올리지 않는다
async function closeWith(run) { closing = true; try { const { uid } = acct; await run(await owner(), uid); await clear(uid); } finally { closing = false; } }
export const logout = () => closeWith(async o => { await chain; await o.signOut(); });
// 탈퇴: 다시 로그인해 본인인지 확인한 다음, 계정에 있는 책을 모두 지우고 계정을 없앤다
export const leave = () => closeWith(async (o, uid) => { if (o.user()?.uid !== uid) throw { code: 'unauthenticated' }; await o.confirm(); await chain; await o.leave(); });
