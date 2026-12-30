/* Contas e mesclagem, sem tela. Também roda no Node para os testes. */
const AREAS = ['Finanças', 'Estudos', 'Carreira', 'Bens', 'Saúde', 'Pessoal', 'Relacionamentos', 'Lazer'];
const TIPOS = { dinheiro: 'Dinheiro', numero: 'Número', etapas: 'Etapas', habito: 'Hábito' };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const hoje = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const dia = s => new Date(s + 'T12:00:00');
const vazio = () => ({ v: 1, metas: [], revisoes: [], rodas: [], apagados: {} });
const lancs = m => [...(m.lancs || [])].sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
/* lançamento com saldo:true substitui o valor; sem isso, soma */
const atual = m => Math.round(lancs(m).reduce((s, l) => l.saldo ? l.v : s + l.v, m.inicio || 0) * 100) / 100;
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
  for (const src of [a, b]) for (const [id, t] of Object.entries(src.apagados || {})) out.apagados[id] = Math.max(t, out.apagados[id] || 0);
  for (const k of ['metas', 'revisoes', 'rodas']) {
    const map = new Map();
    for (const x of [...(a[k] || []), ...(b[k] || [])]) { const y = map.get(x.id); if (!y || (x.t || 0) > (y.t || 0)) map.set(x.id, x); }
    out[k] = [...map.values()].filter(x => !(out.apagados[x.id] >= (x.t || 0))).sort((x, y) => x.id.localeCompare(y.id));
  }
  return out;
}
/* confere um backup antes de aceitar */
function valido(d) {
  const id = x => x && typeof x.id === 'string' && /^[\w-]{1,40}$/.test(x.id);
  const data = s => !s || /^\d{4}-\d\d-\d\d$/.test(s);
  return !!d && Array.isArray(d.metas) && d.metas.every(m => id(m) && typeof m.titulo === 'string' && TIPOS[m.tipo] && data(m.prazo) && data(m.criada) && data(m.feita) && AREAS.includes(m.area) && /^(\d{4})?$/.test(m.anual || '') && [m.alvo, m.inicio, m.vezes].every(v => v === undefined || Number.isFinite(v))
    && (m.lancs || []).every(l => id(l) && Number.isFinite(l.v) && data(l.data)) && (m.passos || []).every(p => id(p) && typeof p.nome === 'string') && (m.dias || []).every(x => x && data(x)))
    && (d.revisoes || []).every(r => id(r) && data(r.data)) && (d.rodas || []).every(r => id(r) && data(r.data) && Array.isArray(r.notas) && r.notas.every(Number.isFinite));
}
/* metas do ano: o balanço só é perguntado a partir de dezembro */
const pedeBalanco = (m, h = hoje()) => !!m.anual && !m.balanco && !m.feita && h >= m.anual + '-12-01';
if (typeof module !== 'undefined') module.exports = { atual, progresso, ritmo, mesclar, valido, vazio, semana, pedeBalanco };
