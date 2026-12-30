const KEY = 'rumo', BIO = 'rumo_digital';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rs = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = v => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const dataBR = s => s ? s.split('-').reverse().join('/') : '';
const lerNum = s => { s = String(s).replace(/[R$\s]/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); return s ? Number(s) : NaN; };
let db = null, key = null, salt = null, secret = '', locked = true, tela = 'inicio', aberta = null, filtro = 'Ativas', picking = 0;
window.onSaved = window.onOpen = window.onLock = () => { };

const P = { casa: 'M3 11l9-8 9 8M5 10v10h14V10', alvo: 'M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l9-9M17 3h4v4', ciclo: 'M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4M9 12l2 2 4-4', ajustes: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4M16 4v4M8 10v4M14 16v4', mais: 'M12 5v14M5 12h14', ideia: 'M9 18h6M10 21h4M12 3a6 6 0 0 1 3.5 11c-.6.5-.8 1-.9 2H9.4c-.1-1-.3-1.5-.9-2A6 6 0 0 1 12 3z', guia: 'M4 20V10M10 20V4M16 20v-7M22 20H2', volta: 'M15 5l-7 7 7 7', cadeado: 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3', olho: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', lua: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z', ok: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6', nao: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', x: 'M6 6l12 12M18 6L6 18', digital: 'M6 19c1-2 1-4 1-7a5 5 0 0 1 10 0c0 3 0 6-1 9M10 21c1-3 1-6 1-9a1 1 0 0 1 2 0c0 3 0 5-.5 7M4 15V12a8 8 0 0 1 13-6M20 10c.3 3 0 6-.5 8' };
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const anel = (p, rot) => `<svg class="ring" viewBox="0 0 100 100" role="img" aria-label="${rot}: ${Math.floor(p * 100)}%"><circle cx="50" cy="50" r="42" stroke="var(--line)"/><circle cx="50" cy="50" r="42" stroke="var(--pri)" stroke-dasharray="${p * 263.9} 263.9" transform="rotate(-90 50 50)" ${p ? '' : 'opacity="0"'}/><text x="50" y="57" text-anchor="middle">${Math.floor(p * 100)}%</text></svg>`;
const barra = p => `<div class="bar" role="progressbar" aria-valuenow="${Math.floor(p * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p * 100}%"></i></div>`;
let tt; const aviso = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2600); };

/* ---------- cofre ---------- */
async function makeKey(pass, s) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: s, iterations: 600000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function lacrar(o, k = key, s = salt) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const d = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(o))));
  return { enc: 1, salt: b64(s), iv: b64(iv), data: b64(d) };
}
const abrirCofre = async (o, k) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, k, unb64(o.data))));
let fila = Promise.resolve();
const gravar = () => fila = fila.then(async () => { if (db) localStorage.setItem(KEY, JSON.stringify(await lacrar(db))); }).catch(() => aviso('Não consegui salvar neste aparelho. Exporte um backup.'));
async function salvar(msg) { await gravar(); window.onSaved(); render(); if (msg) aviso(msg); }

async function entrarComSenha(pass) {
  const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
  const s = raw ? unb64(raw.salt) : crypto.getRandomValues(new Uint8Array(16));
  const k = await makeKey(pass, s);
  const data = raw ? await abrirCofre(raw, k) : vazio();
  salt = s; key = k; db = data; secret = pass; locked = false; visto = Date.now();
  if (!raw) await gravar();
  render(); window.onOpen(); atualizarFipe(); setTimeout(atualizarFipe, 6000); atualizarVivo(); atualizarIdade(); saldoInfo = { estado: '' }; setTimeout(ligarSaldo, 400);
}
/* oferece a digital logo depois de entrar com a senha */
async function oferecerDigital() {
  if (temDigital() || localStorage.getItem(BIO + '_nao') || location.protocol !== 'https:' && location.hostname !== 'localhost') return;
  if (!await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable?.().catch(() => false) || locked || $('#dlg').open) return;
  const d = $('#dlg');
  d.innerHTML = '<form><h2>Entrar com a digital?</h2><p class="small mute">Na próxima vez, é só tocar o dedo. Quem souber o PIN ou o desenho da tela do celular também consegue entrar.</p><div class="acts"><button type="button" class="pri" id="sim">Ativar digital</button><button type="button" id="nao">Agora não</button></div></form>';
  d.querySelector('#sim').onclick = () => { d.close(); ativarDigital(); };
  d.querySelector('#nao').onclick = () => { localStorage.setItem(BIO + '_nao', '1'); d.close(); };
  d.showModal();
}
function trancar() { aberto = false; locked = true; db = key = null; secret = ''; aberta = null; if ($('#dlg').open) $('#dlg').close(); $('#dlg').innerHTML = ''; window.onLock(); render(); }
let visto = Date.now();
const minutos = () => localStorage.getItem('rumo_min') === '5' ? 5 : 10, espera = () => minutos() * 6e4;
['pointerdown', 'keydown', 'scroll'].forEach(e => addEventListener(e, () => { if (!locked && Date.now() - visto > espera()) return trancar(); visto = Date.now(); }, { passive: true, capture: true }));
const conferir = () => { if (!locked && Date.now() - visto > espera() && Date.now() - picking > 12e4) trancar(); };
addEventListener('pagehide', () => { if (!locked && Date.now() - picking > 12e4) trancar(); });
setInterval(conferir, 20000); addEventListener('visibilitychange', conferir);

/* ---------- digital (WebAuthn PRF) ---------- */
const temDigital = () => !!localStorage.getItem(BIO);
const prfKey = b => crypto.subtle.importKey('raw', b, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function prf(id, s) {
  const r = await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rpId: location.hostname, allowCredentials: [{ type: 'public-key', id }], userVerification: 'required', extensions: { prf: { eval: { first: s } } } } });
  const out = r.getClientExtensionResults().prf?.results?.first; if (!out) throw new Error('sem-prf'); return out;
}
const motivo = e => e.message === 'sem-prf' ? 'sem-prf' : e.name || 'erro';
async function ativarDigital() {
  picking = Date.now();
  try {
    const s = crypto.getRandomValues(new Uint8Array(32)), pass = secret;
    const c = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Rumo', id: location.hostname }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'Rumo', displayName: 'Rumo' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' }, extensions: { prf: {} } } });
    if (!c.getClientExtensionResults().prf?.enabled) throw new Error('sem-prf');
    const id = new Uint8Array(c.rawId), iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await prfKey(await prf(id, s)), new TextEncoder().encode(pass));
    localStorage.setItem(BIO, JSON.stringify({ id: b64(id), s: b64(s), iv: b64(iv), data: b64(new Uint8Array(data)) }));
    render(); aviso('Digital ativada neste aparelho.');
  } catch (e) { alert('Não deu para ativar a digital neste aparelho ou navegador. A senha continua funcionando. (código: ' + motivo(e) + ')'); }
  picking = 0;
}
async function entrarComDigital() {
  let pass;
  try {
    const b = JSON.parse(localStorage.getItem(BIO));
    const s = b.s ? unb64(b.s) : new TextEncoder().encode('rumo-digital-v1'); /* ativações antigas */
    pass = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(b.iv) }, await prfKey(await prf(unb64(b.id), s)), unb64(b.data)));
    await entrarComSenha(pass);
  } catch (e) { aviso('Não consegui ler a digital. Use a senha. (código: ' + motivo(e) + ')'); }
}
function esqueci() {
  if (!confirm('Sem a senha não dá para ler os dados. Apagar TUDO deste aparelho e criar outra senha? Depois você pode importar um backup.')) return;
  [KEY, BIO, BIO + '_nao', 'rumo_saldo', 'rumo_dono', 'rumo_fipe'].forEach(k => localStorage.removeItem(k)); render();
}

/* ---------- saldo do app financeiro: sempre fechado; abre só com a digital (ou a senha, onde não há digital) ---------- */
let aberto = false;
const secreta = m => !!m && (m.lancs || []).some(l => l.id.startsWith('saldo-'));
const oculta = m => !aberto && secreta(m);
const FECHADO = 'R$ ••••';
function fecharSaldo() {
  aberto = false; if (locked) return;
  const texto = $('#np')?.value;
  render();
  if (texto && $('#np')) $('#np').value = texto;
}
async function confirmaDigital() {
  picking = Date.now();
  try {
    const b = JSON.parse(localStorage.getItem(BIO));
    const s = b.s ? unb64(b.s) : new TextEncoder().encode('rumo-digital-v1');
    await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(b.iv) }, await prfKey(await prf(unb64(b.id), s)), unb64(b.data));
    picking = 0; return !locked;
  } catch (e) { picking = 0; aviso('Digital não confirmada.'); return false; }
}
async function abrirSaldo() {
  if (aberto) return fecharSaldo();
  if (temDigital()) { if (await confirmaDigital()) { aberto = true; render(); } return; }
  janela('Ver o saldo', `<p class="small mute">A digital não está ativada neste aparelho. Confirme com a senha do Rumo.</p>${campo('Senha', 'p', '', 'type="password" required autocomplete="off"')}`, v => {
    if (v.p !== secret) { alert('Senha incorreta.'); return false; }
    aberto = true; render();
  }, 'Ver saldo');
}
const botaoSaldo = () => `<button data-a="verSaldo">${ic('olho')}${aberto ? 'Fechar saldo' : temDigital() ? 'Ver saldo com a digital' : 'Ver saldo'}</button>`;
addEventListener('visibilitychange', () => { if (document.hidden && aberto) fecharSaldo(); });

/* ---------- telas ---------- */
function telaTrava() {
  const novo = !localStorage.getItem(KEY);
  $('#app').innerHTML = `<div class="lock"><form id="trava"><img class="logo" src="icon-192-v2.png" alt=""><h1>Rumo</h1><p class="mute">${novo ? 'Suas metas de vida, num lugar só.<br>Crie uma senha. Ela protege seus dados e <b>não tem como recuperar</b>.' : 'Digite sua senha para entrar.'}</p>
  ${!novo && temDigital() ? `<button type="button" class="pri" data-a="digital">${ic('digital')}Entrar com a digital</button>` : ''}
  <input id="s1" type="password" placeholder="Senha" aria-label="Senha" minlength="${novo ? 6 : 1}" required autocomplete="${novo ? 'new-password' : 'current-password'}">
  ${novo ? '<input id="s2" type="password" placeholder="Repita a senha" aria-label="Repita a senha" required autocomplete="new-password">' : ''}
  <button class="pri">${novo ? 'Criar e entrar' : 'Entrar'}</button>${novo ? '' : '<button type="button" data-a="esqueci">Esqueci a senha</button>'}</form></div>`;
  $('#trava').onsubmit = async e => {
    e.preventDefault(); const p = $('#s1').value;
    if (novo && p !== $('#s2').value) return aviso('As senhas estão diferentes.');
    try { await entrarComSenha(p); } catch (x) { return aviso('Senha incorreta.'); }
    oferecerDigital();
  };
}
const ativas = () => db.metas.filter(m => !m.feita);
/* metas do ano ficam fora das cobranças (passos, hábitos, prazos) */
const cobradas = () => ativas().filter(m => !m.anual);
const valorTxt = (m, v) => m.tipo === 'dinheiro' ? rs(v) : `${num(v)} ${esc(m.unidade || '')}`;
function resumo(m) {
  if (oculta(m)) return `${FECHADO} de ${valorTxt(m, m.alvo)}`;
  if (m.feita) return 'Conquistada em ' + (m.soAno ? m.feita.slice(0, 4) : dataBR(m.feita));
  if (m.anual && m.tipo === 'etapas' && !(m.passos || []).length) return 'Balanço no fim de ' + m.anual;
  if (m.tipo === 'habito') return `${feitosNaSemana(m)} de ${m.vezes} nesta semana`;
  if (m.tipo === 'etapas') { const p = m.passos || []; return p.length ? `${p.filter(x => x.ok).length} de ${p.length} etapas` : 'Sem etapas ainda'; }
  return m.tipo === 'numero' ? `${num(atual(m))} de ${valorTxt(m, m.alvo)}` : `${valorTxt(m, atual(m))} de ${valorTxt(m, m.alvo)}`;
}
const SIT = { ok: ['ok', 'No ritmo'], atras: ['warn', 'Abaixo do ritmo'], atrasada: ['bad', 'Prazo passou'] };
function cartao(m) {
  const r = oculta(m) ? null : ritmo(m), p = oculta(m) ? 0 : progresso(m);
  return `<button class="item" data-a="abrir" data-id="${m.id}"><span class="tag">${esc(m.area)}</span> ${r ? `<span class="small ${SIT[r.situacao][0]}">${SIT[r.situacao][1]}</span>` : ''}<b>${esc(m.titulo)}</b>${m.feita ? '' : barra(p)}<span class="small mute">${resumo(m)}${m.prazo && !m.feita ? ' · até ' + dataBR(m.prazo) : ''}</span></button>`;
}
const cab = (t, extra = '') => `<header><h1>${t}</h1>${extra}<button class="icon" data-a="ir" data-f="ajustes" aria-label="Ajustes">${ic('ajustes')}</button><button class="icon" data-a="tema" aria-label="Modo claro ou escuro">${ic('lua')}</button><button class="icon" data-a="trancar" aria-label="Bloquear">${ic('cadeado')}</button></header>`;
const fab = `<button class="pri fab" data-a="nova">${ic('mais')}Nova meta</button>`;

function inicio() {
  if (!db.metas.length) return cab('Rumo') + `<div class="card"><h2>Comece por aqui</h2><p>Crie sua primeira meta ou importe um arquivo que você já tem.</p><div class="acts"><button class="pri" data-a="nova">${ic('mais')}Criar meta</button><button data-a="importar">Importar arquivo</button></div></div>`;
  const at = ativas(), feitas = db.metas.filter(m => m.feita);
  const comProg = at.filter(m => m.tipo !== 'habito' && !oculta(m));
  const geral = comProg.length ? comProg.reduce((s, m) => s + progresso(m), 0) / comProg.length : 0;
  const din = at.filter(m => m.tipo === 'dinheiro');
  const porMes = din.filter(m => !oculta(m)).map(m => ritmo(m)).filter(Boolean).reduce((s, r) => Math.max(s, r.porMes), 0);
  const prox = cobradas().map(m => [m, (m.passos || []).find(p => !p.ok)]).filter(x => x[1]).slice(0, 5);
  const habitos = cobradas().filter(m => m.tipo === 'habito');
  const prazos = cobradas().filter(m => m.prazo).sort((a, b) => a.prazo.localeCompare(b.prazo)).slice(0, 4);
  const soSaldo = !comProg.length && at.some(oculta);
  const porArea = AREAS.map(a => [a, comProg.filter(m => m.area === a)]).filter(x => x[1].length);
  const doAno = at.filter(m => m.anual).sort((a, b) => a.anual.localeCompare(b.anual));
  const balancos = doAno.filter(m => pedeBalanco(m));
  return cab('Início') + `<div class="grid">
  ${saldoInfo.estado === 'senha' && metaPatrimonio() ? '<section class="card"><h2>Ligar o saldo do app financeiro</h2><p class="small mute">A senha dele é diferente. Informe uma vez.</p><button class="pri" data-a="saldoSenha">Informar senha</button></section>' : ''}
  ${balancos.length ? `<section class="card hero" style="display:block"><h2>Fim de ano: deu certo?</h2>${balancos.map(m => `<div class="row"><span>${esc(m.titulo)}</span><button data-a="balanco" data-id="${m.id}">Responder</button></div>`).join('')}</section>` : ''}
  <section class="card hero">${soSaldo ? '' : anel(geral, 'Progresso geral')}<div><div class="big">${at.length} ${at.length === 1 ? 'meta ativa' : 'metas ativas'}</div><div>${feitas.length} ${feitas.length === 1 ? 'conquista' : 'conquistas'}</div>${porMes ? `<div class="small mute">Maior meta em dinheiro pede ${rs(porMes)} por mês</div>` : ''}</div></section>
  <section class="card"><h2>Próximos passos</h2>${prox.map(([m, p]) => `<div class="row"><button class="check" data-a="passo" data-id="${m.id}" data-p="${p.id}" aria-label="Concluir ${esc(p.nome)}">${ic('nao')}</button><span>${esc(p.nome)}<br><small class="mute">${esc(m.titulo)}</small></span></div>`).join('') || '<p class="mute">Abra uma meta e adicione etapas. A próxima de cada uma aparece aqui.</p>'}</section>
  ${habitos.length ? `<section class="card"><h2>Hábitos de hoje</h2>${habitos.map(m => { const on = (m.dias || []).includes(hoje()); return `<div class="row"><button class="check ${on ? 'on' : ''}" data-a="habito" data-id="${m.id}" aria-pressed="${on}" aria-label="Marcar ${esc(m.titulo)}">${ic(on ? 'ok' : 'nao')}</button><span>${esc(m.titulo)}<br><small class="mute">${resumo(m)}</small></span></div>`; }).join('')}</section>` : ''}
  ${doAno.length ? `<section class="card"><h2>Planos do ano</h2><p class="small mute">Sem cobrança. O app pergunta em dezembro se deu certo.</p>${doAno.map(m => `<div class="row" data-a="abrir" data-id="${m.id}" role="button" tabindex="0"><span>${esc(m.titulo)}</span><span class="tag">${m.anual}</span></div>`).join('')}<div class="acts"><button data-a="icsAno" data-f="${doAno[0].anual}">Lembrete no calendário</button></div></section>` : ''}
  ${din.length ? `<section class="card"><h2>Dinheiro</h2>${din.some(secreta) ? `<div class="acts">${botaoSaldo()}</div>` : ''}${din.map(m => `<div data-a="abrir" data-id="${m.id}" role="button" tabindex="0"><div class="row"><span>${esc(m.titulo)}</span><b>${oculta(m) ? '••' : Math.floor(progresso(m) * 100) + '%'}</b></div>${oculta(m) ? '' : barra(progresso(m))}<small class="mute">${resumo(m)}</small></div>`).join('')}</section>` : ''}
  ${porArea.length ? `<section class="card"><h2>Progresso por área</h2>${porArea.map(([a, l]) => { const p = l.reduce((s, m) => s + progresso(m), 0) / l.length; return `<div class="row small"><span>${a}</span><b>${Math.floor(p * 100)}%</b></div>${barra(p)}`; }).join('')}</section>` : ''}
  ${prazos.length ? `<section class="card"><h2>Próximos prazos</h2>${prazos.map(m => { const d = Math.round((dia(m.prazo) - dia(hoje())) / 864e5); return `<div class="row" data-a="abrir" data-id="${m.id}" role="button" tabindex="0"><span>${esc(m.titulo)}</span><small class="${d < 0 ? 'bad' : 'mute'}">${d < 0 ? 'venceu' : d === 0 ? 'hoje' : d + ' dias'}</small></div>`; }).join('')}</section>` : ''}
  </div>${fab}`;
}
function metas() {
  const fs = ['Ativas', 'Conquistas', ...AREAS.filter(a => db.metas.some(m => m.area === a))];
  if (!fs.includes(filtro)) filtro = 'Ativas';
  const l = filtro === 'Conquistas' ? db.metas.filter(m => m.feita).sort((a, b) => b.feita.localeCompare(a.feita))
    : ativas().filter(m => filtro === 'Ativas' || m.area === filtro).sort((a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999'));
  return cab('Metas') + `<div class="chips">${fs.map(f => `<button data-a="filtro" data-f="${f}" aria-pressed="${f === filtro}">${f}</button>`).join('')}</div>
  <div class="grid">${l.map(cartao).join('') || `<div class="card mute">${filtro === 'Conquistas' ? 'Suas metas concluídas aparecem aqui.' : 'Nenhuma meta aqui. Toque em Nova meta.'}</div>`}</div>${fab}`;
}
function grafico(m) {
  const ls = lancs(m); if (!ls.length) return '';
  let v = m.inicio || 0; const pts = [[m.criada, v], ...ls.map(l => [l.data, v = l.saldo ? l.v : v + l.v])].sort((a, b) => a[0].localeCompare(b[0]));
  const t0 = +dia(pts[0][0]), t1 = Math.max(+dia(m.prazo || hoje()), +dia(pts.at(-1)[0]), t0 + 864e5), max = Math.max(m.alvo, ...pts.map(p => p[1])) || 1;
  const x = s => 8 + (dia(s) - t0) / (t1 - t0) * 304, y = n => 130 - Math.max(0, n) / max * 110;
  return `<section class="card"><h2>Evolução${m.bens?.length ? ' do dinheiro' : ''}</h2><svg class="chart" viewBox="0 0 320 150" role="img" aria-label="De ${esc(valorTxt(m, pts[0][1]))} a ${esc(valorTxt(m, atual(m)))}; alvo ${esc(valorTxt(m, m.alvo))}">
  <line x1="8" y1="${y(m.alvo)}" x2="312" y2="${y(m.alvo)}" stroke="var(--line)"/><text x="8" y="${y(m.alvo) - 5}">alvo ${esc(valorTxt(m, m.alvo))}</text>
  ${m.prazo ? `<line x1="${x(m.criada)}" y1="${y(m.inicio || 0)}" x2="${x(m.prazo)}" y2="${y(m.alvo)}" stroke="var(--mute)" stroke-dasharray="5 5"/>` : ''}
  <polyline points="${pts.map(p => x(p[0]) + ',' + y(p[1])).join(' ')}" stroke="var(--pri)"/>${pts.map(p => `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="3" stroke="var(--pri)"/>`).join('')}
  <text x="8" y="146">${dataBR(pts[0][0])}</text><text x="312" y="146" text-anchor="end">${dataBR(hoje(new Date(t1)))}</text></svg>${m.prazo ? '<small class="mute">Linha cheia: realizado. Tracejada: ritmo planejado.</small>' : ''}</section>`;
}
const BAL = { sim: 'Deu certo', parte: 'Deu certo em parte', nao: 'Não aconteceu' };
function detalhe(m) {
  const fechada = oculta(m), r = fechada ? null : ritmo(m), p = fechada ? 0 : progresso(m), medida = m.tipo === 'dinheiro' || m.tipo === 'numero';
  const ult = Array.from({ length: 28 }, (_, i) => { const d = dia(semana()); d.setDate(d.getDate() - 21 + i); return hoje(d); });
  return `<header><button class="icon" data-a="voltar" aria-label="Voltar">${ic('volta')}</button><h1>${esc(m.titulo)}</h1></header><div class="grid">
  <section class="card hero">${fechada ? '' : anel(p, 'Progresso')}<div><div class="big">${resumo(m)}</div><span class="tag">${esc(m.area)}</span>${m.prazo ? `<div class="small">Prazo: ${dataBR(m.prazo)}</div>` : ''}${r ? `<div class="small ${SIT[r.situacao][0]}">${SIT[r.situacao][1]}</div>` : ''}${r && r.porMes ? `<div class="small">${m.tipo === 'dinheiro' ? 'Guardar' : 'Fazer'} ${valorTxt(m, Math.ceil(r.porMes * 100) / 100)} por mês</div>` : ''}</div></section>
  ${aberto && secreta(m) ? `<div class="acts">${botaoSaldo()}</div>` : ''}${fechada ? `<section class="card"><h2>Saldo fechado</h2><p class="small mute">Os valores desta meta vêm do app financeiro.</p><div class="acts">${botaoSaldo()}</div></section>` : ''}
  ${medida && !fechada ? `<section class="card"><h2>Registros</h2>${!m.feita && !ligadaSaldo(m) ? `<button class="pri" data-a="lancar" data-id="${m.id}">${ic('mais')}Registrar</button>` : ''}${((ls, linha) => ls.slice(0, 5).map(linha).join('') + (ls.length > 5 ? `<details><summary>Ver todos (${ls.length})</summary>${ls.slice(5).map(linha).join('')}</details>` : ''))(lancs(m).reverse(), l => `<div class="row"><span>${l.saldo ? 'Valor atual: ' : l.v >= 0 ? '+ ' : ''}${valorTxt(m, l.v)}<br><small class="mute">${dataBR(l.data)}${l.nota ? ' · ' + esc(l.nota) : ''}</small></span><button class="icon" data-a="delLanc" data-id="${m.id}" data-p="${l.id}" aria-label="Apagar registro">${ic('x')}</button></div>`)}</section>${grafico(m)}` : ''}
  ${m === metaPatrimonio() && !fechada ? caixaSaldo(m) : ''}
  ${!fechada && m.tipo === 'dinheiro' && (m.bens?.length || /patrim/.test(norm(m.titulo))) ? caixaBens(m) : ''}
  ${m.tipo === 'habito' ? `<section class="card"><h2>Últimas 4 semanas</h2><div style="display:grid;grid-template-columns:repeat(7,1fr)">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map(d => `<small class="mute" style="text-align:center">${d}</small>`).join('')}${ult.map(d => { const on = (m.dias || []).includes(d); return `<button class="check ${on ? 'on' : ''}" style="width:100%" data-a="habito" data-id="${m.id}" data-d="${d}" aria-pressed="${on}" aria-label="${dataBR(d)}" ${d > hoje() ? 'disabled style="opacity:.25"' : ''}>${ic(on ? 'ok' : 'nao')}</button>`; }).join('')}</div></section>` : ''}
  <section class="card"><h2>Etapas</h2>${(m.passos || []).map(s => `<div class="row ${s.ok ? 'done' : ''}"><button class="check ${s.ok ? 'on' : ''}" data-a="passo" data-id="${m.id}" data-p="${s.id}" aria-pressed="${!!s.ok}" aria-label="${esc(s.nome)}">${ic(s.ok ? 'ok' : 'nao')}</button><span class="t">${esc(s.nome)}</span><button class="icon" data-a="delPasso" data-id="${m.id}" data-p="${s.id}" aria-label="Apagar etapa">${ic('x')}</button></div>`).join('')}<form id="novoPasso" class="row"><input id="np" placeholder="Nova etapa" aria-label="Nova etapa" maxlength="200" required><button class="icon pri" aria-label="Adicionar etapa">${ic('mais')}</button></form></section>
  ${m.porque || m.obstaculo || m.plano ? `<section class="card"><h2>Meu plano</h2>${[['Por que', m.porque], ['O que pode atrapalhar', m.obstaculo], ['Se acontecer, eu vou', m.plano]].filter(x => x[1]).map(x => `<p><small class="mute">${x[0]}</small><br>${esc(x[1])}</p>`).join('')}</section>` : ''}
  ${m.anual ? `<section class="card"><h2>Balanço de ${m.anual}</h2>${m.balanco ? `<p><b>${BAL[m.balanco.r] || ''}</b><br>${esc(m.balanco.nota)}</p>` : '<p class="small mute">O app pergunta em dezembro. Você também pode responder antes.</p>'}<button data-a="balanco" data-id="${m.id}">${m.balanco ? 'Alterar resposta' : 'Responder'}</button></section>` : ''}
  </div><div class="acts">${m.feita ? `<button data-a="reabrir" data-id="${m.id}">Reabrir meta</button>` : `<button class="pri" data-a="concluir" data-id="${m.id}">${ic('ok')}Marcar como conquistada</button>`}<button data-a="editar" data-id="${m.id}">Editar</button>${m.prazo && !m.anual ? `<button data-a="ics" data-id="${m.id}">Prazo no calendário</button>` : ''}<button class="bad" data-a="apagar" data-id="${m.id}">Apagar</button></div>`;
}
function radar(n, ant) {
  const pt = (i, v) => { const a = i / AREAS.length * 2 * Math.PI - Math.PI / 2; return [160 + Math.cos(a) * v * 9, 130 + Math.sin(a) * v * 9]; };
  const poli = v => v.map((x, i) => pt(i, x).join(',')).join(' ');
  return `<svg class="chart" style="max-height:280px" viewBox="-55 0 430 260" role="img" aria-label="Roda da vida: ${AREAS.map((a, i) => a + ' ' + n[i]).join(', ')}">${[2.5, 5, 7.5, 10].map(v => `<polygon points="${poli(AREAS.map(() => v))}" stroke="var(--line)" style="stroke-width:1"/>`).join('')}${ant ? `<polygon points="${poli(ant)}" stroke="var(--mute)" stroke-dasharray="4 4"/>` : ''}<polygon points="${poli(n)}" stroke="var(--pri)"/>${AREAS.map((a, i) => { const [x, y] = pt(i, 11.8); return `<text x="${x}" y="${y + 4}" text-anchor="${x > 170 ? 'start' : x < 150 ? 'end' : 'middle'}">${a} ${n[i]}</text>`; }).join('')}</svg>`;
}
function revisao() {
  const rod = [...db.rodas].sort((a, b) => b.data.localeCompare(a.data) || b.t - a.t);
  const rev = [...db.revisoes].sort((a, b) => b.data.localeCompare(a.data) || b.t - a.t);
  const feita = rev.some(r => semana(r.data) === semana());
  return cab('Revisão') + `<div class="grid">
  <section class="card"><h2>Revisão da semana</h2><p class="${feita ? 'ok' : 'mute'}">${feita ? 'Desta semana já está feita.' : 'Leva 3 minutos: o que avançou, o que travou e a próxima ação.'}</p><button class="pri" data-a="revisar">Fazer revisão</button></section>
  <section class="card"><h2>Roda da vida</h2>${rod[0] ? radar(rod[0].notas, rod[1]?.notas) + `<small class="mute">Avaliada em ${dataBR(rod[0].data)}${rod[1] ? '. Tracejado: avaliação anterior' : ''}.</small>` : '<p class="mute">Dê uma nota de 0 a 10 para cada área e veja onde focar.</p>'}<div class="acts"><button data-a="roda">${rod[0] ? 'Avaliar de novo' : 'Avaliar'}</button></div></section>
  ${rev.slice(0, 12).map(r => `<section class="card"><div class="row"><b style="flex:1">${dataBR(r.data)}</b><button class="icon" data-a="delRev" data-id="${r.id}" aria-label="Apagar revisão">${ic('x')}</button></div>${[['Avancei', r.bem], ['Travou', r.travou], ['Próxima ação', r.prox]].filter(x => x[1]).map(x => `<p><small class="mute">${x[0]}</small><br>${esc(x[1])}</p>`).join('')}</section>`).join('')}</div>`;
}
const idade = () => db.perfil ? db.perfil.idade + new Date().getFullYear() - db.perfil.ano : null;
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
let filtroIdeia = 'Todas';
function ideias() {
  const tem = new Set(db.metas.map(m => norm(m.titulo)));
  const l = IDEIAS.map((x, i) => [x, i]).filter(([x]) => filtroIdeia === 'Todas' || x.area === filtroIdeia);
  return cab('Ideias') + `<p class="mute">${IDEIAS.length} sugestões para a vida. Toque em Adicionar e ajuste como quiser.</p><div class="chips">${['Todas', ...AREAS].map(f => `<button data-a="filtroIdeia" data-f="${f}" aria-pressed="${f === filtroIdeia}">${f}</button>`).join('')}</div>
  <div class="grid">${l.map(([x, i]) => `<section class="card"><span class="tag">${x.area}</span> <small class="mute">${TIPOS[x.tipo]}${x.alvo ? ' · ' + (x.tipo === 'dinheiro' ? rs(x.alvo) : x.tipo === 'habito' ? x.alvo + 'x por semana' : num(x.alvo) + ' ' + esc(x.unidade)) : ''}</small><h2 style="margin:8px 0 4px">${esc(x.titulo)}</h2><p class="small mute">${esc(x.porque)}</p><details><summary>Passos</summary><ol class="small">${x.etapas.map(e => `<li>${esc(e)}</li>`).join('')}</ol></details>${tem.has(norm(x.titulo)) ? `<p class="ok small">${ic('ok')} Já está nas suas metas</p>` : `<button class="pri" data-a="usarIdeia" data-f="${i}">${ic('mais')}Adicionar</button>`}</section>`).join('')}</div>`;
}
/* os números do próprio app, para comparar */
function meus() {
  const achar = re => db.metas.find(m => m.tipo === 'dinheiro' && re.test(norm(m.titulo)));
  const linhas = [];
  for (const [rot, re] of [['Patrimônio', /patrimonio liquido/], ['Investido', /renda variavel|investid/], ['Renda mensal', /renda mensal/]]) {
    const m = achar(re); if (!m || !atual(m)) continue;
    if (oculta(m)) { linhas.push(`<div class="num"><small class="mute">${rot}</small><div class="big">${FECHADO}</div></div><div class="acts">${botaoSaldo()}</div>`); continue; }
    const v = variacoes(m).slice(-24), md = mediana(v), mo = moda(v);
    linhas.push(`<div class="num"><small class="mute">${rot}</small><div class="big">${rs(atual(m))}</div>${v.length ? `<small>Mudança por mês (${v.length} meses): mediana <b>${rs(md)}</b>, média <b>${rs(v.reduce((s, x) => s + x, 0) / v.length)}</b>, moda ${mo.length ? '<b>' + mo.map(rs).join(', ') + '</b>' : 'não há (nenhum valor repete)'}</small>` : ''}</div>`);
  }
  const alvos = db.metas.filter(m => m.tipo === 'dinheiro' && m.alvo && !m.feita).map(m => m.alvo);
  if (alvos.length) linhas.push(`<div class="num"><small class="mute">Alvos das suas ${alvos.length} metas em dinheiro</small><div>Mediana <b>${rs(mediana(alvos))}</b> · moda ${moda(alvos).length ? '<b>' + moda(alvos).map(rs).join(', ') + '</b>' : 'não há'}</div></div>`);
  if (aberto && db.metas.some(secreta)) linhas.push(`<div class="acts">${botaoSaldo()}</div>`);
  return linhas.join('');
}
let tema = 0;
function guia() {
  const i = idade(), m = meus();
  return cab('Guia') + `<p class="mute">Números para se situar. Não são regra nem meta obrigatória.</p><div class="grid">
  <section class="card"><h2>Você</h2><p class="small">${i ? i + ' anos' : 'Informe sua idade para contextualizar os números.'}</p>${m || '<p class="small mute">Crie metas em dinheiro e registre valores para ver sua mediana aqui.</p>'}<div class="acts"><button data-a="perfil">${i ? 'Mudar idade' : 'Informar idade'}</button></div></section>
  </div>
  ${guiaIdade(i)}
  <h2>Outros números, por tema</h2>
  <div class="chips">${NUMEROS.map((t, k) => `<button data-a="tema_guia" data-f="${k}" aria-pressed="${k === tema}">${esc(t.tema)}</button>`).join('')}</div>
  ${guiaVivo(NUMEROS[tema].tema, i)}
  <h2>Pesquisas guardadas (não mudam sozinhas)</h2>${[false, true].map(media => { const l = NUMEROS[tema].itens.filter(n => /^média/.test(n.medida) === media).sort((a, b) => /mediana|moda/.test(b.medida) - /mediana|moda/.test(a.medida)); if (!l.length) return ''; const g = `<div class="grid">${l.map(n => `<section class="card"><small class="tag">${esc(n.medida)}</small><div class="big" style="margin-top:8px">${esc(n.valor)}</div><p style="margin:4px 0">${esc(n.indicador)}</p><small class="mute">${esc(n.recorte)} · ${esc(n.ano)}<br><a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.fonte)}</a>${n.resumo ? ' · visto só no resumo da busca' : ''}</small></section>`).join('')}</div>`; return media ? `<details class="medias"><summary>Ver as médias (puxadas para cima por salários altos)</summary>${g}</details>` : g; }).join('')}
  ${NUMEROS[tema].falta ? `<div class="card" style="margin-top:12px"><b>O que não achei</b><p class="small mute">${esc(NUMEROS[tema].falta)}</p></div>` : ''}
  <div class="grid" style="margin-top:12px"><section class="card"><h2>Como criar uma boa meta</h2>${DICAS.map(d => `<details><summary>${esc(d[0])}</summary><p class="small">${esc(d[1])}</p></details>`).join('')}</section></div>`;
}
const CORES = [['verde', 'Verde', '#0f6b35'], ['azul', 'Azul', '#2f46c8'], ['roxo', 'Roxo', '#5b2bb5'], ['laranja', 'Laranja', '#a84300'], ['grafite', 'Grafite', '#3a434f']];
let convite = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; if (!locked && tela === 'ajustes') render(); });
const AJUDA = [['Saldo sempre fechado', 'O patrimônio que vem do app Saldo aparece como R$ ••••. Toque em Ver saldo com a digital. Ele fecha de novo quando você sai do app ou bloqueia. Sem digital neste aparelho, o app pede a senha do Rumo.'], ['Saldo do app financeiro', 'A meta de patrimônio usa o saldo de hoje do seu app Saldo. Os veículos entram só no patrimônio total; na própria meta você escolhe qual dos dois conta. O saldo é lido toda vez que você abre o Rumo. No mesmo navegador funciona direto; em outro aparelho, entre com a mesma conta Google.'], ['Moto e carro', 'Abra a meta de patrimônio e toque em Adicionar veículo. O valor segue a Tabela FIPE e é conferido quando você abre o app com internet. Se ainda deve algo, informe para descontar.'], ['Como começar', 'Toque em Nova meta. Escolha um modelo ou escreva o seu. Depois abra a meta e adicione etapas pequenas.'], ['Metas do ano', 'Em Acompanhamento, escolha "Só perguntar no fim do ano". A meta não cobra nada; em dezembro o app pergunta se deu certo.'], ['Os 4 tipos de meta', 'Dinheiro: valor e prazo. Número: quantidade, como livros ou horas. Etapas: uma lista para marcar. Hábito: quantas vezes por semana.'], ['Somar ou informar o valor atual', 'Em Registrar, "Somar" é um aporte novo. "Valor atual" substitui o total, bom para patrimônio e investimentos.'], ['Celular e PC', 'Entre com a mesma conta Google e a mesma senha nos dois. O app funciona sem internet e envia depois.'], ['Backup', 'Exporte de vez em quando. O arquivo exportado não é protegido por senha: guarde em lugar seguro.'], ['Instalar no celular', 'No Chrome, abra o menu e toque em "Instalar app" ou "Adicionar à tela inicial".'], ['Esqueci a senha', 'Não há como recuperar. Na tela de entrada, toque em "Esqueci a senha", crie outra e importe seu último backup.'], ['Digital', 'Em Ajustes, Segurança, toque em Ativar digital. Na tela de entrada aparece "Entrar com a digital".']];
function ajustes() {
  return cab('Ajustes') + `<div class="grid">${window.cloudBox ? window.cloudBox() : ''}
  <section class="card"><h2>Aparência</h2><div class="acts">${CORES.map(c => `<button data-a="cor" data-f="${c[0]}" aria-pressed="${(localStorage.getItem('rumo_cor') || 'verde') === c[0]}"><i style="width:16px;height:16px;border-radius:9px;background:${c[2]}"></i>${c[1]}</button>`).join('')}</div><div class="acts"><button data-a="perfil">Minha idade</button>${convite ? '<button class="pri" data-a="instalar">Instalar no aparelho</button>' : ''}</div></section>
  <section class="card"><h2>Backup</h2><p class="small mute">Guarde uma cópia ou leve para outro aparelho.</p><div class="acts"><button data-a="exportar">Exportar arquivo</button><button data-a="importar">Importar arquivo</button></div></section>
  <section class="card"><h2>Segurança</h2><p class="small mute">Bloqueia ao fechar, ao atualizar e após o tempo sem uso.</p><div class="acts">${[5, 10].map(n => `<button data-a="minutos" data-f="${n}" aria-pressed="${minutos() === n}">${n} minutos</button>`).join('')}</div><div class="acts">${temDigital() ? '<button data-a="tirarDigital">Desativar digital</button>' : window.PublicKeyCredential ? `<button data-a="ativarDigital">${ic('digital')}Ativar digital</button>` : ''}<button data-a="senha">Trocar senha</button><button data-a="trancar">${ic('cadeado')}Bloquear agora</button></div></section>
  <section class="card"><h2>Ajuda</h2>${AJUDA.map(a => `<details><summary>${a[0]}</summary><p class="small">${a[1]}</p></details>`).join('')}</section></div>`;
}
const NAV = [['inicio', 'Início', 'casa'], ['metas', 'Metas', 'alvo'], ['ideias', 'Ideias', 'ideia'], ['guia', 'Guia', 'guia'], ['revisao', 'Revisão', 'ciclo']];
function render() {
  if (locked) return telaTrava();
  const m = aberta && db.metas.find(x => x.id === aberta);
  const y = scrollY;
  $('#app').innerHTML = `<nav aria-label="Principal"><span class="brand">Rumo</span>${NAV.map(n => `<button data-a="ir" data-f="${n[0]}" ${tela === n[0] ? 'aria-current="page"' : ''}><i>${ic(n[2])}</i>${n[1]}</button>`).join('')}</nav><main>${m ? detalhe(m) : { inicio, metas, ideias, guia, revisao, ajustes }[tela]()}</main>`;
  scrollTo(0, y);
  const f = $('#novoPasso');
  if (f) f.onsubmit = e => { e.preventDefault(); const nome = $('#np').value.trim(); if (!nome) return; m.passos = [...(m.passos || []), { id: uid(), nome }]; toca(m); salvar('Etapa adicionada.'); };
}
const toca = o => o.t = Date.now();

/* ---------- bens pela FIPE ---------- */
const mesBR = s => esc(String(s || '').trim());
function caixaBens(m) {
  const linhas = (m.bens || []).map(b => {
    const h = b.hist || [], ant = h.length > 1 ? h[h.length - 2].valor : null, dif = ant === null ? 0 : b.valor - ant;
    return `<div class="row"><span>${esc(b.nome)}<br><small class="mute">${b.fipe ? 'FIPE de ' + mesBR(b.mes) : 'Valor informado'}${b.divida ? ' · devendo ' + rs(b.divida) : ''}${dif ? ` · ${dif > 0 ? 'subiu' : 'caiu'} ${rs(Math.abs(dif))}` : ''}</small></span><b>${rs(b.valor - (b.divida || 0))}</b><button class="icon" data-a="delBem" data-id="${m.id}" data-p="${b.id}" aria-label="Remover ${esc(b.nome)}">${ic('x')}</button></div>`;
  }).join('');
  return `<section class="card"><h2>Moto, carro e outros bens</h2>${linhas}${m.bens?.length ? `<div class="row"><span>Patrimônio líquido<br><small class="mute">Só o dinheiro, sem veículos</small></span><b>${rs(dinheiro(m))}</b></div><div class="row"><span>Patrimônio total<br><small class="mute">Dinheiro + veículos e bens</small></span><b>${rs(dinheiro(m) + bensTotal(m))}</b></div>
  <p class="titulo" style="margin-top:12px">O que conta nesta meta</p><div class="chips">${[[false, 'Líquido'], [true, 'Total']].map(([v, t]) => `<button data-a="${v ? 'contarTotal' : 'contarLiquido'}" data-id="${m.id}" aria-pressed="${contaBens(m) === v}">${t}</button>`).join('')}</div><p class="small mute">O valor FIPE é conferido ao abrir o app, com internet.</p>` : '<p class="mute">Some sua moto ou carro ao patrimônio. O valor segue a Tabela FIPE todo mês.</p>'}<div class="acts">${m.feita ? '' : `<button data-a="novoBem" data-id="${m.id}">${ic('mais')}Adicionar veículo</button>`}${m.bens?.some(b => b.fipe) ? `<button data-a="fipeAgora">Atualizar FIPE</button>` : ''}</div></section>`;
}
async function pegar(url) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
  try { const r = await fetch(url, { signal: c.signal, referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
let buscandoFipe = false;
/* uma vez por dia; só grava quando o valor ou o mês mudam */
async function atualizarFipe(manual) {
  if (locked || buscandoFipe || !navigator.onLine) { if (manual) aviso('Sem internet agora.'); return; }
  if (!manual && localStorage.getItem('rumo_fipe') === hoje()) return;
  const lista = db.metas.flatMap(m => (m.bens || []).filter(b => b.fipe && fipeOk(b.fipe)).map(b => [m.id, b.id, b.fipe]));
  if (!lista.length) return;
  buscandoFipe = true; let mudou = 0, falhou = 0;
  for (const [mid, bid, f] of lista) {
    try {
      const j = await pegar(fipeUrl(f)), valor = fipeValor(j.Valor), mes = String(j.MesReferencia || '').trim();
      if (locked) break;
      const m = db.metas.find(x => x.id === mid), b = m?.bens?.find(x => x.id === bid);
      if (!b || !(valor > 0) || !mes || (b.valor === valor && b.mes === mes)) continue;
      b.hist = [...(b.hist || []).filter(x => x.mes !== mes), { mes, valor }].slice(-36); b.valor = valor; b.mes = mes;
      /* passo mínimo: uma edição feita em outro aparelho continua valendo mais */
      m.t = (m.t || 0) + 1; mudou++;
    } catch (e) { falhou++; }
  }
  buscandoFipe = false;
  if (!falhou) localStorage.setItem('rumo_fipe', hoje());
  if (mudou && !locked) await salvar('Valor FIPE atualizado.');
  else if (manual) aviso(falhou ? 'A Tabela FIPE não respondeu. Tente mais tarde.' : 'Os valores já estão em dia.');
}
addEventListener('online', () => atualizarFipe());
function novoBem(m) {
  const sel = (rot, nome) => `<label>${rot}<select name="${nome}" disabled><option value="">Escolha</option></select></label>`;
  janela('Adicionar veículo', `<label>Tipo<select name="tipo"><option value="motos">Moto</option><option value="carros">Carro</option></select></label>${sel('Marca', 'marca')}${sel('Modelo', 'modelo')}${sel('Ano do modelo', 'ano')}<p class="small mute" id="fipeMsg" role="status"></p>${campo('Apelido (opcional)', 'nome', '', 'maxlength="60"')}${campo('Quanto ainda devo nele (opcional)', 'divida', '', 'inputmode="decimal"')}<details><summary>Informar o valor na mão</summary>${campo('Valor (R$), se não usar a FIPE', 'manual', '', 'inputmode="decimal"')}</details>`, async v => {
    const divida = v.divida ? lerNum(v.divida) : 0;
    if (!(divida >= 0)) { aviso('Valor da dívida inválido.'); return false; }
    const b = { id: uid(), nome: v.nome.trim(), divida, hist: [] };
    const f = { tipo: v.tipo, marca: v.marca, modelo: v.modelo, ano: v.ano };
    if (fipeOk(f)) {
      try {
        const j = await pegar(fipeUrl(f));
        Object.assign(b, { fipe: f, valor: fipeValor(j.Valor), mes: String(j.MesReferencia).trim(), nome: b.nome || `${j.Marca} ${j.Modelo} ${j.AnoModelo}` });
        b.hist = [{ mes: b.mes, valor: b.valor }];
      } catch (e) { aviso('A Tabela FIPE não respondeu. Tente de novo.'); return false; }
    } else b.valor = lerNum(v.manual || '');
    if (!(b.valor > 0)) { aviso('Escolha o veículo até o ano, ou informe o valor.'); return false; }
    b.nome = b.nome || (v.tipo === 'motos' ? 'Moto' : 'Carro');
    if (locked) return;
    m.bens = [...(m.bens || []), b]; toca(m); salvar('Veículo somado ao patrimônio.');
  }, 'Adicionar');
  const d = $('#dlg'), el = n => d.querySelector(`[name=${n}]`), msg = d.querySelector('#fipeMsg');
  const ordem = ['marca', 'modelo', 'ano'];
  let vez = 0;
  async function carregar(n) {
    const minha = ++vez;
    ordem.slice(ordem.indexOf(n)).forEach(x => { el(x).innerHTML = '<option value="">Escolha</option>'; el(x).disabled = true; });
    const base = `https://parallelum.com.br/fipe/api/v1/${el('tipo').value}/marcas`;
    const url = n === 'marca' ? base : n === 'modelo' ? `${base}/${el('marca').value}/modelos` : `${base}/${el('marca').value}/modelos/${el('modelo').value}/anos`;
    msg.textContent = 'Consultando a FIPE…';
    try {
      const r = await pegar(url); if (minha !== vez) return;
      el(n).innerHTML += (r.modelos || r).filter(x => !String(x.codigo).startsWith('32000')).map(x => `<option value="${esc(x.codigo)}">${esc(x.nome)}</option>`).join('');
      el(n).disabled = false; msg.textContent = '';
    } catch (e) { if (minha === vez) msg.textContent = 'A FIPE não respondeu. Informe o valor na mão.'; }
  }
  el('tipo').onchange = () => carregar('marca');
  el('marca').onchange = () => el('marca').value && carregar('modelo');
  el('modelo').onchange = () => el('modelo').value && carregar('ano');
  carregar('marca');
}

/* ---------- janelas ---------- */
function janela(titulo, corpo, ok, botao = 'Salvar') {
  const d = $('#dlg');
  d.innerHTML = `<form><h2>${titulo}</h2>${corpo}<div class="acts"><button class="pri">${botao}</button><button type="button" data-a="fechar">Cancelar</button></div></form>`;
  d.querySelector('form').onsubmit = async e => { e.preventDefault(); if (await ok(Object.fromEntries(new FormData(e.target))) !== false) d.close(); };
  d.showModal();
}
const campo = (rot, nome, valor = '', extra = '') => `<label>${rot}<input name="${nome}" value="${esc(valor)}" ${extra}></label>`;
const area = (rot, nome, valor = '') => `<label>${rot}<textarea name="${nome}" maxlength="1000">${esc(valor)}</textarea></label>`;
const MODELOS = [
  ['Reserva de emergência', 'Finanças', 'dinheiro', ['Somar meus gastos essenciais do mês', 'Definir de 3 a 6 meses como alvo', 'Separar uma conta só para a reserva']],
  ['Passar em um concurso', 'Estudos', 'etapas', ['Ler o edital', 'Montar o cronograma semanal', 'Estudar todas as matérias uma vez', 'Fazer simulados', 'Revisar os erros']],
  ['Concluir a faculdade', 'Estudos', 'etapas', ['Listar o que falta', 'Entregar o projeto integrador', 'Cumprir o estágio ou atividades', 'Apresentar o trabalho final']],
  ['Aumentar a renda', 'Carreira', 'numero', ['Atualizar o currículo', 'Listar vagas e concursos', 'Fazer um curso que pese na área']],
  ['Comprar um terreno', 'Bens', 'dinheiro', ['Pesquisar preços na região', 'Definir a entrada', 'Conferir documentação antes de fechar']],
  ['Treinar toda semana', 'Saúde', 'habito', []],
  ['Ler mais', 'Pessoal', 'numero', ['Escolher o primeiro livro']],
  ['Viagem', 'Lazer', 'dinheiro', ['Escolher o destino', 'Orçar transporte e estadia']]];
function editar(m) {
  const n = !m.id;
  janela(n ? 'Nova meta' : 'Editar meta', `${n ? `<label>Começar por um modelo<select id="modelo"><option value="">Em branco</option>${MODELOS.map((x, i) => `<option value="${i}">${x[0]}</option>`).join('')}</select></label>` : ''}
  ${campo('Título', 'titulo', m.titulo, 'required maxlength="120"')}
  <label>Área<select name="area">${AREAS.map(a => `<option ${a === m.area ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
  <label>Tipo<select name="tipo">${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}" ${k === m.tipo ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
  <div data-se="dinheiro numero">${campo('Alvo', 'alvo', m.alvo ? num(m.alvo) : '', 'inputmode="decimal"')}${campo('Já tenho (ponto de partida)', 'inicio', m.inicio ? num(m.inicio) : '', 'inputmode="decimal"')}</div>
  <div data-se="numero">${campo('Unidade (livros, horas…)', 'unidade', m.unidade, 'maxlength="20"')}</div>
  <div data-se="habito">${campo('Vezes por semana', 'vezes', m.vezes || 3, 'type="number" min="1" max="7"')}</div>
  <div data-se="dinheiro numero etapas">${campo('Prazo (opcional)', 'prazo', m.prazo, 'type="date"')}</div>
  <label>Acompanhamento<select name="anual"><option value="">Durante o ano (com ritmo e próximos passos)</option>${[0, 1, 2].map(i => String(new Date().getFullYear() + i)).map(y => `<option value="${y}" ${m.anual === y ? 'selected' : ''}>Só perguntar no fim de ${y}</option>`).join('')}</select></label>
  <details ${m.porque || m.plano ? 'open' : ''}><summary>Por que e plano (ajuda a cumprir)</summary>${area('Por que isso importa', 'porque', m.porque)}${area('O que pode atrapalhar', 'obstaculo', m.obstaculo)}${area('Se acontecer, eu vou…', 'plano', m.plano)}</details>`, v => {
    const alvo = lerNum(v.alvo), inicio = lerNum(v.inicio || '0');
    if ((v.tipo === 'dinheiro' || v.tipo === 'numero') && !(alvo > 0 && inicio >= 0)) { aviso('Informe um alvo maior que zero.'); return false; }
    if (!v.titulo.trim()) return false;
    const x = n ? { id: uid(), criada: hoje(), lancs: [], passos: [], dias: [] } : m;
    Object.assign(x, { ...v, titulo: v.titulo.trim(), alvo: alvo > 0 ? alvo : 0, inicio: inicio || 0, vezes: Math.min(7, Math.max(1, +v.vezes || 3)) });
    const md = $('#modelo'); if (n && md.value !== '') x.passos = MODELOS[md.value][3].map(nome => ({ id: uid(), nome }));
    toca(x); if (n) db.metas.push(x); aberta = x.id; salvar(n ? 'Meta criada.' : 'Alterações salvas.');
  });
  const d = $('#dlg'), tipo = d.querySelector('[name=tipo]');
  const mostra = () => d.querySelectorAll('[data-se]').forEach(e => e.hidden = !e.dataset.se.includes(tipo.value));
  tipo.onchange = mostra; mostra();
  const md = d.querySelector('#modelo');
  if (md) md.onchange = () => { const x = MODELOS[md.value]; if (!x) return; d.querySelector('[name=titulo]').value = x[0]; d.querySelector('[name=area]').value = x[1]; tipo.value = x[2]; mostra(); };
}

function lancar(m) {
  janela('Registrar', `<label>O que é<select name="modo"><option value="soma">Somar (use - para retirar)</option><option value="saldo">${m.bens?.length ? 'Total do dinheiro agora (sem contar os bens)' : 'Valor atual (substitui o total)'}</option></select></label>${campo(m.tipo === 'dinheiro' ? 'Valor (R$)' : 'Quantidade', 'v', '', 'inputmode="text" required')}${campo('Data', 'data', hoje(), `type="date" required max="${hoje()}"`)}${campo('Anotação (opcional)', 'nota', '', 'maxlength="100"')}`, x => {
    const v = lerNum(x.v); if (!Number.isFinite(v)) { aviso('Valor inválido.'); return false; }
    m.lancs = [...(m.lancs || []), { id: uid(), data: x.data, v, saldo: x.modo === 'saldo', nota: x.nota.trim() }];
    toca(m); salvar(atual(m) >= m.alvo ? 'Alvo alcançado! Marque como conquistada.' : 'Registrado.');
  });
}
function baixar(nome, texto, tipo) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
function importar() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => {
    picking = 0;
    try {
      const d = JSON.parse(await i.files[0].text());
      if (!valido(d)) throw 0;
      if (locked) return aviso('Entre no app e importe de novo.');
      const agora = Date.now();
      /* o que vem do arquivo volta a valer, mesmo que tenha sido apagado aqui */
      for (const k of ['metas', 'revisoes', 'rodas']) for (const x of d[k] || []) { x.t = x.t || agora; if (db.apagados[x.id]) x.t = agora; delete db.apagados[x.id]; }
      if (d.perfil) d.perfil.t = agora; db = mesclar(db, d); tela = 'inicio'; aberta = null; salvar('Arquivo importado.').then(() => { localStorage.removeItem('rumo_fipe'); atualizarFipe(); ligarSaldo(); });
    } catch (e) { aviso('Este arquivo não é um backup do Rumo.'); }
  };
  picking = Date.now(); i.click();
}
function apagar(lista, id, msg) { db[lista] = db[lista].filter(x => x.id !== id); db.apagados[id] = Date.now(); salvar(msg); }

const A = {
  contarLiquido: (d, m) => { m.comBens = false; toca(m); salvar('A meta conta o patrimônio líquido.'); },
  contarTotal: (d, m) => { m.comBens = true; toca(m); salvar('A meta conta o patrimônio total.'); },
  idadeSel: d => { idadeSel = d.f; render(); }, localSel: d => { localSel = d.f; render(); }, sexoSel: d => { sexoSel = d.f; render(); }, atualizarIdade: () => atualizarIdade(true),
  filtroIdeia: e => { filtroIdeia = e.f; render(); },
  tema_guia: e => { tema = +e.f; render(); },
  usarIdeia: e => { const x = IDEIAS[+e.f]; db.metas.push({ id: uid(), criada: hoje(), titulo: x.titulo, area: x.area, tipo: x.tipo, alvo: x.tipo === 'habito' ? 0 : x.alvo, inicio: 0, vezes: x.tipo === 'habito' ? Math.min(7, x.alvo || 3) : 1, unidade: x.unidade || '', porque: x.porque, lancs: [], dias: [], passos: x.etapas.map(nome => ({ id: uid(), nome })), t: Date.now() }); salvar('Meta adicionada.'); },
  perfil: () => janela('Sua idade', campo('Idade', 'i', idade() || '', 'type="number" min="10" max="110" required inputmode="numeric"'), v => { db.perfil = { idade: Math.round(+v.i), ano: new Date().getFullYear(), t: Date.now() }; salvar('Salvo.'); }),
  cor: e => { document.documentElement.dataset.cor = e.f; localStorage.setItem('rumo_cor', e.f); render(); },
  instalar: async () => { convite?.prompt(); convite = null; render(); },
  ir: e => { tela = e.f; aberta = null; render(); scrollTo(0, 0); },
  abrir: e => { aberta = e.id; render(); scrollTo(0, 0); },
  voltar: () => { aberta = null; render(); },
  filtro: e => { filtro = e.f; render(); },
  tema: () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('rumo_tema', t); },
  trancar, digital: () => entrarComDigital(), esqueci,
  minutos: d => { localStorage.setItem('rumo_min', d.f); render(); }, importar,
  ativarDigital: () => janela('Ativar digital', campo('Senha do Rumo', 'p', '', 'type="password" required autocomplete="off"'), v => { if (v.p !== secret) { alert('Senha incorreta.'); return false; } ativarDigital(); }, 'Ativar'),
  tirarDigital: async () => { if (!await confirmaDigital()) return; localStorage.removeItem(BIO); aberto = false; render(); aviso('Digital desativada.'); },
  verSaldo: () => abrirSaldo(),
  fechar: () => $('#dlg').close(),
  nova: () => editar({ tipo: 'dinheiro', area: 'Finanças' }),
  editar: (e, m) => editar(m),
  lancar: (e, m) => lancar(m),
  novoBem: (e, m) => novoBem(m),
  delBem: (e, m) => { if (!confirm('Remover este bem do patrimônio?')) return; m.bens = m.bens.filter(x => x.id !== e.p); toca(m); salvar('Bem removido.'); },
  fipeAgora: () => atualizarFipe(true),
  saldoAgora: () => ligarSaldo(true),
  saldoSenha: () => pedirSenhaSaldo(),
  saldoLigar: (e, m) => { m.semSaldo = false; toca(m); salvar('Ligado.').then(() => ligarSaldo(true)); },
  saldoDesligar: (e, m) => { m.semSaldo = true; toca(m); localStorage.removeItem('rumo_saldo'); salvar('Desligado.'); },
  atualizarVivo: () => { atualizarVivo(true); render(); },
  faixa: e => { faixaSel = e.f; render(); },
  passo: (e, m) => { const p = m.passos.find(x => x.id === e.p); p.ok = !p.ok; toca(m); salvar(p.ok ? 'Etapa concluída.' : ''); },
  delPasso: (e, m) => { if (!confirm('Apagar esta etapa?')) return; m.passos = m.passos.filter(x => x.id !== e.p); toca(m); salvar('Etapa apagada.'); },
  delLanc: (e, m) => { if (!confirm('Apagar este registro?')) return; m.lancs = m.lancs.filter(x => x.id !== e.p); toca(m); salvar('Registro apagado.'); },
  habito: (e, m) => { const d = e.d || hoje(); m.dias = (m.dias || []).includes(d) ? m.dias.filter(x => x !== d) : [...(m.dias || []), d]; toca(m); salvar(); },
  concluir: (e, m) => { if (!confirm('Marcar "' + m.titulo + '" como conquistada?')) return; m.feita = hoje(); toca(m); salvar('Parabéns! Mais uma conquista.'); },
  reabrir: (e, m) => { m.feita = ''; toca(m); salvar('Meta reaberta.'); },
  apagar: (e, m) => { if (!confirm('Apagar "' + m.titulo + '"? Não dá para desfazer.')) return; aberta = null; apagar('metas', m.id, 'Meta apagada.'); },
  delRev: e => { if (confirm('Apagar esta revisão?')) apagar('revisoes', e.id, 'Revisão apagada.'); },
  revisar: () => janela('Revisão da semana', area('O que avançou?', 'bem') + area('O que travou?', 'travou') + area('Qual a próxima ação?', 'prox'), v => { if (!(v.bem + v.travou + v.prox).trim()) { aviso('Escreva pelo menos um campo.'); return false; } db.revisoes.push({ id: uid(), data: hoje(), t: Date.now(), ...v }); salvar('Revisão salva.'); }),
  roda: () => { const ult = [...db.rodas].sort((a, b) => b.data.localeCompare(a.data) || b.t - a.t)[0]; janela('Roda da vida', AREAS.map((a, i) => { const v = ult?.notas[i] ?? 5; return `<label>${a}: <output>${v}</output><input type="range" name="n${i}" min="0" max="10" value="${v}" aria-label="${a}"></label>`; }).join(''), v => { db.rodas.push({ id: uid(), data: hoje(), t: Date.now(), notas: AREAS.map((_, i) => +v['n' + i]) }); salvar('Avaliação salva.'); }); $('#dlg').querySelectorAll('input[type=range]').forEach(r => r.oninput = () => r.parentElement.querySelector('output').textContent = r.value); },
  exportar: () => { if (db.metas.some(oculta)) { aviso('O backup leva o saldo. Confirme e toque em Exportar de novo.'); return abrirSaldo(); } baixar(`rumo-backup-${hoje()}.json`, JSON.stringify(db), 'application/json'); aviso('Backup exportado.'); },
  balanco: (e, m) => janela('Balanço: ' + esc(m.titulo), `<label>Aconteceu o que você planejou?<select name="r">${Object.entries(BAL).map(([k, v]) => `<option value="${k}" ${m.balanco?.r === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>${area('Como foi?', 'nota', m.balanco?.nota)}`, v => { m.balanco = { r: v.r, nota: v.nota.trim(), data: hoje() }; m.feita = v.r === 'sim' ? hoje() : ''; toca(m); salvar('Resposta salva.'); }),
  icsAno: e => { baixar('balanco-' + e.f + '.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rumo//PT', 'BEGIN:VEVENT', 'UID:balanco-' + e.f + '@rumo', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART;VALUE=DATE:' + e.f + '1220', 'DTEND;VALUE=DATE:' + e.f + '1221', 'SUMMARY:Rumo: deu certo o que planejei para ' + e.f + '?', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Balanço do ano', 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'), 'text/calendar'); aviso('Abra o arquivo para salvar no Calendário.'); },
  ics: (e, m) => { const d = m.prazo.replace(/-/g, ''), f = dia(m.prazo); f.setDate(f.getDate() + 1); const t = m.titulo.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, ' ');
    baixar('prazo-meta.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rumo//PT', 'BEGIN:VEVENT', 'UID:' + m.id + '@rumo', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + hoje(f).replace(/-/g, ''), 'SUMMARY:Prazo: ' + t, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Prazo chegando', 'TRIGGER:-P7D', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'), 'text/calendar'); aviso('Abra o arquivo para salvar no Calendário.'); },
  senha: () => janela('Trocar senha', campo('Senha atual', 'a', '', 'type="password" required') + campo('Nova senha (6 ou mais)', 'n', '', 'type="password" required minlength="6"') + campo('Repita a nova', 'r', '', 'type="password" required') + '<p class="small mute">No outro aparelho, o app vai pedir a nova senha.</p>', async v => {
    if (v.a !== secret) { alert('Senha atual incorreta.'); return false; }
    if (v.n !== v.r) { alert('As senhas novas estão diferentes.'); return false; }
    if (temDigital() && !await confirmaDigital()) return false;
    salt = crypto.getRandomValues(new Uint8Array(16)); key = await makeKey(v.n, salt); secret = v.n; localStorage.removeItem(BIO); window.onSenha?.(); await salvar('Senha trocada.');
  })
};
function clique(e) {
  const t = e.target.closest('[data-a]'); if (!t) return;
  const fn = A[t.dataset.a]; if (!fn) return;
  const id = t.dataset.id;
  if (!locked && id && ['abrir', 'editar', 'lancar', 'passo', 'delPasso', 'delLanc', 'novoBem', 'delBem', 'contarLiquido', 'contarTotal', 'saldoLigar', 'saldoDesligar', 'habito', 'concluir', 'reabrir', 'apagar', 'ics', 'balanco'].includes(t.dataset.a) && !db.metas.some(m => m.id === id)) return;
  fn(t.dataset, !locked && db.metas.find(m => m.id === id));
}
addEventListener('click', clique);
addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button]')) { e.preventDefault(); clique(e); } });
document.documentElement.dataset.cor = localStorage.getItem('rumo_cor') || 'verde';
document.documentElement.dataset.theme = localStorage.getItem('rumo_tema') || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
render();
