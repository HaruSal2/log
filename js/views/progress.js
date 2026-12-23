// 읽던 자리 기억. 로그인했으면 계정에도 남아 다른 기기에서 이어 읽는다
import { ls } from '../core/util.js';
import { txt } from '../core/parser.js';
import { S } from '../data/state.js';
import { movedOn } from '../data/sync.js';
import { chapterOf } from './lines.js';

export function remember(i) {
  const { m, b } = S.cur; S.cur.at = i; if (m.id === 'sample') return; if (m.shared) return ls.set('pos:' + m.id, { i, n: b.msgs.length });
  let q = '';
  for (let k = i; k < Math.min(i + 12, b.msgs.length) && !q; k++) { const x = b.msgs[k]; if (x.k === 'say' && m.chars[x.s]?.r !== 'nar') { const t = txt(x.x).replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').trim(); if (t.replace(/[^\p{L}\p{N}]/gu, '').length > 7) q = t.length > 40 ? t.slice(0, 40).replace(/\s\S*$/, '') + '…' : t; } }
  ls.set('pos:' + m.id, { i, n: b.msgs.length, q, h: chapterOf(i), at: Date.now() }); movedOn();
}
