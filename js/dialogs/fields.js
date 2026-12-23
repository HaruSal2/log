// 넣기 창과 책 정보 창이 같이 쓰는 입력칸 도구
import { $, esc, toast } from '../core/util.js';
import { S } from '../data/state.js';

const RULES = ['CoC 7판', 'CoC 6판', '인세인', '시노비가미', '마기카로기아', '더블크로스', 'D&D 5e', '피아스코', '던전월드'];
const options = a => [...new Set(a.filter(Boolean))].map(s => `<option value="${esc(s)}">`).join('');
// 시리즈·룰 칸에서 전에 쓴 이름을 골라 넣게 해 준다
export const suggestions = () => `<datalist id="ser">${options(S.logs.map(m => m.series))}</datalist><datalist id="rul">${options([...RULES, ...S.logs.map(m => m.rule)])}</datalist>`;
export const splitTags = s => [...new Set(s.split(/[,#，]/).map(t => t.trim()).filter(Boolean))];

// 그림 고르기. 파일 창은 index.html 의 #ifile 하나를 돌려 쓴다.
let onPick;
export const pickImage = f => { onPick = f; $('ifile').value = ''; $('ifile').click(); };
export const imagePicked = file => onPick?.(file).catch(() => toast('이 그림은 넣지 못했어요. JPG나 PNG로 해 주세요.'));
