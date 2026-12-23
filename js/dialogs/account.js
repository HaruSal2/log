// 계정 창: Google 로그인, 이 브라우저에 있던 책 옮기기, 로그아웃, 탈퇴. 저장하고 맞추는 일은 data/sync.js 가 한다.
import { $, esc, num, toast } from '../core/util.js';
import { owner } from '../data/cloud.js';
import { acct, guestBooks, leave, login, logout, moveGuest, sync } from '../data/sync.js';
import { whereText } from '../views/library.js';

const why = e => {
  const c = String(e?.code || '');
  return c === 'no-config' ? '로그인은 아직 준비 중이에요.' : /popup-closed|cancelled-popup/.test(c) ? '로그인을 마치지 않았어요.' : /popup-blocked/.test(c) ? '브라우저가 로그인 창을 막았어요. 팝업을 허용하고 다시 눌러 주세요.'
    : /unauthorized-domain/.test(c) ? '이 주소에서는 로그인할 수 없어요.' : /user-mismatch/.test(c) ? '지금 로그인한 계정과 다른 계정이에요.' : /unsupported|web-storage/.test(c) ? '이 창에서는 로그인할 수 없어요. 앱 안에서 열었다면 크롬이나 사파리에서 열어 주세요.' : '연결하지 못했어요. 잠시 뒤 다시 해 주세요.';
};
let swapped = () => {}, waiting = 0; // swapped: 책장이 바뀌었다고 화면에 알리기, waiting: 로그인 전 책장에 남은 권수

const signedOut = () => `<h2>로그인</h2><p>Google 계정으로 로그인하면 책장이 계정에 저장돼요. 휴대폰이나 다른 컴퓨터에서 로그인해도 같은 책장이 보이고, 읽던 곳부터 이어서 읽을 수 있어요.</p>
  <p class="sm">로그는 이 사이트의 서버에 저장돼요. 다른 이용자는 볼 수 없지만, 사이트 관리자는 서버에서 볼 수 있어요. 로그인하지 않으면 지금처럼 이 브라우저에만 저장돼요.</p>
  <div class="go"><button type="button" class="btn" data-x>닫기</button><button type="button" class="btn p" data-do="login" disabled>Google로 로그인</button></div>`;
const moveBox = () => `<div class="mv"><b>이 브라우저에 책 ${num(waiting)}권이 있어요.</b><p>계정으로 옮기면 다른 기기에서도 보여요. 옮기지 않은 책은 로그아웃하면 다시 보여요.</p><button type="button" class="btn p" data-do="move">계정으로 옮기기</button></div>`;
const signedIn = () => `<h2>내 계정</h2><p>${esc(acct.mail)}</p><p id="acst" role="status"></p>${waiting ? moveBox() : ''}
  <div class="go"><button type="button" class="t" data-do="leave">탈퇴</button><button type="button" class="btn" data-do="logout">로그아웃</button><button type="button" class="btn" data-do="again" id="acre" hidden></button><button type="button" class="btn${waiting ? '' : ' p'}" data-x>닫기</button></div>`;

function draw() { $('dlg').innerHTML = `<form method="dialog" id="acf">${acct.uid ? signedIn() : signedOut()}</form>`; drawAccountDialog(); }
export function drawAccountDialog() {
  if (!$('acst')) return; const b = $('acre'), s = acct.state, bad = ['out', 'net', 'full', 'deny'].includes(s);
  $('acst').textContent = whereText(); $('acst').hidden = !!waiting && !bad; b.hidden = !bad; b.textContent = s === 'out' ? '다시 로그인' : '다시 해 보기';
}

const DO = {
  // 옮길지 정할 때까지는 읽던 책을 덮지 않는다. 그냥 닫으면 그때 바꾼다
  async login() { await login(); waiting = (await guestBooks()).length; if (waiting) $('dlg').onclose = () => { $('dlg').onclose = null; swapped(); }; else { swapped(); toast('로그인했어요.'); } draw(); },
  async move() { const n = waiting; waiting = 0; await moveGuest(); swapped(); draw(); toast(acct.left ? '계정 책장으로 옮겼어요. 아직 안 올라간 책은 연결되면 올려요.' : `${num(n)}권을 계정으로 옮겼어요.`); },
  async again() { await (acct.state === 'out' ? login() : sync()); swapped(); draw(); },
  async logout(b) { if (acct.left && twice(b, `${num(acct.left)}권은 아직 계정에 없어요. 그래도 로그아웃`)) return; await logout(); swapped(); $('dlg').close(); toast('로그아웃했어요. 이 기기에 받아 둔 책도 지웠어요.'); },
  async leave(b) { if (twice(b, '계정에 있는 책을 모두 지우고 탈퇴 (되돌릴 수 없어요)')) return; await leave(); swapped(); $('dlg').close(); toast('탈퇴했어요. 계정에 있던 책을 모두 지웠어요.'); },
};
// 되돌릴 수 없는 일은 단추 글이 바뀐 다음 한 번 더 눌러야 한다
function twice(b, text) { if (b.dataset.s) return false; b.dataset.s = 1; b.textContent = text; b.classList.add('warn'); return true; }

export async function openAccount(done) {
  const d = $('dlg'); swapped = done; waiting = acct.uid ? (await guestBooks()).length : 0; draw(); if (!d.open) d.showModal();
  $('acf').parentElement.onclick = async e => {
    const b = e.target.closest('#acf [data-do]'); if (!b || b.disabled) return; const all = [...d.querySelectorAll('[data-do]')]; all.forEach(x => { x.disabled = true; });
    try { await DO[b.dataset.do](b); } catch (err) { toast(why(err)); } all.forEach(x => { x.disabled = false; });
  };
  // 누른 뒤에 불러오면 브라우저가 로그인 창을 막을 수 있어서, 다 불러온 다음에 단추를 켠다
  if (!acct.uid || acct.state === 'out') owner().then(() => { const b = d.querySelector('[data-do=login]'); if (b) b.disabled = false; }, e => { if (d.open && $('acf')) toast(why(e)); });
}
