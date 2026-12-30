/* Login Google + Firestore. Os dados sobem cifrados com a senha do app. */
const FB = { apiKey: 'AIzaSyDIO55YRJNBz5513cVov6cXyLOM5uiB8cE', authDomain: 'meu-treino-6b5ee.firebaseapp.com', projectId: 'meu-treino-6b5ee', storageBucket: 'meu-treino-6b5ee.firebasestorage.app', messagingSenderId: '658784412242', appId: '1:658784412242:web:2c5631e66b817dbf3d358b' };
let fb = null, user = null, msg = '', timer = null, unsub = null, ultimo = 0, corrente = Promise.resolve();
const ref = () => fb.firestore().collection('usuarios').doc(user.uid).collection('partes').doc('metas');
const redesenha = () => { if (!locked && !$('#dlg').open && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) render(); };
const agenda = ms => { clearTimeout(timer); if (user && !locked) timer = setTimeout(() => corrente = corrente.then(sincroniza), ms); };

window.cloudBox = () => `<section class="card"><h2>Conta Google</h2>${user
  ? `<p class="small">${esc(user.email || '')}<br>${esc(msg || 'Sincronizando…')}</p><div class="acts"><button class="pri" data-a="sincronizar">Sincronizar agora</button><button data-a="sair">Sair da conta</button></div>`
  : `<p class="small mute">Use no celular e no PC ao mesmo tempo, com a mesma senha do app nos dois.${msg ? '<br>' + esc(msg) : ''}</p><button class="pri" data-a="google">Entrar com Google</button><details><summary>Sua conta não aparece?</summary><p class="small">Abra este app no Chrome, entre em gmail.com com sua conta e tente de novo.</p></details>`}</section>`;
A.google = () => {
  if (!fb) { carrega(); return aviso('Sem conexão com o login. Verifique a internet e tente de novo.'); }
  picking = Date.now();
  const g = new firebase.auth.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' });
  fb.auth().signInWithPopup(g).catch(e => { if (!/popup-closed|cancelled-popup/.test(e.code || '')) aviso(e.code === 'auth/popup-blocked' ? 'Libere os pop-ups deste site.' : 'Não foi possível entrar (' + (e.code || e.message) + ').'); });
};
A.sincronizar = () => { agenda(0); aviso('Sincronizando…'); };
A.sair = () => { if (confirm('Sair? Os dados continuam neste aparelho.')) fb.auth().signOut(); };

/* trocar a senha deste aparelho por outra (a da conta) abriria o saldo: só com o dono confirmando */
async function donoConfirma() {
  if (!db.metas.some(secreta)) return true;
  if (temDigital()) return confirmaDigital();
  return prompt('Para proteger o saldo, digite a senha atual do Rumo neste aparelho:') === secret;
}
/* dados da nuvem cifrados com outra senha ou outro "tempero": tenta a senha atual, senão pergunta */
async function abreRemoto(r) {
  if (r.salt === b64(salt)) { try { return await abrirCofre(r, key); } catch (e) { } }
  const tenta = async pass => { const s = unb64(r.salt), k = await makeKey(pass, s), d = await abrirCofre(r, k); if (pass !== secret && !await donoConfirma()) throw new Error('nao-confirmado'); salt = s; key = k; if (pass !== secret) { secret = pass; localStorage.removeItem(BIO); } await gravar(); return d; };
  if (!trocou) { try { return await tenta(secret); } catch (e) { } }
  if (trocou) { const d = await abrirCofre(r, trocou.key).catch(() => null); if (d) return d; }
  const p = prompt('Os dados na sua conta usam outra senha. Digite a senha do outro aparelho:');
  if (p) { try { return await tenta(p); } catch (e) { aviso(e.message === 'nao-confirmado' ? 'Não confirmado. Os dados deste aparelho não mudaram.' : 'Senha incorreta.'); } }
  msg = 'Falta a senha do outro aparelho. Toque em Sincronizar agora.';
  return null;
}
/* ao trocar a senha aqui, a chave antiga ainda abre a cópia da nuvem para regravar */
let trocou = null, anterior = null;
window.onSenha = () => { trocou = anterior; agenda(500); };
async function sincroniza() {
  if (!user || locked || !key) return;
  if ($('#dlg').open) return agenda(3000);
  const u = user;
  try {
    const snap = await ref().get({ source: 'server' });
    if (locked || user !== u) return;
    const r = snap.exists ? snap.data() : null;
    let deles = null;
    if (r) { deles = await abreRemoto(r); if (!deles) return redesenha(); }
    if (locked) return;
    const dono = localStorage.getItem('rumo_dono');
    if (dono && dono !== u.uid && !confirm('Esta é outra conta Google. Juntar os dados deste aparelho com os dela?')) return fb.auth().signOut();
    localStorage.setItem('rumo_dono', u.uid);
    const antes = JSON.stringify(mesclar(db, vazio()));
    const junto = mesclar(db, deles || vazio());
    if (!r || r.salt !== b64(salt) || JSON.stringify(junto) !== JSON.stringify(mesclar(deles, vazio()))) {
      const blob = { ...await lacrar(junto), t: Date.now() };
      await fb.firestore().runTransaction(async tx => {
        const c = await tx.get(ref());
        if ((c.exists ? c.data().t : 0) !== (r ? r.t : 0)) throw new Error('mudou');
        tx.set(ref(), blob);
      });
      ultimo = blob.t; trocou = null;
    } else ultimo = r.t;
    if (locked) return;
    if (JSON.stringify(mesclar(db, vazio())) !== antes) return agenda(1000);
    if (JSON.stringify(junto) !== antes) { db = junto; await gravar(); }
    msg = 'Salvo na nuvem às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    redesenha();
    ligarSaldo();
  } catch (e) {
    if (e.message === 'mudou') return agenda(1000);
    console.warn(e);
    msg = e.code === 'permission-denied' ? 'A nuvem recusou o acesso.' : 'Sem conexão. Envio depois.';
    redesenha();
  }
}
function escuta() {
  unsub?.(); unsub = null;
  if (user && !locked) unsub = ref().onSnapshot(d => { if (d.exists && d.data().t !== ultimo && !d.metadata?.hasPendingWrites) agenda(500); }, () => { });
}
window.onSaved = () => { if (!trocou) anterior = { key }; agenda(2000); };
window.onOpen = () => { anterior = { key }; if (user) { escuta(); agenda(300); } };
window.onLock = () => { clearTimeout(timer); unsub?.(); unsub = null; msg = ''; trocou = anterior = null; };

const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(); }; document.head.appendChild(s); });
let carregando = false;
async function carrega() {
  if (fb || carregando || !location.protocol.startsWith('http')) return;
  carregando = true;
  try {
    for (const m of ['app', 'auth', 'firestore']) await script(`https://www.gstatic.com/firebasejs/13.5.1/firebase-${m}-compat.js`);
    fb = firebase.initializeApp(FB, 'metas');
    fb.auth().onAuthStateChanged(x => { user = x; msg = ''; if (x) { picking = 0; if (!locked) { escuta(); agenda(0); } } else { unsub?.(); unsub = null; } redesenha(); });
  } catch (e) { }
  carregando = false;
}
addEventListener('online', () => { carrega(); agenda(500); });
carrega();
