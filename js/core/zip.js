// 내용 ↔ 올릴 바이트. 첫 글자는 압축했는지(1) 아닌지(0)
const through = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
export async function zip(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj)), gz = typeof CompressionStream !== 'undefined', body = gz ? await through(raw, new CompressionStream('gzip')) : raw;
  const out = new Uint8Array(body.length + 1); out[0] = gz ? 1 : 0; out.set(body, 1); return out;
}
export async function unzip(bytes) {
  const body = bytes.subarray(1); return JSON.parse(new TextDecoder().decode(bytes[0] ? await through(body, new DecompressionStream('gzip')) : body));
}
