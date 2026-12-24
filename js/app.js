// 시작점: 주소에 따라 화면을 바꾸고(1), 누른 것을 할 일로 이어 준다(2). 화면을 그리는 코드는 views/ 와 designs/ 에 있다.
import { $, ls, shrink, toast } from './core/util.js';
import { txt } from './core/parser.js';
import { S, borrowDesign, pref, returnDesign, setPref } from './data/state.js';
import { save } from './data/storage.js';
import { onSync, start } from './data/sync.js';
import { sample } from './data/books.js';
import { DESIGNS } from './designs/index.js';
import { deepSearch, drawAccount, drawLibrary } from './views/library.js';
import { drawReader, jump, onScroll, openLog, paged, toggleMark } from './views/reader.js';
import { gotoPage, turn } from './views/pager.js';
import { drawPanel, find } from './views/panels.js';
import { gate } from './views/gate.js';
import { addFiles } from './dialogs/add.js';
import { editBook } from './dialogs/edit.js';
import { openAccount, drawAccountDialog } from './dialogs/account.js';
import { openDesign, syncChoices } from './dialogs/design.js';
import { imagePicked, pickImage } from './dialogs/fields.js';
import { backup, exportHtml, restore } from './files.js';

const WIDE = 1100; // 이보다 넓으면 옆 판이 본문을 가리지 않고 옆에 선다 (css/base.css 와 같게)
const PHONE = 620;

/* ── 1. 화면과 주소 ──────────────────────────
   (없음) 책장   #read-책번호 읽기   #s-링크번호 공유받은 로그 */
const SCREENS = ['lib', 'read', 'gate']; // index.html 의 큰 칸 셋. 하나만 보인다
let shelfScroll = 0, wantLine; // wantLine: 본문 찾기에서 넘어올 때 갈 줄

function show(name) {
  for (const id of SCREENS) $(id).hidden = id !== name;
  const h = document.documentElement; h.dataset.v = name; h.dataset.d = name === 'read' ? pref.read : pref.lib; h.dataset.g = pref.ground;
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body).backgroundColor;
}
const screen = () => document.documentElement.dataset.v;
function leaveBook() { S.cur = null; S.panel = ''; returnDesign(); drawPanel(); }
function openShelf() { leaveBook(); document.title = 'TRPG 책장'; show('lib'); drawLibrary(); scrollTo(0, shelfScroll); }
const goShelf = () => { location.hash = ''; };
const goBook = (id, line) => { wantLine = line; if (location.hash === '#read-' + id) route(); else location.hash = 'read-' + id; };

async function openBook(m, line) {
  const r = await openLog(m, line); if (!r) { location.replace('#'); return openShelf(); }
  S.panel = ''; $('nav').querySelector('[data-pn=share]').hidden = !!m.shared; document.title = m.title + ' | TRPG 책장';
  show('read'); drawPanel(); drawReader(); if (line !== undefined) jump(line, 1); if (r.back) toast('지난번에 읽던 곳이에요.');
}
function openShared(id) {
  if (S.cur?.m.id === 's-' + id) return;
  leaveBook(); document.title = '공유받은 로그 | TRPG 책장'; show('gate');
  gate(id, m => { borrowDesign(Object.hasOwn(DESIGNS, m.design) ? m.design : 'a'); openBook(m); }, () => location.hash === '#s-' + id && !S.cur);
}
async function route() {
  const [, kind, id] = /^#(read|s)-([\w-]+)$/.exec(location.hash) || [], line = wantLine; wantLine = undefined;
  if (kind === 's') return openShared(id);
  if (!kind) return openShelf();
  if (S.cur?.m.id === id) { if (line !== undefined) jump(line, 1); return; }
  const m = id === 'sample' ? sample : S.logs.find(x => x.id === id); if (!m) { location.replace('#'); return openShelf(); }
  if (screen() === 'lib') shelfScroll = scrollY;
  returnDesign(); return openBook(m, line);
}
const redraw = () => S.cur ? drawReader() : screen() === 'lib' && drawLibrary();

/* ── 2. 할 일 ───────────────────────────────── */
function setView(key, value) { setPref(key, key === 'dice' ? +value : value); show(screen()); redraw(); syncChoices(); }
function setPanel(name) {
  const was = !!S.panel; S.panel = name; drawPanel();
  if (was !== !!name && paged() && innerWidth >= WIDE) drawReader(); // 책 너비가 달라진다
  if (name === 'find') $('fq').focus();
}
function toggleSearch() {
  const open = $('sbox').hidden; $('sbox').hidden = !open; $('fdBtn').setAttribute('aria-expanded', open); if (open) return $('q').focus();
  S.q = $('q').value = ''; $('found').hidden = true; drawLibrary();
}
function toggleTab(i, button) {
  const off = S.cur.off; off.has(i) ? off.delete(i) : off.add(i); ls.set('off:' + S.cur.m.id, [...off]); button.setAttribute('aria-pressed', !off.has(i)); drawReader();
}
function changeFace(i) { pickImage(async f => { S.cur.m.chars[i].img = await shrink(f, 160, 160); save(S.cur.m); drawReader(); drawPanel(); }); }
function changeCast(el) {
  const c = S.cur.m.chars[+el.dataset.i], f = el.dataset.f, v = el.value.trim();
  c[f] = f === 'h' ? +el.checked : f === 'a' && v === c.n ? '' : v; save(S.cur.m); drawReader();
}
function openEdit(id) { const m = S.logs.find(x => x.id === id); if (m) editBook(m, gone => { if (gone && S.cur) return goShelf(); redraw(); if (S.cur) drawPanel(); }); }
const added = (m, n) => { S.tag = S.q = $('q').value = ''; if (m) return goBook(m.id); drawLibrary(); toast(`${n}권을 꽂았어요.`); };
// 로그인·로그아웃·옮기기로 책장이 통째로 바뀐 다음: 읽던 책이 새 책장에도 있으면 그대로 읽는다
function shelfSwapped() {
  if (S.cur && !S.cur.m.sample) { const m = S.logs.find(x => x.id === S.cur.m.id); if (!m) return goShelf(); S.cur.m = m; drawPanel(); }
  if (screen() === 'lib') { S.tag = S.q = $('q').value = ''; drawLibrary(); }
}
const chooseFile = id => { $(id).value = ''; $(id).click(); };
const copyLine = i => navigator.clipboard?.writeText(txt(S.cur.b.msgs[i].x)).then(() => toast('대사를 복사했어요.'), () => toast('복사하지 못했어요.'));

// 누른 곳에서 위로 올라가며 처음 맞는 것 하나를 한다 (위에 적은 것이 먼저)
const CLICKS = [
  ['[data-x]', (b, e) => { e.preventDefault(); $('dlg').close(); }],
  ['[data-pf]', b => setView(b.dataset.pf, b.dataset.v)],
  ['[data-edit]', b => openEdit(b.dataset.edit)],
  ['[data-open]', b => goBook(b.dataset.open, b.dataset.at === undefined ? undefined : +b.dataset.at)],
  ['[data-add]', () => chooseFile('file')],
  ['[data-tag]', b => { S.tag = b.dataset.tag; drawLibrary(); }],
  ['[data-home],#back', goShelf],
  ['[data-pn]', b => setPanel(S.panel === b.dataset.pn ? '' : b.dataset.pn)],
  ['[data-ch]', b => toggleTab(+b.dataset.ch, b)],
  ['[data-j]', b => { jump(+b.dataset.j, 1); if (S.panel && innerWidth < WIDE) setPanel(''); }],
  ['[data-um]', b => { toggleMark(+b.dataset.um); drawPanel(); }],
  ['[data-turn]', b => turn(+b.dataset.turn)],
  ['[data-av]', b => changeFace(+b.dataset.av)],
  ['#acBtn,[data-account]', () => openAccount(shelfSwapped)],
  ['#dsBtn', openDesign], ['#fdBtn', toggleSearch], ['#deep', deepSearch],
  ['#backup', backup], ['#restore', () => chooseFile('jfile')], ['#exp', exportHtml],
  ['[data-act]', b => { const i = +$('act').dataset.i; if (b.dataset.act === 'mark') { toggleMark(i); if (S.panel === 'toc') drawPanel(); } else copyLine(i); $('act').remove(); }],
];
document.addEventListener('click', e => {
  if (e.target === $('dlg')) return $('dlg').close(); // 창 바깥
  for (const [sel, run] of CLICKS) { const b = e.target.closest(sel); if (b) return run(b, e); }
  if (S.cur) clickLine(e);
});
// 대사를 누르면 책갈피·복사 단추가 뜬다. 폰에서 쪽 넘기는 디자인이면 양옆은 쪽 넘기기.
function clickLine(e) {
  const shown = $('act')?.dataset.i, line = e.target.closest('#log .m'); $('act')?.remove(); if (swiped) return;
  const phonePage = paged() && innerWidth < PHONE && e.target.closest('.book'), side = e.clientX / innerWidth;
  if (phonePage && (!line || side < .24 || side > .76)) return turn(side < .5 ? -1 : 1);
  if (!line || line.dataset.i === shown || e.target.closest('a') || String(getSelection())) return;
  const a = document.createElement('div'); a.id = 'act'; a.dataset.i = line.dataset.i;
  a.innerHTML = `<button data-act="mark">${S.cur.m.marks.some(k => k.i === +line.dataset.i) ? '책갈피 빼기' : '책갈피'}</button><button data-act="copy">복사</button>`;
  a.style.cssText = `left:${Math.max(8, Math.min(innerWidth - 190, e.clientX - 80))}px;top:${Math.max(60, e.clientY - 62)}px`; $('read').append(a);
}

/* 밀기·휠·글쇠로 쪽 넘기기 */
let startX = 0, startY = 0, swiped = false, lastWheel = 0;
const log = $('log'), busy = e => e.target.closest('input') || String(getSelection());
log.addEventListener('touchstart', e => { [startX, startY] = [e.touches[0].clientX, e.touches[0].clientY]; swiped = false; }, { passive: true });
log.addEventListener('touchend', e => {
  if (!paged() || busy(e)) return; const dx = e.changedTouches[0].clientX - startX, dy = e.changedTouches[0].clientY - startY;
  if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.4) { swiped = true; setTimeout(() => { swiped = false; }, 350); turn(dx < 0 ? 1 : -1); }
}, { passive: true });
log.addEventListener('wheel', e => {
  if (!paged() || e.ctrlKey) return; const now = Date.now(), d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  if (now - lastWheel < 420 || Math.abs(d) < 12) return; lastWheel = now; turn(d > 0 ? 1 : -1);
}, { passive: true });
addEventListener('keydown', e => {
  if ($('dlg').open || !S.cur) return;
  if (e.key === 'Escape' && S.panel) return setPanel('');
  if (!paged() || e.target.closest('input,select,textarea,#pn')) return;
  const d = ['ArrowRight', 'PageDown'].includes(e.key) || (e.key === ' ' && !e.target.closest('button')) ? 1 : ['ArrowLeft', 'PageUp'].includes(e.key) ? -1 : 0;
  if (d) { e.preventDefault(); turn(d); }
});

/* 입력칸 */
const TYPING = {
  q: t => { S.q = t.value; $('found').hidden = true; drawLibrary(); },
  fq: find,
  pgr: t => gotoPage(+t.value),
  rfs: t => { setPref('fs', +t.value); $('read').style.setProperty('--fs', t.value + 'px'); },
};
document.addEventListener('input', e => TYPING[e.target.id]?.(e.target));
document.addEventListener('change', e => { if (e.target.id === 'rfs') drawReader(); else if (e.target.dataset.f) changeCast(e.target); });
$('q').addEventListener('keydown', e => { if (e.key === 'Enter') deepSearch(); });
$('file').onchange = e => addFiles(e.target.files, added);
$('jfile').onchange = e => e.target.files[0] && restore(e.target.files[0], drawLibrary);
$('ifile').onchange = e => e.target.files[0] && imagePicked(e.target.files[0]);

/* 끌어다 놓기 */
let depth = 0; const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files') && screen() !== 'gate', dropping = on => document.body.classList.toggle('drop', on);
addEventListener('dragenter', e => { if (hasFiles(e)) { depth++; dropping(true); } });
addEventListener('dragleave', e => { if (hasFiles(e) && --depth <= 0) { depth = 0; dropping(false); } });
addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('drop', e => {
  if (!hasFiles(e)) return; e.preventDefault(); depth = 0; dropping(false); const f = [...e.dataTransfer.files];
  if (f.length === 1 && /\.json$/i.test(f[0].name)) restore(f[0], drawLibrary); else addFiles(f, added);
});

/* 창 크기나 글꼴이 바뀌면 쪽을 다시 나눈다 */
let later, w0 = innerWidth, h0 = innerHeight;
const repage = () => { clearTimeout(later); later = setTimeout(() => { if (S.cur && paged() && !document.activeElement?.closest('#pn input')) drawReader(); }, 180); };
addEventListener('resize', () => { if (innerWidth !== w0 || Math.abs(innerHeight - h0) > 120) { h0 = innerHeight; repage(); } w0 = innerWidth; });
document.fonts?.addEventListener?.('loadingdone', repage);
addEventListener('scroll', onScroll, { passive: true });
addEventListener('hashchange', route);

/* ── 시작 ── */
onSync({
  status() { drawAccount(); drawAccountDialog(); },
  shelf(dropped) { if (dropped.includes(S.cur?.m.id)) { toast('다른 기기에서 버린 책이에요.'); return goShelf(); } if (screen() === 'lib') drawLibrary(); },
});
for (const k of ['lib', 'read']) if (!Object.hasOwn(DESIGNS, pref[k])) setPref(k, 'a'); // 없어진 디자인을 골라 둔 사람
await start();
route();
