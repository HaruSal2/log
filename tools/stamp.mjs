// 파일 주소에 버전(?v=커밋)을 붙인다. 업데이트 직후 브라우저에 남은 옛 파일과 섞이지 않게 하려는 것. 배포할 복사본에만 쓴다.
//   node tools/stamp.mjs 버전 폴더
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const [ver, root] = process.argv.slice(2);
if (!/^[0-9a-z]{4,40}$/.test(ver || '') || !root) { console.error('쓰는 법: node tools/stamp.mjs 버전 폴더'); process.exit(1); }
const ls = (d, ext) => readdirSync(join(root, d), { recursive: true }).filter(f => f.endsWith(ext)).map(f => join(root, d, f));
const html = [join(root, 'index.html')], js = ls('js', '.js'), css = ls('css', '.css');
const HTML = /((?:src|href)=")((?!https?:|\/\/)[^"?#]+\.(?:js|css))(")/g;
const JS = /((?:\bfrom\s*|\bimport\s*\(?\s*)['"])(\.{1,2}\/[^'"?]+\.js)(['"])/g;
const CSS = /(url\(['"]?)(\.{1,2}\/[^'")?]+)(['"]?\))/g;
let n = 0;
for (const [files, re] of [[html, HTML], [js, JS], [css, CSS]]) for (const p of files) {
  const a = readFileSync(p, 'utf8'), b = a.replace(re, (m, x, u, y) => { n++; return `${x}${u}?v=${ver}${y}`; });
  if (b !== a) writeFileSync(p, b);
}
// 하나라도 빠지면 같은 파일이 두 번 불려서 화면이 깨지므로, 남은 게 있으면 배포를 멈춘다
const left = [];
for (const p of html) for (const m of readFileSync(p, 'utf8').matchAll(HTML)) left.push(`${p}: ${m[2]}`);
for (const p of js) for (const m of readFileSync(p, 'utf8').matchAll(/['"`](\.{1,2}\/[^'"`]*\.js)['"`]/g)) left.push(`${p}: ${m[1]}`);
if (left.length || n < 40) { console.error(`버전 표시가 빠진 곳 (붙인 수 ${n}):`, left); process.exit(1); }
console.log(`버전 ${ver}: ${n}곳에 붙임`);
