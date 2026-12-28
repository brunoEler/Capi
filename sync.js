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
    try { do { denovo = false; await rodada(escolha); escolha = null; } while (denovo && ++n < 5); situacao = 'ok'; if (denovo) mudou(); }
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
  async function sair() { const s = ses; guardaSes(null); guardaBase(null); situacao = ''; if (s) auth('logout?scope=local', {}, 'POST', s.token).catch(() => {}); }
  document.addEventListener('click', e => {
    const k = e.target.closest('[data-s]')?.dataset.s; if (!k || /^-?1$/.test(k)) return;
    if (k === 'esqueci') esqueci();
    if (k === 'conta' || k === 'aparelho') A().fechar(async () => { await sincronizar(k); A().pintar(); if (situacao === 'ok') A().avisar('Conta conectada'); });
    if (k === 'agora') A().fechar(async () => { await sincronizar(); A().pintar(); A().avisar(TXT[situacao] || 'Não deu certo agora'); });
    if (k === 'sair') { sair(); A().fechar(() => { A().pintar(); A().avisar('Você saiu. Os dados continuam neste aparelho.'); }); }
  });
  window.capiSync = {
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
