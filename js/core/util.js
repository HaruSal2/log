// 여러 화면에서 같이 쓰는 작은 도구들
export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const num = n => Number(n || 0).toLocaleString('ko-KR');
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const hash = s => [...String(s)].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7);

// 이 브라우저에만 남기는 가벼운 기억 (보기 설정, 읽던 자리)
export const ls = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('shelf:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('shelf:' + k, JSON.stringify(v)); } catch {} },
};

let timer;
export function toast(s) {
  const t = $('toast'); t.textContent = s; t.hidden = false;
  clearTimeout(timer); timer = setTimeout(() => { t.hidden = true; }, 3600);
}

// ── 색: 로그에 적힌 인물 색을 바탕에 맞춰 읽히는 색으로 바꾼다
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = a => { const f = a.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
function fit(h, bg, to) { let a = rgb(h), n = 0; while (contrast(a, bg) < 4.8 && n++ < 60) a = a.map((v, i) => Math.round(v + (to[i] - v) * .06)); return `rgb(${a})`; }
export const isGray = h => { const a = rgb(h); return Math.max(...a) - Math.min(...a) < 22; };
export function speakerColors(h) {
  return {
    c: `light-dark(${fit(h, [240, 242, 245], [0, 0, 0])},${fit(h, [40, 44, 58], [255, 255, 255])})`, // 이름
    a: fit(h, [255, 255, 255], [0, 0, 0]),                                                          // 흰 글씨가 올라가는 얼굴 칸
  };
}

// ── 그림
export const toData = b => new Promise((y, n) => { const r = new FileReader(); r.onload = () => y(r.result); r.onerror = n; r.readAsDataURL(b); });
export const shrink = (file, w, h) => new Promise((y, n) => {
  const u = URL.createObjectURL(file), i = new Image();
  i.onload = () => {
    const k = h ? Math.max(w / i.width, h / i.height) : Math.min(1, w / Math.max(i.width, i.height));
    const c = document.createElement('canvas'); c.width = h ? w : Math.round(i.width * k); c.height = h || Math.round(i.height * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(i, (c.width - i.width * k) / 2, (c.height - i.height * k) * .3, i.width * k, i.height * k);
    URL.revokeObjectURL(u); y(c.toDataURL('image/jpeg', .86));
  };
  i.onerror = n; i.src = u;
});
export const safeImg = r => !r ? '' : /^data:image\/(png|jpeg|webp|gif);base64,[\w+/=]+$/.test(r) || /^https:\/\/[^\s"'()<>\\]+$/.test(r) || /^img\/\d\.jpg$/.test(r) ? r : '';
