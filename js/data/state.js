// 화면이 함께 보는 상태와, 이 브라우저에 기억하는 보기 설정. 저장·화면 코드는 여기 없다.
import { ls } from '../core/util.js';

// logs 책장의 책들, cur 지금 읽는 책 { m 책 정보, b 본문, off 숨긴 탭, at 읽는 줄 }, tag·q 책장 거르기, panel 열린 옆 판
export const S = { logs: [], cur: null, tag: '', q: '', panel: '' };

// lib 책장 디자인, read 읽는 화면 디자인 (designs/ 의 이름), ground 바탕, fs 글자 크기, dice 주사위 보이기
export const pref = { lib: 'a', read: 'a', ground: 'auto', fs: 17, dice: 1, ...ls.get('pref2', {}) };

// 공유받은 책은 보낸 사람의 디자인으로 열린다. 그동안 내가 고른 디자인(myRead)은 따로 기억해 둔다.
let myRead = pref.read;
export function setPref(k, v) {
  pref[k] = v;
  if (k === 'read' && !S.cur?.m.shared) myRead = v;
  ls.set('pref2', { ...pref, read: myRead });
}
export const borrowDesign = d => { pref.read = d; };
export const returnDesign = () => { pref.read = myRead; };
