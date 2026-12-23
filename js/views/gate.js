// 공유 링크를 받은 사람이 비밀번호를 넣는 화면
import { $ } from '../core/util.js';
import { unlock } from '../core/crypt.js';
import { fetchShare } from '../data/cloud.js';
import { toBook } from '../data/pack.js';

// 새로고침해도 다시 묻지 않게, 이 탭이 열려 있는 동안만 기억한다
const tryKey = 'shelf:pw:';
const session = { get: k => { try { return sessionStorage.getItem(tryKey + k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(tryKey + k, v); } catch {} } };
// 다 되면 open(책) 을 부른다. still() 은 아직 이 화면을 보고 있는지.
export async function gate(id, open, still) {
  const g = $('gate'), say = h => { g.innerHTML = `<div>${h}</div>`; }; say('<p>로그를 찾는 중이에요</p>');
  let s; try { s = await fetchShare(id); } catch (e) { if (still()) say(/permission-denied|no-config/.test(e?.code || '') ? '<h1>열 수 없는 링크예요</h1><p>공유가 끝났거나 주소가 잘못됐을 수 있어요.</p>' : '<h1>연결하지 못했어요</h1><p>인터넷을 확인하고 새로고침해 주세요.</p>'); return; }
  if (!still()) return; if (!s) return say('<h1>없는 링크예요</h1><p>공유가 끝났거나 주소가 잘못됐을 수 있어요. 보낸 사람에게 물어봐 주세요.</p>');
  let data; const attempt = async pw => { data ??= await s.load(); const x = await unlock({ ...s, data }, pw); if (x) { session.set(id, pw); if (still()) open(toBook(id, x)); } return !!x; };
  const old = session.get(id); if (old) try { if (await attempt(old)) return; } catch {}
  if (!still()) return;
  say(`<h1>비밀번호가 걸린 로그예요</h1>${s.adult ? '<p class="ad">성인용 내용이 들어 있어요. 성인만 열어 주세요.</p>' : ''}<form><label for="gpw">보낸 사람에게 받은 비밀번호</label><input class="fi" id="gpw" type="password" autocomplete="off" required><button class="btn p" id="ggo">열기</button><p id="ger" role="alert"></p></form>`);
  $('gpw').focus();
  g.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const b = $('ggo'); if (b.disabled) return; b.disabled = true; b.textContent = '여는 중'; $('ger').textContent = ''; let ok = false, msg = '비밀번호가 맞지 않아요.';
    try { ok = await attempt($('gpw').value); } catch { msg = '로그를 받아 오지 못했어요. 다시 눌러 주세요.'; }
    if (!ok && $('ger')) { $('ger').textContent = msg; b.disabled = false; b.textContent = '열기'; $('gpw').select(); }
  };
}
