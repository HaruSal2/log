// 공유 판: 비밀번호를 건 링크 만들기, 공유 중인 링크, 파일로 내보내기
import { $, esc, toast } from '../core/util.js';
import { lock, newId, newPw } from '../core/crypt.js';
import { S, pref } from '../data/state.js';
import { owner } from '../data/cloud.js';
import { pack } from '../data/pack.js';

const linkOf = id => location.origin + location.pathname + '#s-' + id;
const copy = (s, m) => navigator.clipboard?.writeText(s).then(() => toast(m), () => toast('복사하지 못했어요. 길게 눌러 직접 복사해 주세요.'));
const why = e => e?.code === 'no-config' ? '링크 공유는 아직 준비 중이에요. 아래의 파일로 내보내기는 쓸 수 있어요.' : /permission-denied/.test(e?.code || '') ? '권한이 없어요. 보안 규칙을 게시했는지 확인해 주세요.' : /popup-closed|cancelled-popup/.test(e?.code || '') ? '로그인을 마치지 않았어요.' : /popup-blocked/.test(e?.code || '') ? '브라우저가 로그인 창을 막았어요. 팝업을 허용해 주세요.' : /unauthorized-domain/.test(e?.code || '') ? '이 주소에서는 로그인할 수 없어요. Firebase의 승인된 도메인을 확인해 주세요.' : '연결하지 못했어요. 잠시 뒤 다시 해 주세요.';

let made = null; // 방금 만든 링크 { id, pw, book }
export function drawShare(box) {
  const M = S.cur.m;
  box.innerHTML = `<h2>공유</h2><h3>비밀번호를 건 링크</h3><div id="lk"><p class="sm">불러오는 중이에요</p></div><h3>파일로 내보내기</h3><p class="sm">지금 고른 디자인 그대로 HTML 파일 하나로 저장해요. 받은 사람은 파일을 열기만 하면 돼요. 파일에는 비밀번호가 없어요.</p><button class="btn wide" id="exp">HTML 파일로 저장</button>`;
  if (M.sample) { $('lk').innerHTML = '<p class="sm">견본은 링크로 만들 수 없어요. 내 로그를 넣고 열어 보세요.</p>'; return; }
  owner().then(o => { if ($('lk') && S.cur?.m === M) linkPart(o, M); }, e => { if ($('lk')) $('lk').innerHTML = `<p class="sm">${esc(why(e))}</p>`; });
}
async function linkPart(o, M) {
  const k = $('lk'), u = o.user();
  if (!u) { k.innerHTML = '<p class="sm">링크를 만들려면 로그인해 주세요. 링크를 받은 사람은 로그인하지 않아도 돼요.</p><button class="btn p wide" id="lin">Google로 로그인</button>'; $('lin').onclick = () => o.signIn().then(() => $('lk') && linkPart(o, M), e => toast(why(e))); return; }
  if (!u.ok) { k.innerHTML = '<p class="sm">링크 공유는 지금 이 사이트 주인만 쓸 수 있어요. 아래의 파일로 내보내기는 누구나 쓸 수 있어요.</p>'; return; }
  k.innerHTML = `${made?.book === M.id ? `<div class="made"><p>링크를 만들었어요.</p><input class="fi" readonly id="lurl" aria-label="공유 링크" value="${esc(linkOf(made.id))}"><p>비밀번호 <b>${esc(made.pw)}</b></p><div class="seg"><button type="button" id="cp2">링크와 비밀번호 복사</button><button type="button" id="cp1">링크만 복사</button></div><p class="sm">비밀번호는 저장해 두지 않아요. 잊어버리면 새 링크를 만들어야 해요.</p></div>` : ''}
  <form id="lf"><label>비밀번호<span class="pwr"><input class="fi" id="lpw" autocomplete="off" autocapitalize="off" spellcheck="false" minlength="6" maxlength="60" placeholder="6자 이상" required><button type="button" class="btn" id="lgen">만들어 주기</button></span></label>
  ${M.chans.length > 1 ? `<fieldset><legend>공유할 탭</legend>${M.chans.map((c, i) => `<label class="ckl"><input type="checkbox" name="tab" value="${i}"${S.cur.off.has(i) ? '' : ' checked'}>${esc(c)}</label>`).join('')}</fieldset>` : ''}
  <label class="ckl"><input type="checkbox" id="lad">성인용이라고 먼저 알리기</label><button class="btn p wide" id="lgo">${made?.book === M.id ? '새 링크 만들기' : '링크 만들기'}</button></form><div id="ls"></div>`;
  if (made?.book === M.id) { const { id, pw } = made; $('cp1').onclick = () => copy(linkOf(id), '링크를 복사했어요.'); $('cp2').onclick = () => copy(`${M.title}\n${linkOf(id)}\n비밀번호: ${pw}`, '링크와 비밀번호를 복사했어요.'); }
  $('lgen').onclick = () => { $('lpw').value = newPw(); };
  $('lf').onsubmit = async e => {
    e.preventDefault(); const pw = $('lpw').value.trim(), g = $('lgo'), tabs = M.chans.length > 1 ? [...document.querySelectorAll('#lf [name=tab]:checked')].map(x => +x.value) : [0];
    if (pw.length < 6) return toast('비밀번호는 6자 이상으로 해 주세요.'); if (!tabs.length) return toast('공유할 탭을 하나는 골라 주세요.');
    g.disabled = true; g.textContent = '잠가서 올리는 중';
    try {
      const x = await lock(pack(M, S.cur.b, tabs, pref.read), pw); if (x.data.length > 7e6) { toast('그림이 너무 커서 올릴 수 없어요. 표지나 얼굴 사진을 줄여 주세요.'); g.disabled = false; g.textContent = '링크 만들기'; return; }
      const id = newId(); await o.put(id, x, { title: M.title, adult: $('lad')?.checked || false }); made = { id, pw, book: M.id }; if ($('lk') && S.cur?.m === M) linkPart(o, M); else toast('링크를 만들었어요. 공유를 다시 열면 보여요.');
    } catch (err) { toast(why(err)); if (g.isConnected) { g.disabled = false; g.textContent = '링크 만들기'; } }
  };
  shares(o);
}
async function shares(o) {
  let a; try { a = await o.list(); } catch { return; } const box = $('ls'); if (!box || !a.length) { if (box) box.innerHTML = ''; return; }
  box.innerHTML = `<h3>공유 중인 링크</h3>${a.map((x, i) => `<div class="shr"><span><b>${esc(x.title)}</b>${esc(new Date(x.at).toLocaleDateString('ko-KR'))}</span><button type="button" class="t" data-c="${i}">링크 복사</button><button type="button" class="t" data-r="${i}">그만 공유</button></div>`).join('')}`;
  box.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.c) return copy(linkOf(a[b.dataset.c].id), '링크를 복사했어요.');
    if (!b.dataset.s) { b.dataset.s = 1; b.textContent = '정말 그만하기'; return; } const x = a[b.dataset.r]; b.disabled = true;
    try { await o.del(x); if (made?.id === x.id) made = null; toast('이제 그 링크로는 열 수 없어요.'); shares(o); } catch (err) { b.disabled = false; toast(why(err)); }
  };
}
