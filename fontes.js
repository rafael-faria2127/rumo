(async () => {
  const s = document.getElementById('s'), out = [];
  const um = async (nome, f) => { try { out.push('OK   ' + nome + ': ' + await f()); } catch (e) { out.push('FALHA ' + nome + ': ' + e.message); } };
  await Promise.all(VIVO.map(x => um(x.id, async () => { const l = await baixarVivo(x); return l.filter(a => !a.idade || a.idade === '18 a 24 anos').map(a => `${a.local} ${fmtVivo(x.fmt, a.v)} (${a.periodo})`).join(' | '); })));
  await um('fipe', async () => { const r = await fetch('https://parallelum.com.br/fipe/api/v1/motos/marcas/80/modelos/8071/anos/2021-5'); const j = await r.json(); return j.Valor + ' ' + j.MesReferencia; });
  s.textContent = out.sort().join('\n') + '\nFIM';
})();
