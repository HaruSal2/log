// 로그 파일을 읽어 책장에 꽂는 창
import { $, esc, num, toast } from '../core/util.js';
import { Book, parseLog } from '../core/parser.js';
import { S } from '../data/state.js';
import { addBody, save } from '../data/storage.js';
import { makeMeta } from '../data/books.js';
import { splitTags, suggestions } from './fields.js';

// UTF-8 이 아니면 깨진 글자가 가장 적은 쪽으로 읽는다
async function readText(f) {
  const buf = await f.arrayBuffer(); try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch {}
  const bad = s => (s.match(/\ufffd/g) || []).length;
  return ['euc-kr', 'shift_jis', 'utf-16le', 'utf-8'].map(e => new TextDecoder(e).decode(buf)).sort((a, b) => bad(a) - bad(b))[0];
}
// 여러 로그를 차례로 이어 한 권으로. 인물과 탭 번호를 새로 맞춘다.
function join(ps) {
  const b = new Book(ps[0].book.src); b.ava = {};
  ps.forEach((p, i) => {
    const q = p.book, ch = q.chans.map(c => b.chan(c));
    const sp = q.spk.map((n, j) => { const k = b.who(n); for (const c in q.col[j]) b.col[k][c] = (b.col[k][c] || 0) + q.col[j][c]; return k; });
    Object.assign(b.ava, q.ava); if (i && q.msgs[0]?.k !== 'hd') b.msgs.push({ t: ch[0] || 0, k: 'hd', x: p.title });
    for (const m of q.msgs) b.msgs.push({ ...m, t: ch[m.t], ...(m.s >= 0 ? { s: sp[m.s] } : {}) });
  });
  return { ...ps[0], book: b };
}
async function parseAll(files) {
  const out = [];
  for (const f of files) try { const r = parseLog(await readText(f), f.name); out.push(r.book.msgs.length ? r : { bad: f.name }); } catch { out.push({ bad: f.name }); }
  return out;
}
const formHtml = (all, ok) => `<form><h2>책장에 꽂기</h2>${all.map(p => p.bad
  ? `<div class="pf"><b>${esc(p.bad)}</b><small>대사를 찾지 못했어요. 로그 HTML이 맞는지 확인해 주세요.</small></div>`
  : `<div class="pf"><label>제목<input class="fi" id="ti${ok.indexOf(p)}" value="${esc(p.title)}"></label><small>${esc(p.book.src)}, ${num(p.book.msgs.length)}줄, 인물 ${p.book.spk.length}명</small></div>`).join('')}
  ${ok.length > 1 ? '<label class="ck2"><input type="checkbox" id="join">순서대로 이어 붙여 한 권으로 만들기</label>' : ''}
  ${ok.length ? `<div class="two2"><label>시리즈<input class="fi" id="iser" list="ser" placeholder="같은 이름끼리 모여요"></label><label>룰<input class="fi" id="irul" list="rul"></label><label>플레이한 날<input class="fi" id="idat" type="date" value="${esc(ok[0].date)}"></label><label>태그<input class="fi" id="itag" placeholder="쉼표로 나누기"></label></div>` : ''}${suggestions()}
  <div class="go"><button type="button" class="btn" data-x>취소</button>${ok.length ? '<button class="btn p" id="igo">꽂기</button>' : ''}</div></form>`;

// done(책 또는 null, 꽂은 권수)
export async function addFiles(files, done) {
  files = [...files].filter(f => /\.(html?|txt)$/i.test(f.name)).sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }));
  if (!files.length) return toast('HTML이나 TXT 로그 파일을 넣어 주세요.');
  toast('로그를 읽는 중이에요'); const all = await parseAll(files), ok = all.filter(p => !p.bad), d = $('dlg'); $('toast').hidden = true;
  d.innerHTML = formHtml(all, ok); if (!d.open) d.showModal();
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const go = $('igo'); if (!go || go.disabled) return; go.disabled = true; go.textContent = '꽂는 중';
    ok.forEach((p, i) => { p.title = $('ti' + i).value.trim() || p.title; });
    const list = $('join')?.checked ? [join(ok)] : ok, series = $('iser').value.trim(), before = series ? Math.max(0, ...S.logs.filter(m => m.series === series).map(m => m.no)) : 0; let last;
    try {
      for (const [i, p] of list.entries()) {
        const m = makeMeta(p, { series, no: series ? before + i + 1 : 0, rule: $('irul').value.trim(), date: (list.length === 1 && $('idat').value) || p.date || $('idat').value, tags: splitTags($('itag').value) });
        m.body = await addBody({ msgs: p.book.msgs }); await save(m, 1); S.logs.push(m); last = m;
      }
      d.close(); done(list.length === 1 ? last : null, list.length);
    } catch { go.disabled = false; go.textContent = '꽂기'; }
  };
}
