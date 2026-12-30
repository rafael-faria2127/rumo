/* Mediana e moda de quem tem a mesma idade. A conta é feita pelo GitHub (scripts/pnad.py)
   com os microdados do IBGE; o app só baixa a tabela pronta, uma vez por dia. */
const URL_IDADE = 'https://raw.githubusercontent.com/rafael-faria2127/rumo/main/dados-idade.json';
let tabIdade = null, idadeSel = '', localSel = 'BR', sexoSel = 'T', buscandoIdade = false, tentouIdade = 0;
try { tabIdade = JSON.parse(localStorage.getItem('rumo_idade')); } catch (e) { }
async function atualizarIdade(manual) {
  if (buscandoIdade || !navigator.onLine) return;
  if (!manual && (tabIdade?.visto === hoje() || Date.now() - tentouIdade < 6e5)) return;
  buscandoIdade = true; tentouIdade = Date.now();
  try {
    const r = await fetch(URL_IDADE, { cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (!r.ok) throw new Error('erro ' + r.status);
    const j = await r.json(); if (!j.dados?.BR) throw new Error('vazio');
    tabIdade = { ...j, visto: hoje() };
    try { localStorage.setItem('rumo_idade', JSON.stringify(tabIdade)); } catch (e) { }
    if (manual) aviso('Dados por idade em dia.');
  } catch (e) { if (manual) aviso('A tabela por idade ainda não está disponível.'); }
  buscandoIdade = false;
  if (!locked && tela === 'guia' && !aberta && !$('#dlg').open) render();
}
const reais = v => 'R$ ' + num(v);
const chip = (a, v, rot, sel) => `<button data-a="${a}" data-f="${v}" aria-pressed="${v === sel}">${rot}</button>`;
const metrica = (titulo, itens, nota = '') => `<section class="card"><p class="titulo">${titulo}</p><div class="par${itens.some(i => String(i[1]).length > 12) ? ' texto' : ''}">${itens.map(([r, v, p]) => `<div><small class="tag">${r}</small><div class="num">${esc(v)}</div>${p ? `<small class="mute">${esc(p)}</small>` : ''}</div>`).join('')}</div>${nota ? `<small class="mute">${nota}</small>` : ''}</section>`;
function partes(titulo, l, nota) {
  if (!l?.length) return '';
  return `<section class="card"><p class="titulo">${titulo}</p><small class="tag">moda</small><div class="num">${esc(l[0][0])}</div><small class="mute">${num(l[0][1])}% das pessoas</small>${l.slice(1).length ? `<details><summary>Ver as outras</summary>${l.slice(1).map(([k, p]) => `<div class="row small"><span>${esc(k)}</span><b>${num(p)}%</b></div>`).join('')}</details>` : ''}${nota ? `<small class="mute">${nota}</small>` : ''}</section>`;
}
function guiaIdade(anos) {
  if (!tabIdade) return `<h2>Quem tem a sua idade</h2><section class="card"><p class="small">${buscandoIdade ? 'Buscando…' : 'A tabela de mediana e moda por idade é calculada com os dados do IBGE e ainda não chegou neste aparelho.'}</p><button data-a="atualizarIdade">Buscar agora</button></section>`;
  const minha = anos >= 16 && anos <= 40 ? String(anos) : '18-24';
  const g = idadeSel || minha, loc = localSel;
  const opcoes = [[minha, anos >= 16 && anos <= 40 ? `${anos} anos (sua)` : '18 a 24'], ['18-24', '18 a 24'], ['25-29', '25 a 29'], ['30-39', '30 a 39'], ['40-59', '40 a 59']].filter((o, k, l) => l.findIndex(x => x[0] === o[0]) === k);
  const c = tabIdade.dados[loc]?.[sexoSel]?.[g];
  const filtros = `<div class="chips">${opcoes.map(o => chip('idadeSel', o[0], o[1], g)).join('')}</div>
    <div class="chips">${chip('localSel', 'BR', 'Brasil', loc)}${chip('localSel', 'MG', 'Minas Gerais', loc)}</div>
    <div class="chips">${chip('sexoSel', 'T', 'Todos', sexoSel)}${chip('sexoSel', 'H', 'Homens', sexoSel)}${chip('sexoSel', 'M', 'Mulheres', sexoSel)}</div>`;
  if (!c) return `<h2>Quem tem a sua idade</h2>${filtros}<section class="card"><p>Sem dados para essa escolha.</p></section>`;
  const r = c.renda, h = c.horas, e = c.escola;
  return `<h2>Quem tem a sua idade</h2>${filtros}
  ${c.nr < 100 ? '<p class="small mute">Poucas pessoas nesta amostra: leia os números com cautela.</p>' : ''}
  <div class="grid">
  ${r ? metrica('Renda do trabalho por mês', [['mediana', reais(r.mediana), 'metade ganha até isso'], ['moda', reais(r.moda), `valor mais repetido: ${num(r.modaPct)}%`]], `Faixa mais comum: ${reais(r.faixa[0])} a ${reais(r.faixa[1])} (${num(r.faixaPct)}%). Metade do meio ganha de ${reais(r.p25)} a ${reais(r.p75)}. Só quem tem renda.`) : ''}
  ${partes('Onde mora', c.casa)}
  ${partes('Trabalho e estudo', c.rotina)}
  ${e ? metrica('Escolaridade', [['mediana', e.mediana], ['moda', e.fatias[0][0], `${num(e.fatias[0][1])}% das pessoas`]]) : ''}
  ${partes('Tipo de trabalho', c.vinculo)}
  ${h ? metrica('Horas de trabalho por semana', [['mediana', h.mediana + ' h'], ['moda', h.moda + ' h']]) : ''}
  </div>
  <p class="small mute">IBGE, PNAD Contínua, ${esc(tabIdade.periodo)}. Conta feita com os microdados (${num(c.n)} pessoas na amostra). O app confere todo dia; o IBGE publica um trimestre por vez. Patrimônio por idade não entra nessa pesquisa, e não há recorte de Jacutinga por idade.</p>
  <div class="acts"><button data-a="atualizarIdade">Atualizar agora</button></div>`;
}
addEventListener('online', () => atualizarIdade());
