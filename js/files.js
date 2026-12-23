// 파일로 내보내기, 책장 백업과 되돌리기
import { esc, toData, toast } from './core/util.js';
import { S, pref } from './data/state.js';
import { addBody, bodyOf, save } from './data/storage.js';
import { cleanMeta, excerpt, photo } from './data/books.js';
import { DESIGNS } from './designs/index.js';
import { rows, speakerCss } from './views/lines.js';
import { infoText } from './views/reader.js';

const APP = 'log-shelf'; // 백업 파일을 알아보는 이름. 바꾸면 예전 백업을 못 읽는다.
function download(name, data) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = name.replace(/[\\/:*?"<>|]/g, ' ').trim(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000);
}
const inlined = async u => u.startsWith('img/') ? toData(await (await fetch(u)).blob()).catch(() => '') : u;

// 지금 디자인 그대로, 혼자서도 열리는 HTML 한 파일
export async function exportHtml() {
  const m = S.cur.m, d = pref.read, D = DESIGNS[d];
  const css = (await Promise.all(['css/base.css', `css/${d}.css`].map(u => fetch(u).then(r => r.text())))).join('\n');
  const side = D.side ? `<div id="side">${D.side(m, '', infoText(m), await inlined(photo(m)))}</div>` : '', fonts = [...document.querySelectorAll('link[data-font]')].map(l => `<link rel="stylesheet" href="${esc(l.href)}">`).join('');
  download(m.title + '.html', `<!DOCTYPE html><html lang="ko" data-d="${d}" data-v="read" data-g="${pref.ground}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.title)}</title>${fonts}<style>${css}${speakerCss()}</style></head><body><article id="read" class="${d}" style="--fs:${+pref.fs}px">${side}<div id="log" class="flat">${rows().join('')}</div></article></body></html>`);
}
export async function backup() {
  toast('백업 파일을 만드는 중이에요'); const logs = []; let lost = 0;
  for (const m of S.logs) try { const { dirty, bn, ...rest } = m; logs.push({ m: rest, b: await bodyOf(m) }); } catch { lost++; }
  const n = new Date(), p = x => String(x).padStart(2, 0);
  download(`TRPG 책장 백업 ${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}.json`, JSON.stringify({ app: APP, v: 1, logs }));
  if (lost) toast(`${lost}권은 본문을 불러오지 못해서 백업에서 빠졌어요.`);
}
// 이미 있는 책은 건너뛴다. done() 은 책이 늘어난 다음에.
export async function restore(file, done) {
  try {
    const j = JSON.parse(await file.text()); if (j.app !== APP) throw 0; let n = 0; toast('백업을 불러오는 중이에요');
    for (const { m, b } of j.logs) {
      if (S.logs.some(x => x.id === m.id) || !Array.isArray(b?.msgs)) continue;
      const c = cleanMeta({ ...m, bn: 0 }); if (!m.ex) c.ex = excerpt(b);
      c.body = await addBody({ msgs: b.msgs }); await save(c, 1); S.logs.push(c); n++;
    }
    done(); toast(n ? `${n}권을 되돌렸어요.` : '이미 모두 꽂혀 있어요.');
  } catch { toast('TRPG 책장의 백업 파일이 아니거나, 불러오다 멈췄어요.'); }
}
