// Firebase 창구. 필요할 때만 불러온다. 설정은 맨 위 폴더의 config.js, 규칙은 firestore.rules.
//   users/{내 uid}/books/{책}           { m 책 정보(압축), n 본문 조각 수, t 서버 시각 } 또는 버린 책 { del, t }   나만
//   users/{내 uid}/books/{책}/parts/{순서} { c 본문 조각(압축) }                                         나만
//   users/{내 uid}/shelf/pos            { p: { 책: 읽던 자리 } }                                      나만
//   logshare/{링크 번호}                 잠금 정보 { v, n, salt, iv, adult, at }  주소를 아는 사람은 누구나(암호문이라 비밀번호가 있어야 읽힘)
//   logshare/{링크 번호}/parts/{순서}     암호문 조각 { c }
//   users/{내 uid}/logshare/{링크 번호}   내가 공유한 목록 { title, at }
// 공유 링크 만들기는 관리자(ADMIN_UID)만. 시험할 때는 window.__logfb 에 가짜를 넣는다.
const V = 'https://www.gstatic.com/firebasejs/10.12.2/';
export const PART = 900000, MAX_PARTS = 12; // firestore.rules 와 같게
let base, full;
const core = () => base ??= import('../../config.js').then(async c => {
  if (!c.FIREBASE_CONFIG) throw { code: 'no-config' };
  const [{ initializeApp }, F] = await Promise.all([import(V + 'firebase-app.js'), import(V + 'firebase-firestore-lite.js')]), app = initializeApp(c.FIREBASE_CONFIG); return { app, F, db: F.getFirestore(app), admin: c.ADMIN_UID };
}).catch(e => { base = null; throw e; });
const joinParts = a => { const all = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of a) { all.set(x, o); o += x.length; } return all; };
export const split = data => Array.from({ length: Math.ceil(data.length / PART) }, (_, i) => data.slice(i * PART, (i + 1) * PART));

export async function fetchShare(id) { // 없으면 null
  if (window.__logfb) return window.__logfb.fetch(id);
  const { F, db } = await core(), h = await F.getDoc(F.doc(db, 'logshare', id)); if (!h.exists()) return null;
  const d = h.data();
  return { adult: !!d.adult, salt: d.salt.toUint8Array(), iv: d.iv.toUint8Array(), load: async () => joinParts((await Promise.all(Array.from({ length: d.n }, (_, i) => F.getDoc(F.doc(db, 'logshare', id, 'parts', String(i)))))).map(p => p.data().c.toUint8Array())) };
}
// 로그인한 사람 쪽 창구 (Google 로그인)
export function owner() {
  if (window.__logfb) return Promise.resolve(window.__logfb);
  return full ??= core().then(async c => [c, await import(V + 'firebase-auth.js')]).then(async ([{ app, F, db, admin }, A]) => {
    const auth = A.getAuth(app); auth.languageCode = 'ko'; await auth.authStateReady();
    const google = () => { const g = new A.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' }); return g; };
    const mine = (...p) => F.doc(db, 'users', auth.currentUser.uid, ...p), B = F.Bytes, stamp = F.serverTimestamp;
    const shelf = {
      // since([초, 나노초]) 뒤에 바뀐 책을 오래된 것부터
      async changed(since) {
        const col = F.collection(db, 'users', auth.currentUser.uid, 'books'), out = []; let last;
        for (;;) {
          const r = await F.getDocs(F.query(col, F.orderBy('t'), ...(last ? [F.startAfter(last)] : since ? [F.where('t', '>', new F.Timestamp(...since))] : []), F.limit(20)));
          for (const d of r.docs) { const x = d.data(); out.push({ id: d.id, del: !!x.del, m: x.m?.toUint8Array(), n: x.n || 0, t: [x.t.seconds, x.t.nanoseconds] }); }
          if (r.docs.length < 20) return out; last = r.docs.at(-1);
        }
      },
      put: (id, m, n) => F.setDoc(mine('books', id), { m: B.fromUint8Array(m), n, t: stamp() }),
      putPart: (id, i, c) => F.setDoc(mine('books', id, 'parts', String(i)), { c: B.fromUint8Array(c) }),
      body: async (id, n) => joinParts((await Promise.all(Array.from({ length: n }, (_, i) => F.getDoc(mine('books', id, 'parts', String(i)))))).map(p => { if (!p.exists()) throw { code: 'missing' }; return p.data().c.toUint8Array(); })),
      async del(id, n) { for (let i = 0; i < n; i++) await F.deleteDoc(mine('books', id, 'parts', String(i))); await F.setDoc(mine('books', id), { del: true, t: stamp() }); },
      pos: async () => (await F.getDoc(mine('shelf', 'pos'))).data()?.p || {},
      putPos: p => F.setDoc(mine('shelf', 'pos'), { p }, { merge: true }),
    };
    return {
      user: () => { const u = auth.currentUser; return u && { uid: u.uid, mail: u.email || '', ok: u.uid === admin }; },
      signIn: () => A.signInWithPopup(auth, google()),
      signOut: () => A.signOut(auth),
      shelf,
      confirm: () => A.reauthenticateWithPopup(auth.currentUser, google()),
      async leave() {
        for (const x of await shelf.changed()) { for (let i = 0; i < x.n; i++) await F.deleteDoc(mine('books', x.id, 'parts', String(i))); await F.deleteDoc(mine('books', x.id)); }
        await F.deleteDoc(mine('shelf', 'pos')); await A.deleteUser(auth.currentUser);
      },
      async put(id, { salt, iv, data }, { title, adult }) {
        const ps = split(data), n = ps.length;
        for (const [i, c] of ps.entries()) await F.setDoc(F.doc(db, 'logshare', id, 'parts', String(i)), { c: B.fromUint8Array(c) });
        await F.setDoc(F.doc(db, 'logshare', id), { v: 1, n, salt: B.fromUint8Array(salt), iv: B.fromUint8Array(iv), adult, at: stamp() });
        await F.setDoc(mine('logshare', id), { title, n, at: Date.now() });
      },
      list: async () => (await F.getDocs(F.collection(db, 'users', auth.currentUser.uid, 'logshare'))).docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.at - a.at),
      async del({ id, n }) { await F.deleteDoc(F.doc(db, 'logshare', id)); for (let i = 0; i < n; i++) await F.deleteDoc(F.doc(db, 'logshare', id, 'parts', String(i))); await F.deleteDoc(mine('logshare', id)); },
    };
  }).catch(e => { full = null; throw e; });
}
