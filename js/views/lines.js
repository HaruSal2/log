// 로그 한 줄 한 줄을 HTML 로. 모든 디자인이 같은 뼈대를 쓰고 모양은 css 가 정한다.
// 쪽을 넘기는 디자인(회지)만 말하는 사람을 줄 앞에 세운다.
import { esc, safeImg, speakerColors } from '../core/util.js';
import { hexOf, txt } from '../core/parser.js';
import { S, pref } from '../data/state.js';
import { nameOf, short } from '../data/books.js';
import { DESIGNS } from '../designs/index.js';

const isMain = t => S.cur.m.chans.length === 1 || S.cur.m.chans[t] === '메인';
export const visible = m => !S.cur.off.has(m.t) && !(m.s >= 0 && S.cur.m.chars[m.s]?.h) && (pref.dice || m.k !== 'roll');
const only = s => /^[(（][^()（）]*[)）]$/.test(s);

// 글 한 덩이 → HTML. 괄호 안(행동·속마음)은 흐리게.
function inline(x, paren) {
  const p = s => paren ? s.replace(/\([^()]*\)|（[^（）]*）/g, z => `<span class="pa">${z}</span>`) : s;
  if (typeof x === 'string') return p(esc(x));
  return x.map(s => {
    let h = p(esc(s.x));
    if (s.d) h = `<span class="dc" title="${esc(s.d)}">${h}</span>`; if (s.b) h = `<b>${h}</b>`; if (s.i) h = `<em>${h}</em>`; if (s.s) h = `<s>${h}</s>`;
    if (s.u && /^https?:/.test(s.u)) h = `<a href="${esc(s.u)}" target="_blank" rel="noopener">${h}</a>`;
    return h;
  }).join('');
}
const GOOD = { c: 'crit', s: 'ok', f: 'no', x: 'fum' };
const rollHtml = (r, told) => `<span class="ro ${GOOD[r.j] || ''}">${r.l && !told ? `<span class="l">${esc(r.l)}</span>` : ''}${r.v !== null ? `<b class="v">${esc(r.v)}</b>` : ''}<span class="tg">${r.tg ? '목표 ' + esc(r.tg) : esc(r.f)}</span>${r.r ? `<span class="j">${esc(r.r)}</span>` : ''}</span>`;

// 회지 모양의 대사: 줄마다 문단 하나. 통째로 괄호인 줄(행동·속마음)은 흐리게
const spoken = x => typeof x !== 'string' ? `<p>${inline(x, 1)}</p>` : x.split('\n').map(l => l.trim()).filter(Boolean).map(l => `<p${only(l) ? ' class="th"' : ''}>${inline(l, !only(l))}</p>`).join('');
// 줄 앞에 세울 이름. 여섯 글자까지는 그대로, 더 길면 이름만
const lead = n => { const s = n.replace(/\(.*?\)/g, '').trim() || n; return [...(s.length > 6 ? s.split(' ').pop() : s)].slice(0, 6).join(''); };

export function rows(from = 0, to = Infinity, design = pref.read) {
  const { m: M, b } = S.cur, book = DESIGNS[design].paged, marks = new Set(M.marks.map(x => x.i)), out = []; let pv = null;
  for (let i = from; i < Math.min(to, b.msgs.length); i++) {
    const m = b.msgs[i]; if (!visible(m)) continue;
    const c = m.s >= 0 ? M.chars[m.s] : null, sub = !isMain(m.t), nar = m.k === 'nar' || (m.k === 'say' && c?.r === 'nar' && !sub);
    const kind = nar ? 'nar' : m.k === 'whis' ? 'say' : m.k, same = pv && pv.kind === kind && pv.s === m.s && pv.t === m.t;
    const cls = [marks.has(i) && 'mk', sub && 'sub', m.s >= 0 && 's' + m.s, !same && 'f'].filter(Boolean).join(' ');
    const put = (k, h) => out.push(`<div class="m ${k} ${cls}" data-i="${i}">${h}</div>`);
    const chip = sub && pv?.t !== m.t ? `<span class="ch">${esc(M.chans[m.t])}</span>` : '';
    if (kind === 'hd') { if (i === 0 && m.x === M.title) { if (book) put('tt', `<h2>${esc(m.x)}</h2>`); } else put('hd', `<h2>${esc(m.x)}</h2>`); }
    else if (kind === 'gap') { if (pv && pv.kind !== 'hd') put('gap', ''); }
    else if (kind === 'card' || kind === 'note') put(kind, `<p>${inline(m.x)}</p>`);
    else if (kind === 'stat') put('stat', `<b>${esc(m.a[0])}</b> ${esc(m.a[1])} ${esc(m.a[2])} → <b>${esc(m.a[3])}</b>`);
    else if (kind === 'roll') put('roll', `<span class="nm"><span>${esc(c ? nameOf(c) : '')}</span><span class="sn">${esc(c ? short(nameOf(c)) : '')}</span></span><div class="rs">${m.d.map(r => rollHtml(r, pv?.kind === 'note' && r.l && pv.x === r.l + ' 판정')).join('')}</div>`);
    else if (nar) put('nar', `${chip}<p>${inline(m.x)}</p>`);
    else {
      const nm = nameOf(c), t = txt(m.x).trim(), w = m.k === 'whis' ? ' whis' : '';
      if (book) put('say' + w, `${!same ? `<b class="who" title="${esc(nm)}">${esc(lead(nm))}</b>` : ''}${chip}${spoken(m.x)}`);
      else put(`say${c.r === 'me' ? ' me' : ''}${only(t) ? ' th' : ''}${w}`, `${!same ? `<span class="av">${safeImg(c.img) ? '' : esc(short(nm))}</span><span class="nm"><span title="${esc(nm)}">${esc(nm)}</span><span class="sn">${esc(short(nm))}</span></span>` : ''}${chip}<p>${inline(m.x, 1)}</p>`);
    }
    pv = { kind, s: m.s, t: m.t, x: kind === 'note' ? txt(m.x).trim() : '' };
  }
  return out;
}
// 이름 칸 너비(--nw)는 이 책에서 가장 긴 이름에 맞춘다
const nameWidth = () => Math.min(5.8, Math.max(3.4, ...S.cur.m.chars.filter(c => c.r !== 'nar' && !c.h).map(c => [...lead(nameOf(c))].length * .88 + .9)));
export const speakerCss = () => `#read{--nw:${nameWidth().toFixed(2)}em}` + S.cur.m.chars.map((c, i) => { const k = speakerColors(hexOf(c.c) || '#555555'), im = safeImg(c.img); return `.s${i}{--c:${k.c};--a:${k.a};--h:${hexOf(c.c) || '#999999'}}${im ? `.s${i} .av{background-image:url("${im}")}` : ''}`; }).join('');
export const chapters = () => S.cur.b.msgs.map((m, i) => [m, i]).filter(([m, i]) => m.k === 'hd' && !(i === 0 && m.x === S.cur.m.title));
export const chapterOf = i => { let h = ''; for (const [m, k] of chapters()) if (k <= i) h = m.x; return h; };
