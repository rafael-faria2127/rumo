/* Números que o próprio app busca, todo dia, direto do IBGE e do Banco Central. */
const SID = 'https://apisidra.ibge.gov.br/values/t/';
const BR_MG = '/n1/all/n3/31';
const TRES = '/n1/all/n3/31/n6/3134905';
const VIVO = [
  { id: 'desemp', tema: 'Renda', titulo: 'Taxa de desemprego', fmt: 'pct', idade: 1, tab: 4094, url: SID + '4094' + BR_MG + '/v/4099/p/last/c58/all' },
  { id: 'renda', tema: 'Renda', titulo: 'Renda média mensal do trabalho principal', fmt: 'rs', idade: 1, tab: 5437, url: SID + '5437' + BR_MG + '/v/5932/p/last/c58/all' },
  { id: 'particip', tema: 'Renda', titulo: 'Quem está trabalhando ou procurando trabalho', fmt: 'pct', idade: 1, tab: 4094, url: SID + '4094' + BR_MG + '/v/4096/p/last/c58/all' },
  { id: 'subut', tema: 'Renda', titulo: 'Falta de trabalho em sentido amplo (subutilização)', fmt: 'pct', idade: 1, tab: 6397, url: SID + '6397' + BR_MG + '/v/4118/p/last/c58/all' },
  { id: 'mediana', tema: 'Renda', titulo: 'Renda do trabalho: mediana (todas as idades)', fmt: 'rs', tab: 10281, filtro: 'mediano mensal', url: SID + '10281' + TRES },
  { id: 'media', tema: 'Renda', titulo: 'Renda do trabalho: média (todas as idades)', fmt: 'rs', tab: 10281, filtro: 'médio mensal', url: SID + '10281' + TRES },
  { id: 'moda', tema: 'Renda', titulo: 'Renda do trabalho: faixa mais comum, a moda (todas as idades)', fmt: 'txt', tab: 10292, moda: 1, url: SID + '10292' + TRES + '/v/4090/p/last/c2/6794/c11915/all' },
  { id: 'escola', tema: 'Estudos', titulo: 'Quem estuda (18 a 24 anos)', fmt: 'pct', tab: 7138, url: SID + '7138' + BR_MG + '/v/10276/p/last/c2/6794/c58/100052' },
  { id: 'superior', tema: 'Estudos', titulo: 'Faz ou fez faculdade (18 a 24 anos)', fmt: 'pct', tab: 7142, url: SID + '7142' + BR_MG + '/v/10282/p/last/c86/95251/c871/47819' },
  { id: 'nemnem', tema: 'Estudos', titulo: 'Não estuda nem trabalha (18 a 24 anos)', fmt: 'pct', tab: 7205, url: SID + '7205/n1/all/v/10315/p/last/c58/100052/c876/47981' },
  { id: 'selic', tema: 'Dinheiro', titulo: 'Selic, juros básicos ao ano', fmt: 'pct', bcb: 432 },
  { id: 'cdi', tema: 'Dinheiro', titulo: 'CDI ao ano', fmt: 'pct', bcb: 4389 },
  { id: 'ipca', tema: 'Dinheiro', titulo: 'Inflação (IPCA) em 12 meses', fmt: 'pct', bcb: 13522 },
  { id: 'poup', tema: 'Dinheiro', titulo: 'Poupança, rendimento ao mês', fmt: 'pct', bcb: 195 },
  { id: 'minimo', tema: 'Dinheiro', titulo: 'Salário mínimo', fmt: 'rs', bcb: 1619 },
  { id: 'endiv', tema: 'Dinheiro', titulo: 'Dívida das famílias sobre a renda de um ano', fmt: 'pct', bcb: 29037 },
  { id: 'compr', tema: 'Dinheiro', titulo: 'Parte da renda das famílias que vai para dívidas', fmt: 'pct', bcb: 29034 },
  { id: 'inad', tema: 'Dinheiro', titulo: 'Inadimplência das pessoas nos bancos', fmt: 'pct', bcb: 21084 },
  { id: 'salcid', tema: 'Bens e cidade', titulo: 'Salário médio formal em Jacutinga (MG)', fmt: 'rs', tab: 9509, url: SID + '9509/n6/3134905/v/10143/p/last' }
];
const urlVivo = x => x.bcb ? `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${x.bcb}/dados/ultimos/1?formato=json` : x.url;
const linkVivo = x => x.bcb ? `https://www3.bcb.gov.br/sgspub/consultarvalores/consultarValoresSeries.do?method=consultarGraficoPorId&hdOidSeriesSelecionadas=${x.bcb}` : 'https://sidra.ibge.gov.br/tabela/' + x.tab;
/* o IBGE manda o cabeçalho na primeira linha; a ordem das colunas muda de tabela para tabela */
function lerSidra(x, j) {
  if (!Array.isArray(j) || j.length < 2) throw new Error('vazio');
  const h = j[0], cols = Object.keys(h).filter(k => /^D\d+N$/.test(k));
  const col = re => cols.find(k => re.test(h[k]));
  const local = col(/^Brasil|^Município|^Grande Região/), periodo = col(/^(Trimestre|Ano)$/), idade = col(/^Grupo de idade/), vari = col(/^Variável/), classe = col(/^Classes/);
  let linhas = j.slice(1).map(r => ({ local: r[local] || 'Brasil', periodo: r[periodo] || '', idade: idade ? r[idade] : '', vari: r[vari] || '', classe: classe ? r[classe] : '', v: Number(r.V) })).filter(l => Number.isFinite(l.v));
  if (x.filtro) linhas = linhas.filter(l => l.vari.includes(x.filtro));
  if (x.moda) {
    const top = new Map();
    for (const l of linhas) if (l.classe && l.classe !== 'Total' && (!top.has(l.local) || l.v > top.get(l.local).v)) top.set(l.local, l);
    linhas = [...top.values()].map(l => ({ ...l, v: l.classe }));
  }
  if (!linhas.length) throw new Error('vazio');
  return linhas.map(({ local, periodo, idade, v }) => ({ local, periodo, idade, v }));
}
function lerBcb(j) {
  const u = Array.isArray(j) && j[j.length - 1], v = u && Number(u.valor);
  if (!u || !Number.isFinite(v)) throw new Error('vazio');
  return [{ local: 'Brasil', periodo: '', idade: '', v }];
}
async function baixarVivo(x) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
  try {
    const r = await fetch(urlVivo(x), { signal: c.signal, referrerPolicy: 'no-referrer', cache: 'no-store' });
    if (!r.ok) throw new Error('erro ' + r.status);
    const j = await r.json();
    return x.bcb ? lerBcb(j) : lerSidra(x, j);
  } finally { clearTimeout(t); }
}
const faixaDe = i => i < 18 ? '14 a 17 anos' : i <= 24 ? '18 a 24 anos' : i <= 39 ? '25 a 39 anos' : i <= 59 ? '40 a 59 anos' : '60 anos ou mais';
const FAIXAS = ['14 a 17 anos', '18 a 24 anos', '25 a 39 anos', '40 a 59 anos', '60 anos ou mais'];
const fmtVivo = (f, v) => f === 'txt' ? String(v) : f === 'rs' ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : v.toLocaleString('pt-BR', { maximumFractionDigits: 4 }) + '%';

/* ---------- guarda e tela ---------- */
/* valores do Banco Central lidos em 30/12/2026, só para não ficar vazio se a primeira consulta falhar */
const RESERVA = { selic: 13.75, cdi: 13.65, ipca: 4.82, poup: 0.6399, minimo: 1621, endiv: 50.14, compr: 28.92, inad: 6.26 };
let vivo = { d: {} }, buscandoVivo = false, tentouVivo = 0, faixaSel = '';
try { const s = JSON.parse(localStorage.getItem('rumo_vivo')); if (s && s.d) vivo = s; } catch (e) { }
for (const [id, v] of Object.entries(RESERVA)) if (!vivo.d[id]) vivo.d[id] = { l: [{ local: 'Brasil', periodo: '', idade: '', v }], em: '2026-12-30' };
/* uma vez por dia; o que falhar fica com o último valor e tenta de novo depois */
async function atualizarVivo(manual) {
  if (buscandoVivo || !navigator.onLine) { if (manual) aviso(buscandoVivo ? 'Já estou atualizando.' : 'Sem internet agora.'); return; }
  if (!manual && (vivo.dia === hoje() || Date.now() - tentouVivo < 36e5)) return;
  buscandoVivo = true; tentouVivo = Date.now(); let falhas = 0;
  await Promise.all(VIVO.map(async x => { try { vivo.d[x.id] = { l: await baixarVivo(x), em: hoje() }; } catch (e) { falhas++; } }));
  buscandoVivo = false;
  if (!falhas) vivo.dia = hoje();
  try { localStorage.setItem('rumo_vivo', JSON.stringify(vivo)); } catch (e) { }
  if (!locked && tela === 'guia' && !aberta && !$('#dlg').open) render();
  if (manual) aviso(falhas ? `${VIVO.length - falhas} de ${VIVO.length} fontes responderam.` : 'Tudo atualizado.');
}
addEventListener('online', () => atualizarVivo());
function cartaoVivo(x, faixa) {
  const d = vivo.d[x.id];
  const fonte = `<small class="mute">${x.bcb ? 'Banco Central' : 'IBGE'}${d ? ' · conferido em ' + dataBR(d.em) : ''}<br><a href="${linkVivo(x)}" target="_blank" rel="noopener noreferrer">Abrir a fonte</a></small>`;
  if (!d) return `<section class="card"><p style="margin-top:0">${x.titulo}</p><p class="mute small">${buscandoVivo ? 'Buscando…' : 'Ainda sem dado. Toque em Atualizar agora.'}</p>${fonte}</section>`;
  const sel = x.idade ? d.l.filter(l => l.idade === faixa) : d.l;
  const linhas = sel.map(l => `<div class="row"><span>${esc(l.local)}<br><small class="mute">${esc(l.periodo)}</small></span><b>${esc(fmtVivo(x.fmt, l.v))}</b></div>`).join('') || '<p class="mute small">Sem número para essa faixa.</p>';
  const todas = x.idade ? `<details><summary>Todas as idades</summary>${d.l.map(l => `<div class="row small"><span>${esc(l.idade)} · ${esc(l.local)}</span><b>${esc(fmtVivo(x.fmt, l.v))}</b></div>`).join('')}</details>` : '';
  return `<section class="card"><p style="margin-top:0"><b>${x.titulo}</b></p>${x.idade ? `<span class="tag">${esc(faixa)}</span>` : ''}${linhas}${todas}${fonte}</section>`;
}
const MEDIAS = ['renda', 'media', 'salcid'];
function guiaVivo(tema, anos) {
  const minha = anos ? faixaDe(anos) : '18 a 24 anos', faixa = faixaSel || minha;
  const l = VIVO.filter(x => x.tema === tema);
  const q = encodeURIComponent(`${tema} jovens de ${faixa} Brasil ${new Date().getFullYear()}`);
  return `<section class="card" style="margin-bottom:12px"><h2>Mais recente sobre ${esc(tema.toLowerCase())}</h2><p class="small mute">Abre uma busca só com o que saiu no último ano, para ${esc(faixa)}.</p><div class="acts"><a class="btn" href="https://www.google.com/search?q=${q}&tbs=qdr:y&hl=pt-BR" target="_blank" rel="noopener noreferrer">Pesquisar na internet</a><a class="btn" href="https://news.google.com/search?q=${q}&hl=pt-BR&gl=BR&ceid=BR%3Apt-419" target="_blank" rel="noopener noreferrer">Ver notícias</a></div></section>
  ${l.some(x => x.idade) ? `<div class="chips">${FAIXAS.map(f => `<button data-a="faixa" data-f="${f}" aria-pressed="${f === faixa}">${f}${f === minha ? ' (sua)' : ''}</button>`).join('')}</div>` : ''}
  ${l.length ? `<h2>Atualizado sozinho, todo dia</h2><div class="grid">${l.filter(x => !MEDIAS.includes(x.id)).map(x => cartaoVivo(x, faixa)).join('')}</div>${l.some(x => MEDIAS.includes(x.id)) ? `<details class="medias"><summary>Ver as médias (puxadas para cima por salários altos)</summary><div class="grid">${l.filter(x => MEDIAS.includes(x.id)).map(x => cartaoVivo(x, faixa)).join('')}</div></details>` : ''}<div class="acts"><button data-a="atualizarVivo">Atualizar agora</button></div><p class="small mute">Cada órgão publica no seu ritmo: o app confere todo dia e mostra o período de cada número.</p>` : ''}`;
}
