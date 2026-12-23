// 디자인 목록. 디자인 하나 = designs/이름.js + css/이름.css + 미리보기 img/lib-이름.jpg, img/read-이름.jpg
//   name   고르는 창에 보이는 이름
//   shelf  (거른 책들, 전체 책들) → 책장 HTML
//   side   (책, 목차 HTML, 책 정보 글) → 읽는 화면 옆 칸 HTML (없으면 빈칸)
//   paged  true 면 쪽을 넘겨 읽는다
import a from './a.js';
import b from './b.js';
import c from './c.js';
import d from './d.js';
export const DESIGNS = { a, b, c, d };
