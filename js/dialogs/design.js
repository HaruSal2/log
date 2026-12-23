// 디자인 고르는 창과, 옆 판에서도 같이 쓰는 고르기 단추
import { $ } from '../core/util.js';
import { pref } from '../data/state.js';
import { DESIGNS } from '../designs/index.js';

export const GROUND = [['auto', '기기 설정대로'], ['day', '낮'], ['night', '밤']];
// 보기 설정 하나를 고르는 단추 줄. 누르면 app.js 의 setView 로 간다.
export const choices = (key, list) => `<div class="seg">${list.map(([v, t]) => `<button type="button" data-pf="${key}" data-v="${v}" aria-pressed="${String(pref[key]) === String(v)}">${t}</button>`).join('')}</div>`;
export const designPick = key => `<div class="dz" role="radiogroup" aria-label="${key === 'lib' ? '책장' : '읽는 화면'} 디자인">${Object.entries(DESIGNS).map(([id, d]) => `<button type="button" role="radio" aria-checked="${pref[key] === id}" data-pf="${key}" data-v="${id}"><img src="img/${key}-${id}.jpg" alt="" width="320" height="200"><span>${d.name}</span></button>`).join('')}</div>`;
export function openDesign() {
  const d = $('dlg');
  d.innerHTML = `<form method="dialog"><h2>디자인</h2><h3>책장</h3>${designPick('lib')}<h3>읽는 화면</h3>${designPick('read')}<h3>바탕</h3>${choices('ground', GROUND)}<div class="go"><button class="btn p" data-x>닫기</button></div></form>`;
  if (!d.open) d.showModal();
}
// 고른 표시를 지금 설정에 맞춘다
export const syncChoices = () => document.querySelectorAll('[data-pf]').forEach(b => b.setAttribute(b.getAttribute('role') === 'radio' ? 'aria-checked' : 'aria-pressed', String(pref[b.dataset.pf]) === b.dataset.v));
