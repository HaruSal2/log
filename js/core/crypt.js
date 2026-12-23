// 공유할 로그를 비밀번호로 잠그고 푼다. 잠금은 전부 이 브라우저 안에서 하고, 서버에는 암호문만 올라간다.
//   비밀번호 → PBKDF2(SHA-256, 60만 번) → AES-GCM 256
const ROUNDS = 600000, enc = new TextEncoder();
const through = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
async function keyOf(pw, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pw.normalize('NFC').trim()), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function lock(obj, pw) {
  const raw = enc.encode(JSON.stringify(obj)), gz = typeof CompressionStream !== 'undefined', body = gz ? await through(raw, new CompressionStream('gzip')) : raw;
  const plain = new Uint8Array(body.length + 1); plain[0] = gz ? 1 : 0; plain.set(body, 1); // 첫 글자: 압축했는지
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  return { salt, iv, data: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(pw, salt), plain)) };
}
// 비밀번호가 틀리면 null
export async function unlock({ salt, iv, data }, pw) {
  let p; try { p = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await keyOf(pw, salt), data)); } catch { return null; }
  const body = p.subarray(1); return JSON.parse(new TextDecoder().decode(p[0] ? await through(body, new DecompressionStream('gzip')) : body));
}
const pickFrom = (set, n) => { let s = ''; while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) if (b < 256 - 256 % set.length && s.length < n) s += set[b % set.length]; return s; };
export const newId = () => pickFrom('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', 20);
export const newPw = () => pickFrom('abcdefghjkmnpqrstuvwxyz23456789', 10);
