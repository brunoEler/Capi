// Web Push sem biblioteca: assinatura VAPID (RFC 8292) e cifra aes128gcm (RFC 8291), so com Web Crypto.
const te = new TextEncoder(), C = globalThis.crypto.subtle;
export const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const junta = (...l) => { const r = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { r.set(x, i); i += x.length; } return r; };
const hkdf = async (sal, chave, info, n) => new Uint8Array(await C.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, await C.importKey('raw', chave, 'HKDF', false, ['deriveBits']), n * 8));

export async function gerarChaves() {
  const k = await C.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { publica: b64(await C.exportKey('raw', k.publicKey)), privada: await C.exportKey('jwk', k.privateKey) };
}
export async function cifrar(ap, texto) {
  const deles = un64(ap.p256dh), par = await C.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), meu = new Uint8Array(await C.exportKey('raw', par.publicKey));
  const comum = new Uint8Array(await C.deriveBits({ name: 'ECDH', public: await C.importKey('raw', deles, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, par.privateKey, 256));
  const ikm = await hkdf(un64(ap.auth), comum, junta(te.encode('WebPush: info\0'), deles, meu), 32), sal = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sal, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(sal, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const corpo = new Uint8Array(await C.encrypt({ name: 'AES-GCM', iv: nonce }, await C.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), junta(te.encode(texto), new Uint8Array([2]))));
  return junta(sal, new Uint8Array([0, 0, 16, 0, meu.length]), meu, corpo);
}
export async function assinar(endpoint, chaves, contato) {
  const p = o => b64(te.encode(JSON.stringify(o))), t = p({ typ: 'JWT', alg: 'ES256' }) + '.' + p({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: contato });
  const k = await C.importKey('jwk', chaves.privada, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `vapid t=${t}.${b64(await C.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(t)))}, k=${chaves.publica}`;
}
export async function enviar(ap, texto, chaves, contato) {
  const r = await fetch(ap.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000), body: await cifrar(ap, texto), headers: { Authorization: await assinar(ap.endpoint, chaves, contato), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '43200', Urgency: 'high' } });
  return { status: r.status, motivo: r.ok ? '' : (await r.text()).slice(0, 200) };
}
