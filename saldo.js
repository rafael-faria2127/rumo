/* Liga a meta de patrimônio ao saldo do dia do app financeiro. */
let saldoInfo = { estado: '' }, buscandoSaldo = false;
const metaPatrimonio = () => db && db.metas.find(m => m.tipo === 'dinheiro' && !m.feita && /patrim/.test(norm(m.titulo)));
const temSaldoLocal = () => !!localStorage.getItem('meufinanceiro');
const ligadaSaldo = m => !m.semSaldo && (m.lancs || []).some(l => l.id.startsWith('saldo-'));
async function cofresSaldo() {
  let local = null, nuvem = null;
  try { local = JSON.parse(localStorage.getItem('meufinanceiro')); } catch (e) { }
  try {
    if (typeof user !== 'undefined' && user) { const s = await fb.firestore().collection('usuarios').doc(user.uid).collection('partes').doc('financeiro').get(); if (s.exists) nuvem = s.data(); }
  } catch (e) { }
  const a = local && local.enc ? { cofre: local, de: 'deste aparelho' } : null;
  const b = nuvem && nuvem.enc ? { cofre: nuvem, de: 'da sua conta Google' } : null;
  /* se o Saldo daqui já sincroniza, a nuvem é a cópia mais nova; se não, vale a do aparelho */
  return (localStorage.getItem('meufinanceiro_base') ? [b, a] : [a, b]).filter(Boolean);
}
const calcularSaldo = (cofre, senha) => new Promise(ok => {
  const w = new Worker('saldo-worker.js'), fim = r => { clearTimeout(t); w.terminate(); ok(r); };
  const t = setTimeout(() => fim({ erro: 'conta' }), 30000);
  w.onmessage = e => fim(e.data); w.onerror = () => fim({ erro: 'conta' });
  w.postMessage({ cofre, senha });
});
/* a senha do Saldo fica só neste aparelho, cifrada com a senha do Rumo */
async function senhaGuardada() { try { return (await abrirCofre(JSON.parse(localStorage.getItem('rumo_saldo')), key)).p; } catch (e) { return ''; } }
/* guarda um registro por dia; depois de 60 dias, só o último de cada mês */
function registrarSaldo(m, v) {
  const h = hoje(), id = 'saldo-' + h, ls = lancs(m), ult = ls[ls.length - 1];
  if (ult && ult.id === id && ult.v === v) return false;
  let novos = [...(m.lancs || []).filter(l => l.id !== id), { id, data: h, v, saldo: true, nota: 'saldo do app financeiro' }];
  const limite = hoje(new Date(Date.now() - 60 * 864e5)), fimMes = new Map();
  novos.filter(l => l.id.startsWith('saldo-') && l.data < limite).forEach(l => { const k = l.data.slice(0, 7); if (!fimMes.has(k) || fimMes.get(k) < l.data) fimMes.set(k, l.data); });
  m.lancs = novos.filter(l => !l.id.startsWith('saldo-') || l.data >= limite || fimMes.get(l.data.slice(0, 7)) === l.data);
  return true;
}
async function ligarSaldo(manual, senhaNova) {
  if (locked || buscandoSaldo) return false;
  let m = metaPatrimonio();
  if (!m || m.semSaldo) return false;
  buscandoSaldo = true;
  let mudou = false, estado = 'semdados', valor, de;
  try {
    const cofres = await cofresSaldo();
    const senhas = [...new Set([senhaNova, locked ? '' : await senhaGuardada(), secret].filter(Boolean))];
    busca: for (const c of cofres) for (const s of senhas) {
      const r = await calcularSaldo(c.cofre, s);
      if (locked) return false;
      if (r.erro) { estado = r.erro; continue; }
      estado = 'ok'; valor = r.v; de = c.de;
      if (s !== secret) localStorage.setItem('rumo_saldo', JSON.stringify(await lacrar({ p: s })));
      break busca;
    }
    if (locked) return false;
    saldoInfo = { estado, valor, de, em: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) };
    m = metaPatrimonio();
    if (estado === 'ok' && m && !m.semSaldo && registrarSaldo(m, valor)) { m.t = (m.t || 0) + 1; mudou = true; }
  } finally { buscandoSaldo = false; }
  if (mudou) await salvar(manual ? 'Patrimônio atualizado pelo saldo.' : '');
  else if (!$('#dlg').open && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) { render(); if (manual) aviso(estado === 'ok' ? 'O saldo já está em dia.' : MSG_SALDO[estado]); }
  return estado === 'ok';
}
const MSG_SALDO = { senha: 'A senha do app financeiro é outra. Toque em Informar senha.', semdados: 'Não achei o app financeiro neste aparelho. Entre com o Google em Ajustes ou abra o Saldo aqui.', conta: 'Não consegui ler o saldo agora. Tente com internet.' };
function caixaSaldo(m) {
  if (m.semSaldo) return `<section class="card"><h2>Saldo do app financeiro</h2><p class="small mute">Desligado. O patrimônio segue os registros que você fizer.</p><div class="acts"><button class="pri" data-a="saldoLigar" data-id="${m.id}">Ligar</button></div></section>`;
  const s = saldoInfo;
  return `<section class="card"><h2>Saldo do app financeiro</h2>${s.estado === 'ok' ? `<div class="big">${aberto ? rs(s.valor) : FECHADO}</div><p class="small mute">Saldo de hoje, ${esc(s.de)}, lido às ${esc(s.em)}. Ele vale como o seu patrimônio líquido e é conferido toda vez que você abre o app.</p>` : `<p class="small">${s.estado ? MSG_SALDO[s.estado] : 'Lendo o saldo…'}</p>`}<div class="acts">${botaoSaldo()}${s.estado === 'senha' ? `<button class="pri" data-a="saldoSenha">Informar senha</button>` : ''}<button data-a="saldoAgora">Atualizar agora</button><button data-a="saldoDesligar" data-id="${m.id}">Desligar</button></div></section>`;
}
function pedirSenhaSaldo() {
  janela('Senha do app financeiro', `<p class="small mute">É a senha do Saldo. Ela fica guardada só neste aparelho, cifrada, e é usada apenas para ler o saldo.</p>${campo('Senha', 'p', '', 'type="password" required autocomplete="off"')}`, async v => {
    const ok = await ligarSaldo(false, v.p);
    if (!ok) { aviso('Não abriu com essa senha.'); return false; }
  }, 'Ligar');
}
addEventListener('visibilitychange', () => { if (!document.hidden && !locked) ligarSaldo(); });
