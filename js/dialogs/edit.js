// 책 정보와 표지를 고치는 창. done(버렸는지) 는 저장하거나 버린 다음에 부른다.
import { $, esc, safeImg, shrink, toast } from '../core/util.js';
import { S } from '../data/state.js';
import { remove, save } from '../data/storage.js';
import { cover, INK, LAYOUT } from '../data/books.js';
import { pickImage, splitTags, suggestions } from './fields.js';

export function editBook(m, done) {
  const d = $('dlg'), t = { ...m, cv: { ...m.cv } };
  d.innerHTML = `<form><h2>책 정보</h2><div class="ed"><div id="epv"></div><div class="col"><h3>표지 짜임</h3><div class="seg" id="ela"></div><h3>잉크</h3><div class="sw" id="ein"></div><h3>사진</h3><div class="sw ph" id="eph"></div><div class="seg"><button type="button" id="ecv"></button><button type="button" id="ecx">내 그림 빼기</button></div></div></div>
  <label>제목<input class="fi" id="eti" value="${esc(m.title)}"></label><div class="two2"><label>시리즈<input class="fi" id="ese" list="ser" value="${esc(m.series)}"></label><label>몇 번째 권<input class="fi" id="eno" type="number" min="0" value="${+m.no || 0}"></label><label>룰<input class="fi" id="eru" list="rul" value="${esc(m.rule)}"></label><label>플레이한 날<input class="fi" id="eda" type="date" value="${esc(m.date)}"></label></div><label>태그<input class="fi" id="eta" value="${esc(m.tags.join(', '))}" placeholder="쉼표로 나누기"></label><label>한 줄 소개<input class="fi" id="eme" value="${esc(m.memo)}"></label>${suggestions()}
  <div class="go"><button type="button" class="btn warn" id="del">책 버리기</button><button type="button" class="btn" data-x>취소</button><button class="btn p">저장</button></div></form>`;
  const show = () => {
    t.title = $('eti').value.trim() || m.title; const up = safeImg(t.cover);
    $('epv').innerHTML = cover(t);
    $('ela').innerHTML = LAYOUT.map((n, i) => (up && ![0, 3, 4].includes(i)) ? '' : `<button type="button" data-l="${i}" aria-pressed="${up && ![0, 3].includes(t.cv.l) ? i === 4 : t.cv.l === i}">${up && i === 4 ? '그림 그대로' : n}</button>`).join('');
    $('ein').innerHTML = INK.map(([k, f], i) => `<button type="button" data-p="${i}" aria-pressed="${t.cv.p === i}" aria-label="잉크 ${i + 1}" style="background:linear-gradient(135deg,${k} 50%,${f} 50%)"></button>`).join('');
    $('eph').hidden = !!up; $('eph').innerHTML = [1, 2, 3, 4, 5, 6].map(i => `<button type="button" data-ph="${i}" aria-pressed="${t.cv.ph === i}" aria-label="사진 ${i}" style="background-image:url(img/${i}.jpg)"></button>`).join('');
    $('ecv').textContent = up ? '내 그림 바꾸기' : '내 그림 넣기'; $('ecx').hidden = !up;
  }; show();
  d.querySelector('.ed').onclick = e => { const b = e.target.closest('button'); if (!b) return; const s = b.dataset; if (s.l) t.cv.l = +s.l; else if (s.p) t.cv.p = +s.p; else if (s.ph) t.cv.ph = +s.ph; else if (b.id === 'ecv') return pickImage(async f => { t.cover = await shrink(f, 1100); t.cv.l = 4; show(); }); else if (b.id === 'ecx') t.cover = ''; show(); };
  $('eti').oninput = show;
  $('del').onclick = async e => { if (!e.target.dataset.s) { e.target.dataset.s = 1; e.target.textContent = '정말 버리기 (되돌릴 수 없어요)'; return; } try { await remove(m); S.logs = S.logs.filter(x => x !== m); d.close(); toast('책을 버렸어요.'); done(true); } catch { toast('버리지 못했어요. 다시 눌러 주세요.'); } };
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    Object.assign(m, { title: t.title, series: $('ese').value.trim(), no: +$('eno').value || 0, rule: $('eru').value.trim(), date: $('eda').value, tags: splitTags($('eta').value), memo: $('eme').value.trim(), cv: t.cv, cover: t.cover });
    try { await save(m, 1); d.close(); done(false); } catch {}
  };
  if (!d.open) d.showModal();
}
