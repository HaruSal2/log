// 공유할 내용 추리기 ↔ 받은 내용을 책으로 만들기. 화면도 서버도 모른다.
import { safeImg, ls } from '../core/util.js';
import { fixMeta } from './books.js';

// 올릴 것만 추린다: 고른 탭의 줄만. 숨긴 인물은 대사·수치 변화·이름까지 뺀다. 책갈피와 태그는 넣지 않는다.
export function pack(m, b, tabs, design) {
  const hidden = new Set(m.chars.filter(c => c.h).flatMap(c => [c.n, c.a].filter(Boolean)));
  const lines = b.msgs.filter(x => tabs.includes(x.t) && !m.chars[x.s]?.h && !(x.k === 'stat' && hidden.has(x.a[0])));
  const cast = m.chars.map((c, i) => i).filter(i => lines.some(x => x.s === i)); // 남은 줄에 나오는 인물만
  const msgs = lines.map(x => ({ ...x, t: tabs.indexOf(x.t), ...(x.s >= 0 ? { s: cast.indexOf(x.s) } : {}) }));
  const chars = cast.map(i => { const { n, a, c, r, img, cnt } = m.chars[i]; return { n: a || n, a: '', c, r, img, h: 0, cnt }; });
  const { title, series, no, rule, date, memo, cover, cv } = m;
  return { v: 1, d: design, m: { title, series, no, rule, date, memo, cover, cv, ex: '', count: msgs.length, chans: tabs.map(t => m.chans[t]), chars }, b: { msgs } };
}

// 받은 내용은 남이 만든 것이므로 그림 주소를 다시 확인한다
export function toBook(id, x) {
  const m = fixMeta({ ...x.m, id: 's-' + id }); m.cover = safeImg(m.cover); for (const c of m.chars) c.img = safeImg(c.img);
  return { ...m, shared: true, sample: { msgs: x.b.msgs }, marks: ls.get('marks:s-' + id, []), design: x.d };
}
