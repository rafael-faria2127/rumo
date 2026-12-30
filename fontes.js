(async () => {
  const s = document.getElementById('s'), out = [];
  const um = async (nome, f) => { try { out.push('OK   ' + nome + ': ' + await f()); } catch (e) { out.push('FALHA ' + nome + ': ' + e.message); } };
  await Promise.all(VIVO.map(x => um(x.id, async () => { const l = await baixarVivo(x); return l.filter(a => !a.idade || a.idade === '18 a 24 anos').map(a => `${a.local} ${fmtVivo(x.fmt, a.v)} (${a.periodo})`).join(' | '); })));
  await um('fipe', async () => { const r = await fetch('https://parallelum.com.br/fipe/api/v1/motos/marcas/80/modelos/8071/anos/2021-5'); const j = await r.json(); return j.Valor + ' ' + j.MesReferencia; });
  s.textContent = out.sort().join('\n') + '\nFIM';
})();
(async () => {
  const s = document.createElement('pre'); document.body.appendChild(s);
  const u = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.13522/dados/ultimos/1?formato=json';
  for (const [nome, o] of [['simples', {}], ['sem-cache', { cache: 'no-store' }], ['sem-referrer', { referrerPolicy: 'no-referrer' }]]) {
    try { const r = await fetch(u, o); s.textContent += `${nome}: ${r.status} ${(await r.text()).slice(0, 80)}\n`; } catch (e) { s.textContent += `${nome}: ${e.message}\n`; }
  }
  s.textContent += 'FIMBCB';
})();
