// 쪽 넘기기 (paged 디자인). 장마다 CSS 다단으로 펼쳐 놓고 한 쪽 너비만큼 옆으로 민다.
//   bk: { sec 장 목록 [시작 줄, 끝 줄], two 두 쪽 보기, PW 쪽 너비, M 여백, k 지금 장, p 장 안의 쪽, n 장의 쪽수, counts 장마다 쪽수 }
import { $, esc } from '../core/util.js';
import { S } from '../data/state.js';
import { cover } from '../data/books.js';
import { chapterOf, chapters, rows } from './lines.js';
import { remember } from './progress.js';

const PANEL = 360; // 옆 판 너비 (css/base.css 의 #pn 과 같게)
let bk = null, measuring = 0;
function sections() { // 장이 바뀔 때마다 새 쪽에서 시작. 장이 너무 길면 400줄마다 나눈다.
  const n = S.cur.b.msgs.length, s = [0]; for (const [, i] of chapters()) if (i > s[s.length - 1]) s.push(i);
  const o = []; s.forEach((a, k) => { const z = s[k + 1] ?? n; for (let i = a; i < z; i += 400) o.push([i, Math.min(i + 400, z)]); });
  return o;
}
const secHtml = k => { const [a, z] = bk.sec[k], r = rows(a, z); return (k === 0 && bk.two ? `<div class="front">${cover(S.cur.m)}</div>` : '') + r.join(''); };
const pagesOf = flow => Math.max(1, Math.round((flow.scrollWidth + bk.M * 2) / bk.PW));
export function openPages() {
  const W = innerWidth - (S.panel && innerWidth >= 1100 ? PANEL : 0), H = innerHeight, bar = $('bar').offsetHeight, foot = 46, two = W >= 900 && W > H * 1.05;
  const h = Math.max(320, H - bar - foot - (W >= 620 ? 14 : 0)), PW = two ? Math.min((W - 130) / 2, h * .8, 680) : W >= 620 ? Math.min(W - 110, h * .82, 700) : W;
  const M = Math.round(two ? PW * .105 : W >= 620 ? 60 : 24);
  bk = { sec: sections(), two, PW: Math.floor(PW), M, h: Math.floor(h), k: 0, p: 0, n: 1, counts: [] };
  $('log').innerHTML = `<div class="book${two ? ' two' : ''}" style="--pw:${bk.PW}px;--ph:${bk.h}px;--pm:${M}px"><div class="view"><div class="flow"></div></div><div class="run"><span>${esc(S.cur.m.title)}</span><span id="rh"></span></div><div class="pgn"><span id="pl"></span><span id="pr2"></span></div><button class="turn pre" data-turn="-1" aria-label="앞 쪽"></button><button class="turn nxt" data-turn="1" aria-label="다음 쪽"></button></div><div class="scrub"><input type="range" id="pgr" min="1" max="1" value="1" aria-label="쪽 옮기기" disabled></div>`;
  measure();
}
function measure() { // 안 보이는 곳에서 장마다 쪽수를 세어 전체 쪽 번호를 만든다
  const id = ++measuring, B = bk, box = document.createElement('div');
  box.className = 'book meas'; box.style.cssText = `--pw:${B.PW}px;--ph:${B.h}px;--pm:${B.M}px`; box.innerHTML = '<div class="view"><div class="flow"></div></div>'; $('log').append(box);
  const flow = box.querySelector('.flow'); let k = 0;
  const step = () => { if (id !== measuring || bk !== B || !S.cur) return box.remove(); const t = performance.now(); while (k < B.sec.length && performance.now() - t < 24) { flow.innerHTML = secHtml(k); let c = pagesOf(flow); if (B.two && c % 2) c++; B.counts[k++] = c; } if (k < B.sec.length) setTimeout(step, 8); else { box.remove(); B.done = 1; label(); } };
  setTimeout(step, 120);
}
const flowEl = () => $('log').querySelector('.book:not(.meas) .flow');
function label() {
  if (!bk?.done) return;
  const before = bk.counts.slice(0, bk.k).reduce((a, b) => a + b, 0), g = before + bk.p + 1, all = bk.counts.reduce((a, b) => a + b, 0);
  $('pl').textContent = g; $('pr2').textContent = bk.two ? g + 1 : `${all}쪽 가운데`; if (!bk.two) { $('pl').textContent = `${g} / ${all}`; $('pr2').textContent = ''; }
  const r = $('pgr'); r.disabled = false; r.max = all; r.step = bk.two ? 2 : 1; r.value = g;
}
function place(anim) {
  const f = flowEl(); f.style.transition = anim ? '' : 'none'; f.style.transform = `translateX(${-bk.p * bk.PW}px)`; if (!anim) f.offsetWidth;
  const i = firstOnPage(); $('rh').textContent = chapterOf(i); $('act')?.remove();
  const last = bk.k === bk.sec.length - 1 && bk.p + (bk.two ? 2 : 1) >= bk.n; remember(last ? S.cur.b.msgs.length - 1 : i); S.cur.at = i;
  $('log').querySelector('.pre').disabled = !bk.k && !bk.p; $('log').querySelector('.nxt').disabled = last;
  label();
}
function showSec(k, p = 0) { bk.k = k; const f = flowEl(); f.style.transition = 'none'; f.style.transform = 'none'; f.innerHTML = secHtml(k); bk.n = pagesOf(f); if (p < 0) p = bk.two ? Math.floor((bk.n - 1) / 2) * 2 : bk.n - 1; bk.p = Math.min(p, bk.n - 1); if (bk.two) bk.p -= bk.p % 2; place(); }
const pageOfEl = e => { const f = flowEl(), r = e.getClientRects()[0], q = (e.querySelector('p,h2') || e).getClientRects()[0] || r; return Math.floor((q.left - f.getBoundingClientRect().left + bk.M / 2) / bk.PW); };
function firstOnPage() { for (const e of flowEl().querySelectorAll('.m')) if (pageOfEl(e) >= bk.p) return +e.dataset.i; return bk.sec[bk.k][1] - 1; }
export function turn(d) {
  if (!bk) return; const s = bk.two ? 2 : 1, p = bk.p + d * s;
  if (p >= 0 && p < bk.n) { bk.p = p; place(1); } else if (d > 0 && bk.k < bk.sec.length - 1) showSec(bk.k + 1); else if (d < 0 && bk.k > 0) showSec(bk.k - 1, -1);
}
export function gotoPage(g) { let k = 0, r = g - 1; while (k < bk.counts.length - 1 && r >= bk.counts[k]) r -= bk.counts[k++]; k === bk.k ? (bk.p = Math.min(bk.n - 1, bk.two ? r - r % 2 : r), place()) : showSec(k, r); }
export function closePages() { measuring++; bk = null; }
// 그 줄이 있는 쪽으로. 찾은 줄의 요소를 돌려준다.
export function showLine(i) {
  const k = Math.max(0, bk.sec.findIndex(([a, z]) => i >= a && i < z)); if (k !== bk.k || !flowEl().children.length) showSec(k);
  if (!i) return null;
  let e = null; for (const x of flowEl().querySelectorAll('.m')) { e = x; if (+x.dataset.i >= i) break; }
  if (e) { bk.p = Math.min(bk.n - 1, Math.max(0, pageOfEl(e))); if (bk.two) bk.p -= bk.p % 2; place(); S.cur.at = i; } // 쪽의 첫 줄이 아니라 찾던 줄을 기억해야, 다시 나눌 때 자리가 밀리지 않는다
  return e;
}
