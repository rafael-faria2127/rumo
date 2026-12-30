/* Contas e mesclagem, sem tela. Também roda no Node para os testes. */
const AREAS = ['Finanças', 'Estudos', 'Carreira', 'Bens', 'Saúde', 'Pessoal', 'Relacionamentos', 'Lazer'];
const TIPOS = { dinheiro: 'Dinheiro', numero: 'Número', etapas: 'Etapas', habito: 'Hábito' };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const hoje = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const dia = s => new Date(s + 'T12:00:00');
const vazio = () => ({ v: 1, perfil: null, metas: [], revisoes: [], rodas: [], apagados: {} });
const lancs = m => [...(m.lancs || [])].sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
/* bens (moto, carro): valor FIPE menos o que ainda se deve */
const bensTotal = m => Math.round((m.bens || []).reduce((s, b) => s + b.valor - (b.divida || 0), 0) * 100) / 100;
const dinheiro = m => Math.round(lancs(m).reduce((s, l) => l.saldo ? l.v : s + l.v, m.inicio || 0) * 100) / 100;
/* lançamento com saldo:true substitui o valor; sem isso, soma */
/* veículos só entram na meta se a pessoa escolher o patrimônio total; sem escolha, só quando o título diz "total" */
const contaBens = m => m.comBens ?? /\btotal\b/i.test(m.titulo || '');
const atual = m => Math.round((dinheiro(m) + (contaBens(m) ? bensTotal(m) : 0)) * 100) / 100;
const semana = (s = hoje()) => { const d = dia(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return hoje(d); };
const feitosNaSemana = (m, h = hoje()) => (m.dias || []).filter(d => semana(d) === semana(h)).length;
function progresso(m, h = hoje()) {
  if (m.feita) return 1;
  const clamp = x => Math.max(0, Math.min(1, x || 0));
  if (m.tipo === 'dinheiro' || m.tipo === 'numero') return clamp(atual(m) / m.alvo);
  if (m.tipo === 'habito') return clamp(feitosNaSemana(m, h) / (m.vezes || 1));
  const p = m.passos || [];
  return p.length ? p.filter(x => x.ok).length / p.length : 0;
}
/* quanto falta por mês até o prazo e se está no ritmo (linha reta do começo ao prazo) */
function ritmo(m, h = hoje()) {
  if (m.feita || m.anual || !m.prazo || m.tipo === 'habito') return null;
  const dias = Math.round((dia(m.prazo) - dia(h)) / 864e5);
  const meses = Math.max(1, Math.ceil(dias / 30.44));
  const falta = m.alvo ? Math.max(0, m.alvo - atual(m)) : 0;
  const total = (dia(m.prazo) - dia(m.criada || h)) / 864e5;
  const esperado = total > 0 ? Math.max(0, Math.min(1, (total - dias) / total)) : 1;
  const ini = m.alvo ? Math.max(0, Math.min(1, (m.inicio || 0) / m.alvo)) : 0;
  const prog = progresso(m, h);
  return { dias, porMes: m.alvo ? falta / meses : 0, falta, situacao: prog >= 1 ? 'ok' : dias < 0 ? 'atrasada' : prog + .03 >= ini + (1 - ini) * esperado ? 'ok' : 'atras' };
}
/* une dois aparelhos: por item vence a alteração mais nova; apagados continuam apagados */
function mesclar(a, b) {
  const out = vazio();
  out.perfil = [a.perfil, b.perfil].filter(Boolean).sort((x, y) => (y.t || 0) - (x.t || 0))[0] || null;
  for (const src of [a, b]) for (const [id, t] of Object.entries(src.apagados || {})) out.apagados[id] = Math.max(t, out.apagados[id] || 0);
  for (const k of ['metas', 'revisoes', 'rodas']) {
    const map = new Map();
    for (const x of [...(a[k] || []), ...(b[k] || [])]) { const y = map.get(x.id); if (!y || (x.t || 0) > (y.t || 0)) map.set(x.id, x); }
    out[k] = [...map.values()].filter(x => !(out.apagados[x.id] >= (x.t || 0))).sort((x, y) => x.id.localeCompare(y.id));
  }
  return out;
}
/* só letras e números entram no endereço da consulta */
const fipeOk = f => !!f && ['motos', 'carros'].includes(f.tipo) && [f.marca, f.modelo, f.ano].every(x => /^[\d-]{1,12}$/.test(x));
const fipeUrl = f => `https://parallelum.com.br/fipe/api/v1/${f.tipo}/marcas/${f.marca}/modelos/${f.modelo}/anos/${f.ano}`;
/* "R$ 14.782,00" -> 14782 */
const fipeValor = s => Number(String(s).replace(/[^\d,]/g, '').replace(',', '.'));
/* confere um backup antes de aceitar */
function valido(d) {
  const id = x => x && typeof x.id === 'string' && /^[\w-]{1,40}$/.test(x.id);
  const data = s => !s || /^\d{4}-\d\d-\d\d$/.test(s);
  return !!d && (!d.perfil || (Number.isFinite(d.perfil.idade) && Number.isFinite(d.perfil.ano))) && Array.isArray(d.metas) && d.metas.every(m => id(m) && typeof m.titulo === 'string' && TIPOS[m.tipo] && data(m.prazo) && data(m.criada) && data(m.feita) && AREAS.includes(m.area) && /^(\d{4})?$/.test(m.anual || '') && [m.alvo, m.inicio, m.vezes].every(v => v === undefined || Number.isFinite(v))
    && (m.lancs || []).every(l => id(l) && Number.isFinite(l.v) && data(l.data)) && (m.passos || []).every(p => id(p) && typeof p.nome === 'string') && (m.dias || []).every(x => x && data(x)))
    && d.metas.every(m => !m.bens || (Array.isArray(m.bens) && m.bens.every(b => id(b) && typeof b.nome === 'string' && Number.isFinite(b.valor) && (b.divida === undefined || Number.isFinite(b.divida)) && (!b.fipe || fipeOk(b.fipe)))))
    && (d.revisoes || []).every(r => id(r) && data(r.data)) && (d.rodas || []).every(r => id(r) && data(r.data) && Array.isArray(r.notas) && r.notas.every(Number.isFinite));
}
/* metas do ano: o balanço só é perguntado a partir de dezembro */
const pedeBalanco = (m, h = hoje()) => !!m.anual && !m.balanco && !m.feita && h >= m.anual + '-12-01';
const mediana = v => { if (!v.length) return null; const s = [...v].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
/* moda só existe quando algum valor se repete */
const moda = v => { const c = new Map(); v.forEach(x => c.set(x, (c.get(x) || 0) + 1)); const max = Math.max(0, ...c.values()); return max > 1 ? [...c].filter(x => x[1] === max).map(x => x[0]) : []; };
/* valor no fim de cada mês com registro, e a variação de um para o outro (em reais por mês) */
function variacoes(m) {
  const fim = new Map(); let v = m.inicio || 0;
  for (const l of lancs(m)) { v = l.saldo ? l.v : v + l.v; fim.set(l.data.slice(0, 7), v); }
  const p = [...fim], n = s => +s.slice(0, 4) * 12 + +s.slice(5);
  return p.slice(1).map((x, i) => Math.round((x[1] - p[i][1]) / (n(x[0]) - n(p[i][0])) * 100) / 100);
}
if (typeof module !== 'undefined') module.exports = { atual, progresso, ritmo, mesclar, valido, vazio, semana, pedeBalanco, mediana, moda, variacoes, bensTotal, contaBens, dinheiro, fipeOk, fipeUrl, fipeValor };
