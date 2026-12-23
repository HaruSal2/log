// 공유 링크용 저장 서버(Firestore). 필요할 때만 불러온다. 설정은 맨 위 폴더의 config.js.
//   logshare/{링크 번호}            잠금 정보 { v, n, salt, iv, adult, at }  주소를 아는 사람은 누구나 열 수 있음(암호문이라 비밀번호가 있어야 읽힘)
//   logshare/{링크 번호}/parts/{순서} 암호문 조각 { c }
//   users/{내 uid}/logshare/{링크 번호} 내가 공유한 목록 { title, at }  나만 읽음
// 쓰기는 관리자(ADMIN_UID)만. 규칙은 맨 위 폴더의 firestore.rules 에 있다.
// 시험할 때는 window.__logfb 에 가짜를 넣는다.
const V = 'https://www.gstatic.com/firebasejs/10.12.2/', PART = 900000;
let base, full;
const core = () => base ??= import('../../config.js').then(async c => {
  if (!c.FIREBASE_CONFIG) throw { code: 'no-config' };
  const [{ initializeApp }, F] = await Promise.all([import(V + 'firebase-app.js'), import(V + 'firebase-firestore-lite.js')]), app = initializeApp(c.FIREBASE_CONFIG); return { app, F, db: F.getFirestore(app), admin: c.ADMIN_UID };
}).catch(e => { base = null; throw e; });

export async function fetchShare(id) { // 없으면 null
  if (window.__logfb) return window.__logfb.fetch(id);
  const { F, db } = await core(), h = await F.getDoc(F.doc(db, 'logshare', id)); if (!h.exists()) return null;
  const d = h.data();
  return { adult: !!d.adult, salt: d.salt.toUint8Array(), iv: d.iv.toUint8Array(), load: async () => {
    const ps = await Promise.all(Array.from({ length: d.n }, (_, i) => F.getDoc(F.doc(db, 'logshare', id, 'parts', String(i))))), a = ps.map(p => p.data().c.toUint8Array());
    const all = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of a) { all.set(x, o); o += x.length; } return all;
  } };
}
// 공유하는 사람 쪽 창구 (Google 로그인)
export function owner() {
  if (window.__logfb) return Promise.resolve(window.__logfb);
  return full ??= core().then(async c => [c, await import(V + 'firebase-auth.js')]).then(async ([{ app, F, db, admin }, A]) => {
    const auth = A.getAuth(app); await auth.authStateReady();
    const mine = id => F.doc(db, 'users', auth.currentUser.uid, 'logshare', id);
    return {
      user: () => auth.currentUser && { ok: auth.currentUser.uid === admin },
      signIn: () => A.signInWithPopup(auth, new A.GoogleAuthProvider()),
      async put(id, { salt, iv, data }, { title, adult }) {
        const n = Math.ceil(data.length / PART), B = F.Bytes;
        for (let i = 0; i < n; i++) await F.setDoc(F.doc(db, 'logshare', id, 'parts', String(i)), { c: B.fromUint8Array(data.slice(i * PART, (i + 1) * PART)) });
        await F.setDoc(F.doc(db, 'logshare', id), { v: 1, n, salt: B.fromUint8Array(salt), iv: B.fromUint8Array(iv), adult, at: F.serverTimestamp() });
        await F.setDoc(mine(id), { title, n, at: Date.now() });
      },
      list: async () => (await F.getDocs(F.collection(db, 'users', auth.currentUser.uid, 'logshare'))).docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.at - a.at),
      async del({ id, n }) { await F.deleteDoc(F.doc(db, 'logshare', id)); for (let i = 0; i < n; i++) await F.deleteDoc(F.doc(db, 'logshare', id, 'parts', String(i))); await F.deleteDoc(mine(id)); },
    };
  }).catch(e => { full = null; throw e; });
}
