// 읽는 화면 옆 판. PANELS 에 하나 더하고 index.html 의 #nav 에 단추를 달면 새 판이 생긴다.
//   html(책, 본문) → 판 안의 HTML,  after() → 그린 다음 할 일
import { $, esc, num, safeImg } from '../core/util.js';
import { hexOf, txt } from '../core/parser.js';
import { S, pref } from '../data/state.js';
import { nameOf, short } from '../data/books.js';
import { visible } from './lines.js';
import { designPick, GROUND, choices } from '../dialogs/design.js';
import { highlight } from './library.js';
import { drawShare } from './share.js';

const speaker = m => m.s >= 0 ? `<b>${esc(nameOf(S.cur.m.chars[m.s]))}</b>` : '';
const jumpTo = (i, html) => `<button class="hit" data-j="${+i}">${html}</button>`;
const linesOf = (B, kind) => B.msgs.map((m, i) => [m, i]).filter(([m]) => m.k === kind);

function tocHtml(M, B) {
  const heads = linesOf(B, 'hd').map(([m, i]) => jumpTo(i, esc(m.x))).join('');
  const marks = [...M.marks].sort((a, b) => a.i - b.i).map(x => `<div class="mr">${jumpTo(x.i, esc(x.l))}<button class="t" data-um="${+x.i}" aria-label="책갈피 빼기: ${esc(x.l)}">빼기</button></div>`).join('');
  return `<h2>목차</h2>${heads || '<p>장 제목을 찾지 못했어요. 책갈피로 직접 표시할 수 있어요.</p>'}<h3>책갈피</h3>${marks || '<p>대사를 누르면 책갈피를 꽂을 수 있어요.</p>'}`;
}

function castHtml(M) {
  const card = ([c, i]) => {
    const roles = [['pc', '인물'], ['me', '내 캐릭터'], ['nar', '내레이션']].map(([v, t]) => `<option value="${v}"${c.r === v ? ' selected' : ''}>${t}</option>`).join('');
    return `<div class="who2 s${i}"><button class="av" data-av="${i}" aria-label="${esc(nameOf(c))} 사진 넣기">${safeImg(c.img) ? '' : esc(short(nameOf(c)))}</button>
      <input class="fi" id="cn${i}" data-f="a" data-i="${i}" value="${esc(nameOf(c))}" aria-label="표시할 이름">
      <div class="r"><select class="fi" id="cr${i}" data-f="r" data-i="${i}" aria-label="역할">${roles}</select><input type="color" id="cc${i}" data-f="c" data-i="${i}" value="${hexOf(c.c) || '#555555'}" aria-label="색"></div>
      <div class="r"><label><input type="checkbox" id="ch${i}" data-f="h" data-i="${i}"${c.h ? ' checked' : ''}>숨기기</label><span>${num(c.cnt)}줄</span></div></div>`;
  };
  return '<h2>인물</h2><p>얼굴을 누르면 사진을 넣을 수 있어요. ‘내 캐릭터’는 메신저 디자인에서 오른쪽 말풍선이 돼요.</p>' + M.chars.map((c, i) => [c, i]).sort((a, b) => b[0].cnt - a[0].cnt).map(card).join('');
}

// 인물마다: 굴린 수, 판정 수, 성공·대성공·대실패, 평균 눈
export function diceStats(M, B) {
  const st = M.chars.map((c, i) => ({ c, i, rolls: 0, checks: 0, ok: 0, crit: 0, fum: 0, sum: 0, n: 0 }));
  for (const [m] of linesOf(B, 'roll')) if (m.s >= 0) for (const r of m.d) {
    const z = st[m.s]; z.rolls++; if (!r.j) continue;
    z.checks++; if (r.j === 's' || r.j === 'c') z.ok++; if (r.j === 'c') z.crit++; if (r.j === 'x') z.fum++;
    if (r.v !== null && r.tg) { z.sum += r.v; z.n++; }
  }
  return st.filter(z => z.rolls).sort((a, b) => b.rolls - a.rolls);
}
function diceHtml(M, B) {
  const row = z => {
    const rate = Math.round(z.ok / z.checks * 100), more = [`성공률 ${rate}%`, z.n && `평균 눈 ${Math.round(z.sum / z.n)}`, z.crit && `대성공 ${z.crit}번`, z.fum && `대실패 ${z.fum}번`].filter(Boolean).join(', ');
    return `<div class="dr s${z.i}"><p><b>${esc(nameOf(z.c))}</b> ${z.checks ? `판정 ${z.checks}번 중 ${z.ok}번 성공` : `${z.rolls}번 굴림`}</p>${z.checks ? `<div class="u" style="--p:${rate}%"></div><p class="sm">${more}</p>` : ''}</div>`;
  };
  const one = r => esc([r.l || r.f, r.v, r.r].filter(z => z !== '' && z !== null).join(' '));
  const all = linesOf(B, 'roll').map(([m, i]) => jumpTo(i, speaker(m) + m.d.map(one).join(' / '))).join('');
  return `<h2>주사위</h2>${diceStats(M, B).map(row).join('') || '<p>주사위를 굴린 기록이 없어요.</p>'}${all ? '<h3>굴린 순서</h3>' + all : ''}`;
}

function viewHtml(M) {
  const tabs = M.chans.length > 1 ? `<h3>채팅 탭</h3><div class="seg">${M.chans.map((c, i) => `<button type="button" data-ch="${i}" aria-pressed="${!S.cur.off.has(i)}">${esc(c)}</button>`).join('')}</div>` : '';
  const book = M.sample ? '' : `<h3>이 책</h3><button class="btn wide" data-edit="${esc(M.id)}">책 정보와 표지 고치기</button>`;
  return `<h2>보기</h2><h3>디자인</h3>${designPick('read')}<h3>바탕</h3>${choices('ground', GROUND)}<h3>글자 크기</h3><input type="range" id="rfs" min="14" max="24" value="${+pref.fs}" aria-label="글자 크기"><h3>주사위</h3>${choices('dice', [[1, '보이기'], [0, '숨기기']])}${tabs}${book}`;
}

const PANELS = {
  toc: { html: tocHtml },
  find: { html: () => `<h2>찾기</h2><input class="fi" id="fq" type="search" placeholder="이 로그에서 찾기" aria-label="이 로그에서 찾기" value="${esc(S.cur.q || '')}"><div id="fr"></div>`, after: find },
  cast: { html: castHtml },
  dice: { html: diceHtml },
  view: { html: viewHtml },
  share: { html: () => '<div id="shr"></div>', after: () => drawShare($('shr')) },
};

export function drawPanel() {
  const p = $('pn'), P = PANELS[S.panel]; p.hidden = !P; document.documentElement.dataset.panel = P ? 'on' : '';
  document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-pressed', b.dataset.pn === S.panel));
  if (!P) return;
  p.innerHTML = '<button class="x" data-pn="">닫기</button>' + P.html(S.cur.m, S.cur.b); P.after?.();
}
export function find() {
  const q = S.cur.q = $('fq').value.trim(); if (!q) { $('fr').innerHTML = ''; return; }
  const hits = S.cur.b.msgs.map((m, i) => [m, i]).filter(([m]) => visible(m) && txt(m.x).toLowerCase().includes(q.toLowerCase()));
  $('fr').innerHTML = `<p>${num(hits.length)}곳에서 찾았어요.</p>` + hits.slice(0, 300).map(([m, i]) => jumpTo(i, speaker(m) + highlight(txt(m.x), q))).join('');
}
