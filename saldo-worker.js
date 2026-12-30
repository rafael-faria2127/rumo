/* Roda separado do app: abre os dados do app financeiro (Saldo), só para ler, e calcula o saldo de hoje
   com as mesmas contas dele (../financeiro/core.js). Nada é alterado lá. */
importScripts('../financeiro/core.js');
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function abrir(o, senha) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']);
  const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(o.salt), iterations: 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  let d = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, k, unb64(o.data)));
  if (o.z) d = new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return JSON.parse(new TextDecoder().decode(d));
}
onmessage = async e => {
  let dados;
  try { dados = await abrir(e.data.cofre, e.data.senha); } catch (x) { return postMessage({ erro: 'senha' }); }
  try {
    const db = Object.assign(blank(), dados);
    applyDue(db); /* o Saldo faz o mesmo ao abrir; aqui é só na memória */
    const v = balance(db, today(), null, events(db));
    postMessage(Number.isFinite(v) ? { v: Math.round(v) / 100 } : { erro: 'conta' });
  } catch (x) { postMessage({ erro: 'conta' }); }
};
