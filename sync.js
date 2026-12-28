// Login e sincronizacao com o Supabase, direto pela API (sem biblioteca).
// O aparelho continua sendo o dono dos dados: sem internet tudo funciona, e depois se junta.
(() => {
  const { url, chave } = CAPI_BANCO, ligado = !!(url && chave), A = () => window.capiApp;
  const le = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, poe = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  let ses = ligado ? le('capi:sessao') : null, base = le('capi:base'), situacao = '', rodando = false, denovo = false, timer;
  const guardaSes = r => { ses = r && { token: r.access_token, refresh: r.refresh_token, ate: Date.now() + (r.expires_in - 60) * 1000, id: r.user.id, email: r.user.email }; poe('capi:sessao', ses); };
  const guardaBase = b => { base = b; poe('capi:base', b); };
  class Falha extends Error { constructor(tipo, msg) { super(msg || tipo); this.tipo = tipo; } }

  async function pede(cam, o = {}, token) {
    let r; const ab = new AbortController(), t = setTimeout(() => ab.abort(), 15000);
    try { r = await fetch(url.replace(/\/$/, '') + cam, { ...o, signal: ab.signal, headers: { apikey: chave, ...(token ? { Authorization: 'Bearer ' + token } : {}), 'Content-Type': 'application/json', ...o.headers } }); } catch { throw new Falha('rede'); } finally { clearTimeout(t); }
    const c = await r.json().catch(() => null);
    if (!r.ok) throw new Falha(r.status === 401 || r.status === 403 ? 'acesso' : r.status === 429 ? 'muitas' : r.status >= 500 ? 'rede' : 'recusou', c?.error_code || c?.code || c?.msg);
    return c;
  }
  const auth = (cam, corpo, m = 'POST', token) => pede('/auth/v1/' + cam, { method: m, body: JSON.stringify(corpo) }, token);
  async function token() {
    if (Date.now() < ses.ate) return ses.token;
    const renova = async () => { const s = le('capi:sessao'); if (s && Date.now() < s.ate) { ses = s; return; } try { guardaSes(await auth('token?grant_type=refresh_token', { refresh_token: ses.refresh })); } catch (e) { if (e.tipo !== 'rede' && e.tipo !== 'muitas') { guardaSes(null); throw new Falha('saiu'); } throw e; } };
    navigator.locks ? await navigator.locks.request('capi-sessao', renova) : await renova();
    return ses.token;
  }
  const linha = async (o, q = '') => pede(`/rest/v1/estado?user_id=eq.${ses.id}${q}`, { ...o, headers: { Prefer: 'return=representation' } }, await token());

  // escolha: 'conta' ou 'aparelho', so no primeiro encontro quando os dois lados ja tem dados.
  async function rodada(escolha) {
    const D = A().D, [r] = await linha({ method: 'GET' }, '&select=rev,dados'), S = A().ler();
    if (base && base.id !== ses.id) guardaBase(null);
    if (!r) {
      if (!S) return;
      const t = JSON.stringify(S); await pede('/rest/v1/estado', { method: 'POST', body: JSON.stringify({ dados: t, rev: 1 }), headers: { Prefer: 'return=representation' } }, await token());
      return guardaBase({ id: ses.id, rev: 1, dados: JSON.parse(t) });
    }
    let la; try { la = JSON.parse(r.dados); } catch {} if (!D.valido(la)) throw new Falha('dados'); la = D.atualizar(la);
    let meu = S;
    if (!S) meu = la;
    else if (!base) { if (!escolha) throw new Falha('escolher'); meu = escolha === 'conta' ? la : S; }
    else if (r.rev !== base.rev) meu = D.juntar(base.dados, S, la);
    const t = JSON.stringify(meu);
    if (meu !== S && t !== JSON.stringify(S)) A().trocar(JSON.parse(t));
    if (t === JSON.stringify(la)) return guardaBase({ id: ses.id, rev: r.rev, dados: la });
    const ok = await linha({ method: 'PATCH', body: JSON.stringify({ dados: t, rev: r.rev + 1, mudou: new Date().toISOString() }) }, `&rev=eq.${r.rev}`);
    // Outro aparelho gravou no meio: guarda o que ja foi juntado e tenta outra vez.
    guardaBase(ok.length ? { id: ses.id, rev: r.rev + 1, dados: JSON.parse(t) } : { id: ses.id, rev: r.rev, dados: la });
    if (!ok.length) denovo = true;
  }
  let atual = null;
  // Quem chamar no meio de uma rodada espera por ela, e ela da mais uma volta.
  function sincronizar(escolha) {
    if (!ses) return Promise.resolve();
    if (rodando) { denovo = true; return atual; }
    return atual = fazer(escolha);
  }
  async function fazer(escolha) {
    rodando = true; let n = 0;
    try { do { denovo = false; await rodada(escolha); escolha = null; } while (denovo && ++n < 5); situacao = 'ok'; if (denovo) mudou(); mandarAgenda().catch(e => console.warn('agenda', e.tipo)); }
    catch (e) { situacao = e.tipo || 'erro'; if (!e.tipo) console.error(e); if (e.tipo === 'escolher') perguntar(); if (e.tipo === 'saiu') A().avisar('Sua sessão acabou', abrir, 'Entrar'); }
    finally { rodando = false; }
    const aberta = document.querySelector('#folha[open]'); if (!aberta && document.querySelector('[data-a=sync]')) A().pintar();
  }
  function mudou() { if (!ses) return; if (rodando) denovo = true; clearTimeout(timer); timer = setTimeout(() => sincronizar(), 1200); }

  const TXT = { ok: 'Tudo salvo na conta', rede: 'Sem conexão, envia depois', escolher: 'Falta escolher os dados', dados: 'Os dados da conta não abriram', muitas: 'Muitas tentativas, espere um pouco' };
  function perguntar() {
    A().abrir('<p class="nota">Esta conta já tem dados, e este aparelho também. Qual deles vale daqui para a frente? O outro será substituído.</p><div class="pilha" style="margin-top:16px"><button class="grande" data-s="conta">Usar os da conta</button><button class="grande neutro" data-s="aparelho">Usar os deste aparelho</button></div>', 'Quais dados usar?');
  }
  function entrar() {
    A().form('Entrar', '<label class="campo"><span>E-mail</span><input id="y-email" type="email" autocomplete="username" autocapitalize="none" inputmode="email"></label><label class="campo"><span>Senha</span><input id="y-senha" type="password" autocomplete="current-password"></label>', 'Entrar', async () => {
      const g = id => document.getElementById(id).value, email = g('y-email').trim(), senha = g('y-senha'), b = document.querySelector('#folha .grande');
      if (!email || !senha) return A().erro('Preencha o e-mail e a senha.');
      b.disabled = true; b.textContent = 'Entrando...';
      try { guardaSes(await auth('token?grant_type=password', { email, password: senha })); } catch (e) {
        b.disabled = false; b.textContent = 'Entrar';
        return A().erro(e.tipo === 'rede' ? 'Sem conexão com o servidor. Tente de novo.' : e.tipo === 'muitas' ? 'Muitas tentativas. Espere um pouco.' : 'E-mail ou senha não conferem.');
      }
      A().fechar(async () => { await sincronizar(); if (situacao === 'ok') { A().pintar(); A().avisar('Conta conectada'); } });
    }, '<button type="button" class="grande neutro" data-s="esqueci">Esqueci a senha</button>');
  }
  function esqueci() {
    A().form('Recuperar senha', '<label class="campo"><span>E-mail</span><input id="y-email" type="email" autocomplete="username" autocapitalize="none" inputmode="email"></label><p class="nota">Você recebe um link para criar outra senha.</p>', 'Enviar link', async () => {
      const email = document.getElementById('y-email').value.trim(); if (!email) return A().erro('Coloque o e-mail.');
      try { await auth('recover?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { email }); } catch (e) { return A().erro(e.tipo === 'rede' ? 'Sem conexão. Tente de novo.' : 'Não deu para enviar agora. Tente mais tarde.'); }
      A().fechar(() => { A().pintar(); A().avisar('Se o e-mail tiver conta, o link chega em instantes'); });
    });
  }
  function novaSenha(t) {
    A().form('Criar nova senha', '<label class="campo"><span>Nova senha</span><input id="y-senha" type="password" autocomplete="new-password"></label>', 'Salvar senha', async () => {
      const s = document.getElementById('y-senha').value; if (s.length < 8) return A().erro('Use pelo menos 8 caracteres.');
      try { await auth('user', { password: s }, 'PUT', t); } catch (e) { return A().erro(e.tipo === 'rede' ? 'Sem conexão. Tente de novo.' : 'O link venceu. Peça outro.'); }
      A().fechar(() => { A().pintar(); A().avisar('Senha trocada. Agora é só entrar no app.'); });
    });
  }
  function abrir() {
    if (!ses) return entrar();
    A().abrir(`<p class="nota">${A().esc(ses.email)}<br>${TXT[situacao] || 'Conectando...'}</p><div class="pilha" style="margin-top:16px"><button class="grande" data-s="agora">Sincronizar agora</button><button class="grande neutro" data-s="sair">Sair da conta</button></div>`, 'Sua conta');
  }

  /* ---------- avisos no celular ---------- */
  const podePush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const solto = () => /iPhone|iPad|iPod/.test(navigator.userAgent) && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches);
  const comAviso = () => le('capi:avisos') === true && podePush() && Notification.permission === 'granted';
  const funcao = async acao => pede('/functions/v1/avisar', { method: 'POST', body: JSON.stringify({ acao }) }, await token());
  async function registrar() {
    const reg = await navigator.serviceWorker.ready; let i = await reg.pushManager.getSubscription();
    if (!i) i = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob((await funcao('chave')).publica.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) });
    const j = i.toJSON();
    await pede('/rest/v1/aparelhos?on_conflict=endpoint', { method: 'POST', body: JSON.stringify({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }), headers: { Prefer: 'resolution=merge-duplicates,return=representation' } }, await token());
    poe('capi:avisos', true);
  }
  let ultimaAgenda = '';
  async function mandarAgenda() {
    const S = A().ler(); if (!ses || !S || !comAviso()) return;
    const D = A().D, agora = new Date(), l = D.agenda(S, D.hoje(), c => S.oculto ? 'Valor no app' : A().val(c))
      .map(x => { const d = D.data(x.dia); d.setHours(x.hora); return { chave: x.chave, quando: d.toISOString(), titulo: x.titulo.slice(0, 110), corpo: x.corpo.slice(0, 280) }; }).filter(x => new Date(x.quando) > agora);
    const t = JSON.stringify(l); if (t === ultimaAgenda) return;
    await pede('/rest/v1/rpc/guardar_avisos', { method: 'POST', body: JSON.stringify({ lista: l }) }, await token()); ultimaAgenda = t;
  }
  async function desligar(t) {
    poe('capi:avisos', null); ultimaAgenda = '';
    const i = podePush() && await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (!i) return;
    await pede('/rest/v1/aparelhos?endpoint=eq.' + encodeURIComponent(i.endpoint), { method: 'DELETE' }, t || await token()).catch(() => {}); await i.unsubscribe();
  }
  function avisos() {
    if (solto()) return A().abrir('<p class="nota">No iPhone, os avisos só funcionam na Capi instalada. Abra pelo ícone da tela de início e volte aqui.</p>', 'Avisos no celular');
    if (!podePush()) return A().abrir('<p class="nota">Este navegador não recebe avisos. No iPhone, precisa do iOS 16.4 ou mais novo.</p>', 'Avisos no celular');
    if (!ses) return A().abrir('<p class="nota">Os avisos saem da sua conta. Entre nela primeiro.</p><button class="grande" data-a="sync" style="margin-top:16px">Entrar na conta</button>', 'Avisos no celular');
    if (Notification.permission === 'denied') return A().abrir('<p class="nota">Os avisos da Capi estão bloqueados. No iPhone: Ajustes, Notificações, Capi, Permitir Notificações.</p>', 'Avisos no celular');
    if (!comAviso()) return A().abrir('<p class="nota">A Capi avisa quando uma conta está para vencer e quando cai dinheiro. Você escolhe o que quer receber.</p><p class="erro" role="alert"></p><button class="grande" data-s="ligar" style="margin-top:16px">Ativar avisos</button>', 'Avisos no celular');
    const p = A().ler().avisos, l = A().ligado;
    A().form('Avisos no celular', l('v-contas', 'Contas e faturas', 'Na véspera, no dia e se atrasar, às 9h', p.contas) + l('v-entradas', 'Dinheiro que entra', 'Salário, outros ganhos e acontecimentos', p.entradas) + l('v-diario', 'Lembrete para anotar', 'Todo dia às 20h', p.diario), 'Salvar', () => {
      const n = { contas: A().on('v-contas'), entradas: A().on('v-entradas'), diario: A().on('v-diario') };
      A().mudar(s => { s.avisos = n; }); A().fechar(() => { A().pintar(); A().avisar('Avisos salvos'); });
    }, '<button type="button" class="grande neutro" data-s="teste">Enviar um teste</button><button type="button" class="grande perigo" data-s="desligar">Desligar avisos</button>');
  }
  async function ligar(b) {
    // O pedido de permissao precisa vir direto do toque: nada pode ser esperado antes dele.
    const pedido = Notification.requestPermission(); b.disabled = true; b.textContent = 'Ativando...';
    try { if (await pedido !== 'granted') return avisos(); await registrar(); await mandarAgenda(); A().fechar(() => { A().pintar(); avisos(); }); }
    catch (e) { console.error(e); b.disabled = false; b.textContent = 'Tentar de novo'; A().erro(e.tipo === 'rede' ? 'Sem conexão. Tente de novo.' : 'Não deu para ativar agora.'); }
  }
  async function testar(b) {
    b.disabled = true; b.textContent = 'Enviando...';
    try { await registrar(); const { aparelhos: l } = await funcao('teste'); b.textContent = l.some(x => x >= 200 && x < 300) ? 'Enviado, chega em instantes' : `Não foi entregue (${l.join(', ') || 'sem aparelho'})`; } catch { b.textContent = 'Não deu certo, tente de novo'; }
    setTimeout(() => { b.disabled = false; }, 3000);
  }

  async function sair() { const s = ses; if (s && comAviso()) desligar(s.token).catch(() => {}); poe('capi:avisos', null); guardaSes(null); guardaBase(null); situacao = ''; if (s) auth('logout?scope=local', {}, 'POST', s.token).catch(() => {}); }
  document.addEventListener('click', e => {
    const k = e.target.closest('[data-s]')?.dataset.s; if (!k || /^-?1$/.test(k)) return;
    const b = e.target.closest('[data-s]');
    if (k === 'ligar') ligar(b);
    if (k === 'teste') testar(b);
    if (k === 'desligar') A().fechar(async () => { await desligar().catch(() => {}); A().pintar(); A().avisar('Avisos desligados'); });
    if (k === 'esqueci') esqueci();
    if (k === 'conta' || k === 'aparelho') A().fechar(async () => { await sincronizar(k); A().pintar(); if (situacao === 'ok') A().avisar('Conta conectada'); });
    if (k === 'agora') A().fechar(async () => { await sincronizar(); A().pintar(); A().avisar(TXT[situacao] || 'Não deu certo agora'); });
    if (k === 'sair') { sair(); A().fechar(() => { A().pintar(); A().avisar('Você saiu. Os dados continuam neste aparelho.'); }); }
  });
  window.capiSync = {
    avisos, textoAvisos: () => comAviso() ? 'Ligados' : 'Contas, faturas e dinheiro que entra',
    ligado, mudou, abrir, sincronizar, dentro: () => !!ses,
    linha: () => ligado ? (ses ? ['Sua conta', TXT[situacao] || 'Conectando...', true] : ['Entrar na conta', 'Salvar na internet e usar em outro aparelho']) : null,
    esquecer: () => { sair(); },
  };
  if (!ligado) return;
  const h = new URLSearchParams(location.hash.slice(1));
  addEventListener('load', () => setTimeout(() => { if (h.get('type') === 'recovery' && h.get('access_token')) { history.replaceState(null, '', location.pathname); novaSenha(h.get('access_token')); } else sincronizar(); }, 900));
  addEventListener('online', () => sincronizar());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); });
})();
