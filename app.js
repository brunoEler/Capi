{
  const D = Dados, $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
  const app = $('#app'), abas = $('#abas'), folha = $('#folha'), dentro = $('.folha-dentro'), aviso = $('#aviso'), alerta = $('#alerta');
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

  /* ---------- dinheiro: "3000" e tres mil reais, centavos so depois da virgula ---------- */
  const nf = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const brl = c => nf.format(c / 100).replace(/\u00a0/g, ' ');
  const val = c => S?.oculto ? 'R$ ••••' : brl(c);
  const ler = t => { const [i, d = ''] = String(t).replace(/[^\d,]/g, '').split(','); return Number(i.slice(0, 9) || 0) * 100 + Number((d + '00').slice(0, 2)); };
  function digitado(t) {
    const x = String(t).replace(/[^\d,]/g, ''), [i, ...r] = x.split(','), n = i.replace(/^0+(?=\d)/, '').slice(0, 9).replace(/\B(?=(\d{3})+$)/g, '.');
    return x.includes(',') ? (n || '0') + ',' + r.join('').slice(0, 2) : n;
  }
  const emTexto = c => c ? digitado(String(c / 100).replace('.', ',')).replace(/,(\d)$/, ',$10') : '';

  const CATS = {
    gasto: [['mercado', 'Mercado', 'shopping-cart'], ['comida', 'Comida', 'utensils'], ['transporte', 'Transporte', 'bus'], ['casa', 'Casa', 'house'],
      ['contas', 'Contas', 'zap'], ['assinaturas', 'Assinaturas', 'tv'], ['cartao', 'Cartão', 'credit-card'], ['compras', 'Compras', 'shirt'], ['lazer', 'Lazer', 'gamepad-2'],
      ['saude', 'Saúde', 'heart-pulse'], ['estudo', 'Estudo', 'graduation-cap'], ['pet', 'Pet', 'paw-print'], ['pessoas', 'Pessoas', 'users'], ['saque', 'Saque', 'banknote'], ['outros', 'Outros', 'ellipsis']],
    ganho: [['extra', 'Extra', 'briefcase'], ['pix', 'Pix', 'banknote'], ['presente', 'Presente', 'gift'], ['reembolso', 'Reembolso', 'undo-2'], ['entrou', 'Outros', 'ellipsis']],
  };
  // Acontecimentos: o que nao e de todo mes.
  const EVENTOS = { ganho: ['ferias', 'decimo', 'premio', 'venda', 'presente', 'extra'], gasto: ['viagem', 'festa', 'conserto', 'imposto', 'presente', 'saude', 'outros'] };
  CATS.cartao = CATS.gasto.filter(c => !/^(cartao|saque)$/.test(c[0]));
  const CAT = Object.fromEntries([...CATS.gasto, ...CATS.ganho, ['salario', 'Salário', 'wallet'], ['acerto', 'Correção', 'scale'], ['ferias', 'Férias', 'sun'], ['decimo', '13º salário', 'calendar-days'], ['premio', 'Prêmio', 'trophy'], ['venda', 'Venda', 'tag'], ['viagem', 'Viagem', 'plane'], ['festa', 'Festa', 'party-popper'], ['conserto', 'Conserto', 'wrench'], ['imposto', 'Imposto', 'receipt-text'], ['fatura', 'Fatura', 'credit-card'], ['meta', 'Meta', 'target']].map(([k, n, i]) => [k, { n, i }]));
  const cat = k => CAT[k] || CAT.outros;

  const fmt = o => new Intl.DateTimeFormat('pt-BR', o);
  const F = { dm: fmt({ day: 'numeric', month: 'short' }), sdm: fmt({ weekday: 'short', day: 'numeric', month: 'short' }), my: fmt({ month: 'long', year: 'numeric' }), m: fmt({ month: 'short' }) };
  const limpo = t => t.replace(/\./g, '').replace(' de ', ' ');
  const curta = s => limpo(F.dm.format(D.data(s)));
  function diaNome(s) {
    const n = D.dias(s, D.hoje());
    return n === 0 ? 'hoje' : n === 1 ? 'ontem' : n === -1 ? 'amanhã' : limpo(F.sdm.format(D.data(s))) + (s.slice(0, 4) === D.hoje().slice(0, 4) || Math.abs(n) < 200 ? '' : ' ' + s.slice(0, 4));
  }
  const maiuscula = t => t[0].toUpperCase() + t.slice(1);
  const vespera = s => { const d = D.data(s); d.setDate(d.getDate() - 1); return D.iso(d); };
  const nomeCiclo = c => c.ini.endsWith('-01') ? maiuscula(F.my.format(D.data(c.ini))) : `${curta(c.ini)} a ${curta(vespera(c.fim))}`;
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

  /* ---------- estado ---------- */
  const rolagem = {};
  let S = D.carregar(), aba = 'inicio', avisoTimer, falhou = false;
  const hist = { ciclo: null, q: '', tipo: 'tudo', cat: null, max: 8, todas: false };
  function salvar() {
    falhou = !D.salvar(S);
    alerta.hidden = !falhou;
    window.capiSync?.mudou();
  }
  // Toda mudanca passa por aqui: pega o que outra aba salvou, vira o mes se preciso, muda, salva e sabe desfazer so isso.
  function mudar(fn) {
    if (!falhou) S = D.carregar() || S;
    D.processar(S);
    const antes = JSON.stringify(S); fn(S); const depois = JSON.stringify(S);
    salvar(); fecharAviso();
    return () => { S = D.juntar(JSON.parse(depois), JSON.parse(antes), S); salvar(); pintar(); };
  }
  const fecharAviso = () => { clearTimeout(avisoTimer); aviso.replaceChildren(); };
  function avisar(txt, acao, rotulo = 'Desfazer') {
    fecharAviso();
    const d = document.createElement('div'), s = document.createElement('span');
    s.textContent = txt; d.append(s);
    if (acao) { const b = document.createElement('button'); b.textContent = rotulo; b.onclick = () => { fecharAviso(); acao(); }; d.append(b); }
    aviso.replaceChildren(d);
    avisoTimer = setTimeout(fecharAviso, acao ? 6000 : 3200);
  }

  /* ---------- pecas ---------- */
  const onda = c => `<svg class="onda ${c}" viewBox="0 0 800 18" preserveAspectRatio="none" aria-hidden="true"><path d="M0 9Q50 -5 100 9T200 9T300 9T400 9T500 9T600 9T700 9T800 9V18H0Z"/></svg>`;
  const seta = () => ico('chevron-right');
  const medidor = (p, alerta) => `<i class="medidor${alerta ? ' passou' : ''}" style="--w:${Math.max(0, Math.min(100, p * 100)).toFixed(1)}%"></i>`;
  const fixas = t => S.fixos.filter(f => (f.tipo || 'gasto') === t);
  const cartaoDe = id => S.cartoes.find(c => c.id === id);
  const avatar = (x = '') => `<i ${x} class="avatar" ${S.foto ? `style="background-image:url(${S.foto})"` : ''}>${S.foto ? '' : esc([...(S.nome || 'C')][0].toUpperCase())}</i>`;
  // A caixinha de credito nao e meta: o que entra nela vira limite do cartao.
  const ehCaixinha = id => S.cartoes.some(c => c.caixinha === id), metasDe = () => S.metas.filter(m => !ehCaixinha(m.id));
  const catTx = t => t.meta && ehCaixinha(t.meta) ? { n: t.tipo === 'gasto' ? 'Virou limite' : 'Saiu do limite', i: 'credit-card' } : cat(t.cat);
  const linhaTx = (t, semDia) => {
    const c = catTx(t), nome = t.desc || c.n, k = t.vezes ? cartaoDe(t.cartao) : null;
    const sub = [t.desc && t.desc !== c.n ? c.n : '', k ? `${k.nome}${t.vezes > 1 ? `, ${t.vezes}x` : ''}` : '', semDia === true ? '' : diaNome(t.data)].filter(Boolean).join(', ');
    return `<li><button class="linha" data-a="${t.vezes ? 'editar-compra' : 'editar'}" data-id="${esc(t.id)}"><span class="selo">${ico(c.i)}</span>
      <span class="txt"><b>${esc(nome)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="val ${t.tipo === 'ganho' ? 'mais' : ''}">${t.tipo === 'ganho' ? '+' : '−'} ${val(t.valor ?? t.total)}</span></button></li>`;
  };
  const tudo = () => [...S.tx, ...S.compras];
  const ordem = l => [...l].sort((a, b) => b.data.localeCompare(a.data) || (b.criado || 0) - (a.criado || 0));

  /* ---------- inicio ---------- */
  const humor = r => (r.saldo <= 0 && (r.base || r.saldo)) || new Date().getHours() < 5 ? 'dormindo' : !r.base || r.nivel > .35 ? 'calma' : r.nivel > .1 ? 'atenta' : 'baixa';
  function telaInicio(r) {
    app.innerHTML = `<section class="tela tela-inicio">
      <div class="painel">
        <div class="oi"><button class="quem" data-a="aba" data-aba="conta" aria-label="Conta"><i id="inicial"></i><span id="nome"></span></button><button class="redondo" data-a="olho"></button></div>
        <div class="saldo"><small>Saldo</small><strong id="saldo"></strong><div id="ritmo"></div></div>
        <div class="tanque"><div class="nivel" style="--n:0">
          ${onda('tras')}<div class="flut"><button data-a="toque" aria-label="Capi, a capivara">${capiSVG(humor(r))}</button></div>
          ${onda('')}<div class="corpo-agua"></div><p class="regua"></p></div></div>
      </div>
      <div class="miolo">
        <div class="atalhos">
          <button class="forte" data-a="novo" data-tipo="gasto">${ico('minus')}Gasto</button><button data-a="novo" data-tipo="ganho">${ico('plus')}Ganho</button>
          <button data-a="novo" data-tipo="cartao">${ico('credit-card')}No cartão</button><button data-a="guardar">${ico('target')}Guardar</button></div>
        <div id="baixo"></div>
      </div></section>`;
    mostrado = 0; posX = 0; ocupada = false;
    atualizarInicio(r, true); viver();
    if (!quieto()) { posX = -largura(); $('.flut').style.transform = `translateX(${posX}px)`; if (document.body.classList.contains('abrindo')) { $('.flut').style.visibility = 'hidden'; setTimeout(() => agir('emergir'), 640); } else setTimeout(() => agir('nadar', 0), 300); }
  }
  // Fatura que interessa agora e quanto do limite ainda esta livre.
  const sinal = v => (v < 0 ? '−' : '') + val(Math.abs(v));
  function resumoCartao(c) {
    const f = faturaAtual(c), u = D.usado(S, c), lim = D.limite(S, c), livre = lim - u, gar = D.caixinha(S, c), hj = D.hoje(), venceu = f.falta && f.venc < hj, fechou = f.falta && hj >= f.fecha;
    return `<div class="plastico${livre < 0 || venceu ? ' alerta' : ''}"><button data-a="cartao" data-id="${esc(c.id)}"><span class="topo"><b>${esc(c.nome)}</b>${gar ? '<em>Limite garantido</em>' : ''}${seta()}</span>
      <small>${venceu ? 'Fatura atrasada' : fechou ? 'Fatura fechada' : 'Fatura atual'}</small><strong>${val(f.falta || 0)}</strong><small>${f.falta ? maiuscula(situacao(f)) : 'Nada a pagar'}</small>
      ${lim || gar ? `${medidor(u / Math.max(1, lim))}<span class="duas"><span><small>Limite disponível</small><b class="${livre < 0 ? 'falta' : ''}">${sinal(livre)}</b></span><span><small>${gar ? 'Guardado como limite' : 'Limite total'}</small><b>${val(lim)}</b></span></span>` : ''}</button></div>
      ${gar && livre < 0 ? `<p class="nota dica">Guarde ${val(-livre)} para o limite sair do negativo.</p>` : ''}
      <div class="acoes"><button data-a="novo" data-tipo="cartao" data-c="${esc(c.id)}">${ico('plus')}Compra</button>${gar ? `<button data-a="mover" data-id="${esc(gar.id)}" data-s="1">${ico('arrow-up')}Pôr limite</button>` : ''}${f.falta ? `<button data-a="opcoes-pagar" data-id="${esc(c.id)}" data-f="${f.id}">${ico('check')}Pagar</button>` : ''}</div>`;
  }
  function linhaConta(x) {
    if (x.e) { const e = x.e, g = e.tipo === 'ganho', passou = x.venc < D.hoje(); return `<li class="linha"><button class="abre" data-a="evento" data-id="${esc(e.id)}"><span class="selo">${ico(cat(e.cat).i)}</span><span class="txt"><b>${esc(e.nome)}</b><small>${val(e.valor)}, ${passou ? 'era para ' : ''}${diaNome(x.venc)}</small></span></button><button class="pagar" data-a="aconteceu" data-id="${esc(e.id)}">${g ? 'Recebi' : 'Paguei'}</button></li>`; }
    const nome = x.f ? x.f.nome : 'Fatura ' + x.fatura.cartao.nome, atras = !x.paga && x.venc < D.hoje();
    const alvo = x.f ? `data-a="conta" data-id="${esc(x.f.id)}" data-v="${x.venc}"` : `data-a="cartao" data-id="${esc(x.fatura.cartao.id)}" data-f="${x.fatura.id}"`;
    return `<li class="linha ${x.paga ? 'feito' : ''}"><button class="abre" ${alvo}><span class="selo">${ico(x.paga ? 'check' : x.f ? cat(x.f.cat).i : 'credit-card')}</span>
      <span class="txt"><b>${esc(nome)}</b><small class="${atras ? 'atras' : ''}">${val(x.valor)}, ${x.f?.tipo === 'ganho' ? (atras ? 'era para ' : 'entra ') + diaNome(x.venc) : x.paga ? 'paga' : atras ? 'venceu ' + curta(x.venc) : 'vence ' + diaNome(x.venc)}</small></span></button>
      ${x.paga ? '' : x.f ? `<button class="pagar" data-a="pagar" data-id="${esc(x.f.id)}" data-v="${x.venc}">${x.f.tipo === 'ganho' ? 'Recebi' : 'Paguei'}</button>` : `<button class="pagar" data-a="pagar-fatura" data-id="${esc(x.fatura.cartao.id)}" data-f="${x.fatura.id}">Paguei</button>`}</li>`;
  }
  function atualizarInicio(r, primeira) {
    const p = $('.tanque .capi'), olho = $('[data-a=olho]'), quando = curta(r.c.fim);
    p.dataset.humor = humor(r); p.classList.toggle('seca', r.saldo <= 0);
    $('#inicial').outerHTML = avatar('id="inicial"'); $('#nome').textContent = S.nome || 'Sua conta';
    olho.innerHTML = ico(S.oculto ? 'eye-off' : 'eye'); olho.setAttribute('aria-label', S.oculto ? 'Mostrar valores' : 'Esconder valores');
    const sobe = () => $('.nivel')?.style.setProperty('--n', r.nivel.toFixed(3));
    primeira ? requestAnimationFrame(() => requestAnimationFrame(sobe)) : sobe();
    if (primeira) mostrado = r.saldo;
    contar(r.saldo);
    $('.regua').innerHTML = `Restam <b>${Math.round(r.nivel * 100)}%</b>`; $('.regua').hidden = r.nivel < .16 || S.oculto;
    $('#ritmo').innerHTML = r.livre >= 0
      ? `<p>Você pode gastar <b>${val(r.porDia)}</b> por dia até ${quando}</p>${r.pendente ? `<p>${val(r.pendente)} já separados para contas</p>` : ''}`
      : `<p>Faltam <b>${val(-r.livre)}</b> para chegar em ${quando}</p>${r.pendente ? '<p>Já contando as contas a pagar</p>' : ''}`;
    const ult = ordem(tudo()).slice(0, 5), abertas = r.contas.filter(x => !x.paga), pagas = r.contas.filter(x => x.paga);
    const chega = r.receber.filter(x => !x.paga), soltas = metasDe();
    $('#baixo').innerHTML = `
      <button class="bloco par" data-a="aba" data-aba="historico"><span><small>Entrou</small><b class="mais">${val(r.entrou)}</b></span><span><small>Saiu</small><b>${val(r.saiu)}</b></span></button>
      ${chega.length ? `<div class="bloco"><header><h2>Para receber</h2></header><ul class="linhas">${chega.map(linhaConta).join('')}</ul></div>` : ''}
      ${S.cartoes.length ? `<div class="bloco"><header><h2>${S.cartoes.length > 1 ? 'Cartões de crédito' : 'Cartão de crédito'}</h2></header>${S.cartoes.map(resumoCartao).join('')}</div>` : ''}
      ${soltas.length ? `<div class="bloco"><header><h2>Guardado em metas</h2></header>${(() => { const g = soltas.reduce((n, m) => n + D.guardado(S, m), 0), al = soltas.every(m => m.alvo) ? soltas.reduce((n, m) => n + m.alvo, 0) : 0; return `<button class="cartao" data-a="aba" data-aba="planejar"><span>${plural(soltas.length, 'meta', 'metas')}${seta()}</span><b>${val(g)}</b>${al ? `${medidor(g / al)}<small>de ${val(al)}</small>` : ''}</button>`; })()}</div>` : ''}
      <div class="bloco"><header><h2>Contas do mês</h2>${fixas('gasto').length ? '<button class="liga" data-a="fixos">Ver todas</button>' : ''}</header>
        <ul class="linhas">${[...abertas, ...pagas].map(linhaConta).join('') || `<li><button class="linha" data-a="fixo"><span class="selo">${ico('plus')}</span><span class="txt"><b>Adicionar conta fixa</b><small>Aluguel, internet, assinaturas</small></span></button></li>`}</ul></div>
      <div class="bloco"><header><h2>Últimos lançamentos</h2>${tudo().length > 5 ? '<button class="liga" data-a="aba" data-aba="historico">Ver tudo</button>' : ''}</header>
        ${ult.length ? `<ul class="linhas">${ult.map(t => linhaTx(t)).join('')}</ul>` : '<p class="vazio">Nenhum lançamento ainda.</p>'}</div>`;
  }
  let mostrado = 0, contaId = 0;
  function contar(alvo) {
    const el = $('#saldo'), de = mostrado, t0 = performance.now(), eu = ++contaId;
    const poe = v => { const m = val(v).match(/^(-?)(R\$) (.*?)(,\d\d)?$/); el.innerHTML = `<small>${m[2]}</small> ${m[1] ? '−' : ''}${m[3]}${m[4] ? `<small>${m[4]}</small>` : ''}`; el.classList.toggle('longo', brl(alvo).length > 13); };
    mostrado = alvo;
    if (S.oculto || de === alvo || matchMedia('(prefers-reduced-motion:reduce)').matches) return poe(alvo);
    (function anda(t) {
      if (eu !== contaId || !el.isConnected) return;
      const k = Math.min(1, Math.max(0, (t - t0) / 700)), e = 1 - (1 - k) ** 3;
      poe(Math.round(de + (alvo - de) * e));
      if (k < 1) requestAnimationFrame(anda);
    })(t0);
    setTimeout(() => { if (eu === contaId && el.isConnected) poe(alvo); }, 800);
  }
  /* ---------- a vida da Capi ---------- */
  // De tempos em tempos ela faz uma coisa: nada ate o outro lado, mergulha, mexe a orelha, mastiga, rola a laranja.
  const quieto = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  let posX = 0, vidaTimer, ocupada = false;
  const partes = () => { const f = $('.flut'); return f && { f, b: $('button', f), c: $('.capi', f), corpo: $('.p-corpo', f), nivel: $('.nivel') }; };
  const faz = (el, q, o) => { const a = el.animate(q, { easing: 'ease-in-out', ...o }); return a.finished.catch(() => {}); };
  function respingo(n = 6, forte = 1) {
    const p = partes(); if (!p || quieto()) return;
    for (let i = 0; i < n; i++) {
      const g = document.createElement('i'), lado = i % 2 ? 1 : -1, w = 4 + Math.random() * 4; g.className = 'gota'; g.style.cssText = `width:${w}px;height:${w}px;left:${p.f.offsetLeft + posX + 56 + lado * 34}px`;
      p.nivel.append(g); const dx = lado * (8 + Math.random() * 26), h = (18 + Math.random() * 22) * forte;
      faz(g, [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .6}px,${-h}px)`, opacity: 1, offset: .45, easing: 'ease-in' }, { transform: `translate(${dx}px,14px)`, opacity: 0 }], { duration: 620 + Math.random() * 200, easing: 'ease-out' }).then(() => g.remove());
    }
  }
  function bolhas(x) {
    const p = partes(); if (!p) return;
    for (let i = 0; i < 5; i++) { const g = document.createElement('i'), w = 3 + Math.random() * 5; g.className = 'bolha'; g.style.cssText = `width:${w}px;height:${w}px;left:${p.f.offsetLeft + x + 40 + Math.random() * 40}px`; p.nivel.append(g); faz(g, [{ transform: 'translateY(52px)', opacity: 0 }, { opacity: .7, offset: .3 }, { transform: 'translateY(8px)', opacity: 0 }], { duration: 900, delay: i * 130, fill: 'both' }).then(() => g.remove()); }
  }
  const largura = () => Math.max(0, partes().f.offsetLeft - 14);
  const olhar = d => { const b = $('.flut button'); b.style.transform = d < 0 ? 'scaleX(-1)' : 'none'; };
  const ATOS = {
    async emergir() {
      const p = partes(); p.f.style.visibility = ''; respingo(6);
      await faz(p.corpo, [{ transform: 'translateY(150px) rotate(-12deg)' }, { transform: 'translateY(-9px) rotate(-6deg)', offset: .65 }, { transform: 'none' }], { duration: 750, easing: 'ease-out' });
      await ATOS.nadar(0);
    },
    async nadar(alvo) {
      const p = partes(), w = largura(), de = posX, ate = alvo ?? (posX < -w / 2 ? 0 : -w * (.55 + Math.random() * .45)); if (Math.abs(ate - de) < 20) return;
      olhar(ate - de); p.c.classList.add('nada'); posX = ate; p.f.style.transform = `translateX(${ate}px)`;
      await faz(p.f, [{ transform: `translateX(${de}px)` }, { transform: `translateX(${ate}px)` }], { duration: 900 + Math.abs(ate - de) * 14, easing: 'cubic-bezier(.45,.05,.4,1)' });
      p.c.classList.remove('nada');
    },
    async mergulhar() {
      const p = partes(), w = largura(), de = posX, ate = -Math.random() * w; respingo(4, .7);
      await faz(p.corpo, [{ transform: 'none' }, { transform: 'translateY(-5px) rotate(-5deg)', offset: .3 }, { transform: 'translateY(150px) rotate(16deg)' }], { duration: 750, fill: 'forwards' });
      bolhas(de); olhar(ate - de); posX = ate; p.f.style.transform = `translateX(${ate}px)`; await new Promise(r => setTimeout(r, 1100));
      respingo(6); await faz(p.corpo, [{ transform: 'translateY(150px) rotate(-12deg)' }, { transform: 'translateY(-9px) rotate(-6deg)', offset: .65 }, { transform: 'none' }], { duration: 800, easing: 'ease-out' });
      p.corpo.getAnimations().forEach(a => a.effect.getTiming().fill === 'forwards' && a.cancel());
    },
    orelha: () => faz($('.flut .p-orelha'), [{ transform: 'none' }, { transform: 'rotate(-20deg)' }, { transform: 'rotate(9deg)' }, { transform: 'rotate(-16deg)' }, { transform: 'none' }], { duration: 620 }),
    mastigar: () => Promise.all([faz($('.flut .p-boca'), [{ transform: 'none' }, { transform: 'translate(-1px,2.6px)' }, { transform: 'translate(1px,.5px)' }, { transform: 'none' }], { duration: 430, iterations: 5 }), faz($('.flut .p-corpo'), [{ transform: 'none' }, { transform: 'translateY(1.500px)' }, { transform: 'none' }], { duration: 430, iterations: 5 })]),
    laranja: () => faz($('.flut .laranja'), [{ transform: 'none' }, { transform: 'translate(25px,6px) rotate(150deg)', offset: .4 }, { transform: 'translate(25px,6px) rotate(150deg)', offset: .55 }, { transform: 'translate(-3px,0) rotate(-20deg)', offset: .9 }, { transform: 'none' }], { duration: 2300 }),
    espiar: () => faz($('.flut .p-corpo'), [{ transform: 'none' }, { transform: 'translateY(-9px) rotate(-8deg)', offset: .25 }, { transform: 'translateY(-9px) rotate(-8deg)', offset: .75 }, { transform: 'none' }], { duration: 2000 }),
  };
  async function agir(nome, arg) { if (ocupada || !partes()) return; ocupada = true; try { await ATOS[nome](arg); } catch {} ocupada = false; }
  function viver() {
    clearTimeout(vidaTimer);
    vidaTimer = setTimeout(async () => {
      const p = partes(), h = p?.c.dataset.humor;
      if (p && !document.hidden && !folha.open && !quieto() && scrollY < 260 && h !== 'dormindo') {
        const l = ['nadar', 'nadar', 'mergulhar', 'orelha', 'mastigar', 'espiar', ...(h === 'baixa' ? [] : ['laranja'])]; await agir(l[Math.floor(Math.random() * l.length)]);
      }
      viver();
    }, 2200 + Math.random() * 3200);
  }
  function reagir(tipo) {
    const p = partes(); if (!p || quieto()) return;
    const G = { ganho: [{ transform: 'none' }, { transform: 'translateY(9px)', offset: .15 }, { transform: 'translateY(-34px) rotate(-12deg)', offset: .5 }, { transform: 'translateY(12px) rotate(5deg)', offset: .8 }, { transform: 'none' }], gasto: [{ transform: 'none' }, { transform: 'translateY(20px) rotate(4deg)', offset: .4 }, { transform: 'translateY(-3px)', offset: .8 }, { transform: 'none' }] };
    if (tipo === 'toque') { if (ocupada) return; respingo(8, 1.2); return agir(['mergulhar', 'espiar', 'laranja', 'orelha'][Math.floor(Math.random() * 4)]); }
    faz(p.corpo, G[tipo], { duration: tipo === 'ganho' ? 1000 : 900, iterations: tipo === 'ganho' ? 2 : 1 }); setTimeout(() => respingo(tipo === 'ganho' ? 12 : 5, tipo === 'ganho' ? 1.4 : .6), tipo === 'ganho' ? 780 : 120);
  }

  /* ---------- historico ---------- */
  function telaHistorico() {
    hist.ciclo ??= D.cicloDe(D.hoje(), S.dia);
    app.innerHTML = `<section class="tela"><div class="miolo"><div class="cab"><h1>Histórico</h1></div>
      <label class="busca">${ico('search')}<span class="so-leitor">Buscar em todos os meses</span><input id="busca" type="search" placeholder="Buscar em todos os meses" value="${esc(hist.q)}" autocomplete="off" enterkeyhint="search"></label>
      <div id="resumo"></div><div id="lista"></div></div></section>`;
    pintarHistorico();
  }
  function pintarHistorico() {
    const hj = D.cicloDe(D.hoje(), S.dia), c = hist.ciclo, semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), q = semAcento(hist.q.trim());
    const doMes = tudo().filter(t => t.data >= c.ini && t.data < c.fim), prim = tudo().reduce((m, t) => t.data < m ? t.data : m, D.hoje());
    if (q) $('#resumo').innerHTML = '';
    else {
      const cx = D.doCiclo(S, c).filter(t => !t.meta), con = D.consumo(S, c), cs = Object.entries(con.por).sort((a, b) => b[1] - a[1]);
      const seis = Array.from({ length: 6 }, (_, i) => D.cicloMais(hj, i - 5, S.dia)).filter(x => x.fim > prim).map(x => ({ x, v: D.consumo(S, x).total }));
      const alto = Math.max(1, ...seis.map(m => m.v)), ant = D.cicloMais(c, -1, S.dia), antes = D.consumo(S, ant).total, dif = con.total - antes;
      $('#resumo').innerHTML = `<div class="mes"><button data-a="mes" data-n="-1" aria-label="Mês anterior" ${c.ini <= prim ? 'disabled' : ''}>${ico('chevron-left')}</button><b>${nomeCiclo(c)}</b><button data-a="mes" data-n="1" aria-label="Próximo mês" ${c.ini >= hj.ini ? 'disabled' : ''}>${ico('chevron-right')}</button></div>
        <div class="bloco par"><div><small>Entrou</small><b class="mais">${val(D.soma(cx, 'ganho'))}</b></div><div><small>Saiu da conta</small><b>${val(D.soma(cx, 'gasto'))}</b></div></div>
        ${seis.length > 1 ? `<div class="bloco"><header><h2>Gastos por mês</h2></header><p class="nota">${antes && ant.fim > prim ? (c.id === hj.id ? `${val(con.total)} até agora. No mês anterior inteiro foram ${val(antes)}.` : dif ? `${val(Math.abs(dif))} ${dif > 0 ? 'a mais' : 'a menos'} que no mês anterior.` : 'Igual ao mês anterior.') : `${val(con.total)} neste mês.`}</p>
          <div class="colunas">${seis.map(({ x, v }) => `<button data-a="ir-mes" data-id="${x.ini}" aria-label="${nomeCiclo(x)}: ${val(v)}" aria-pressed="${x.id === c.id}"><span>${S.oculto ? '' : v >= 100000 ? (v / 100000).toFixed(1).replace('.', ',').replace(',0', '') + ' mil' : Math.round(v / 100)}</span><i style="--h:${(v / alto * 100).toFixed(1)}%"></i>${limpo(F.m.format(D.data(x.ini)))}</button>`).join('')}</div></div>` : ''}
        ${cs.length ? `<div class="bloco"><header><h2>Para onde foi</h2>${hist.cat ? '<button class="liga" data-a="cat" data-k="">Limpar</button>' : ''}</header>${(hist.todas || cs.length <= 6 ? cs : cs.slice(0, 5)).map(([k, v]) => { const lim = S.limites[k]; return `<button class="barra" data-a="cat" data-k="${esc(k)}" ${hist.cat ? `aria-pressed="${hist.cat === k}"` : ''}><span><b>${cat(k).n}</b>${val(v)}${lim ? ` de ${val(lim)}` : `, ${v / con.total < .01 ? '<1' : Math.round(v / con.total * 100)}%`}</span>${medidor(lim ? v / lim : v / con.total, lim && v > lim)}</button>`; }).join('')}
          ${!hist.todas && cs.length > 6 ? `<button class="liga" data-a="todas-cat">Ver todas as ${cs.length}</button>` : ''}${S.compras.some(k => k.vezes > 1) ? '<p class="nota">Compra parcelada conta uma parcela por mês.</p>' : ''}</div>` : ''}`;
    }
    const l = ordem((q ? tudo() : doMes).filter(t => (hist.tipo === 'tudo' || (t.tipo || 'gasto') === hist.tipo) && (!hist.cat || (t.cat === hist.cat && t.tipo !== 'ganho')) && (!q || semAcento(`${t.desc || ''} ${catTx(t).n}`).includes(q))));
    const totDia = {}; l.forEach(t => { if (t.tipo !== 'ganho' && !t.meta && !t.fatura) totDia[t.data] = (totDia[t.data] || 0) + (t.valor ?? t.total); });
    const g = new Map(); l.slice(0, hist.max).forEach(t => g.has(t.data) ? g.get(t.data).push(t) : g.set(t.data, [t]));
    $('#lista').innerHTML = `<div class="bloco"><header><h2>${q ? plural(l.length, 'resultado', 'resultados') : 'Lançamentos'}</h2></header><div class="fichas">${[['tudo', 'Tudo'], ['gasto', 'Gastos'], ['ganho', 'Ganhos']].map(([k, n]) => `<button class="ficha" data-a="filtro" data-k="${k}" aria-pressed="${k === hist.tipo}">${n}</button>`).join('')}</div>
      ${[...g].map(([d, ts]) => { const s = totDia[d]; return `<p class="diah"><span>${maiuscula(diaNome(d))}</span><span>${s ? '− ' + val(s) : ''}</span></p><ul class="linhas">${ts.map(t => linhaTx(t, true)).join('')}</ul>`; }).join('')
      || `<p class="vazio">${q || hist.cat || hist.tipo !== 'tudo' ? 'Nada encontrado.' : 'Nenhum lançamento neste mês.'}</p>`}${l.length > hist.max ? `<button class="grande neutro mais-l" data-a="mais-lista">Mostrar mais (${l.length - hist.max})</button>` : ''}</div>`;
  }

  /* ---------- planejar ---------- */
  function faturaAtual(c) { const fs = D.faturas(S, c), hj = D.hoje(); return fs.find(f => f.falta && f.venc < hj) || fs.find(f => f.falta) || D.faturaDaCompra(c, hj); }
  const situacao = f => D.hoje() >= f.fecha ? (f.venc < D.hoje() ? `venceu ${curta(f.venc)}` : `vence ${curta(f.venc)}`) : `fecha ${curta(f.fecha)}, vence ${curta(f.venc)}`;
  function telaPlanejar() {
    const con = D.consumo(S, D.cicloDe(D.hoje(), S.dia)).por, futuros = S.eventos.filter(e => !S.tx.some(t => t.evento === e.id)).sort((a, b) => a.data.localeCompare(b.data)), fx = fixas('gasto'), tf = fx.reduce((n, f) => n + f.valor, 0);
    const vazio = (a, i, t, s) => `<ul class="linhas"><li><button class="linha" data-a="${a}"><span class="selo">${ico(i)}</span><span class="txt"><b>${t}</b><small>${s}</small></span>${seta()}</button></li></ul>`;
    app.innerHTML = `<section class="tela"><div class="miolo"><div class="cab"><h1>Planejar</h1></div>
      <div class="bloco"><header><h2>A conta fecha?</h2>${S.planos.length ? '<button class="liga" data-a="plano-novo">Novo plano</button>' : ''}</header>${S.planos.length ? `<ul class="linhas">${S.planos.map(p => { const k = D.contaPlano(p); return `<li><button class="plano" data-a="plano" data-id="${esc(p.id)}"><span><b>${esc(p.nome)}</b><b class="${k.sobra < 0 ? 'atras' : 'mais'}">${sinal(k.sobra)}</b></span><small>${k.entra ? `${k.sobra < 0 ? 'Não fecha' : 'Fecha'}: entram ${val(k.entra)}, saem ${val(k.dividas + k.quero)}` : 'Falta dizer quanto vai entrar'}</small></button></li>`; }).join('')}</ul>` : vazio('plano-novo', 'calculator', 'Montar um plano', 'Férias, 13º, mês apertado: veja se dá para tudo')}</div>
      <div class="bloco"><header><h2>Cartões</h2>${S.cartoes.length ? '<button class="liga" data-a="cartao-form">Novo cartão</button>' : ''}</header>${S.cartoes.length ? `<ul class="linhas">${S.cartoes.map(c => { const f = faturaAtual(c), u = D.usado(S, c); return `<li><button class="plano" data-a="cartao" data-id="${esc(c.id)}"><span><b>${esc(c.nome)}</b><b>${val(f.falta || 0)}</b></span><small>${situacao(f)}</small>${D.limite(S, c) ? medidor(u / D.limite(S, c), u > D.limite(S, c)) + `<small>${u > D.limite(S, c) ? `Passou ${val(u - D.limite(S, c))} do limite` : `${val(D.limite(S, c) - u)} de limite livre`}</small>` : ''}</button></li>`; }).join('')}</ul>` : vazio('cartao-form', 'credit-card', 'Cadastrar cartão', 'Fatura, limite e compras parceladas')}</div>
      <div class="bloco"><header><h2>Limites do mês</h2>${Object.keys(S.limites).length ? '<button class="liga" data-a="limite">Novo limite</button>' : ''}</header>${Object.keys(S.limites).length ? `<ul class="linhas">${Object.entries(S.limites).map(([k, l]) => { const v = con[k] || 0; return `<li><button class="plano" data-a="limite" data-k="${esc(k)}"><span><b>${cat(k).n}</b><b>${val(v)}</b></span>${medidor(v / l, v > l)}<small class="${v > l ? 'atras' : ''}">${v > l ? `Passou ${val(v - l)} de ${val(l)}` : `Ainda pode ${val(l - v)} de ${val(l)}`}</small></button></li>`; }).join('')}</ul>` : vazio('limite', 'chart-column', 'Definir um limite', 'Quanto gastar com mercado, lazer...')}</div>
      ${S.cartoes.filter(c => D.caixinha(S, c)).map(c => { const m = D.caixinha(S, c), g = D.guardado(S, m), l = D.livreNaMeta(S, m); return `<div class="bloco"><header><h2>Caixinha de crédito</h2><button class="liga" data-a="mover" data-id="${esc(m.id)}" data-s="1">Pôr dinheiro</button></header><ul class="linhas"><li><button class="plano" data-a="meta" data-id="${esc(m.id)}"><span><b>${esc(c.nome)}</b><b>${val(g)}</b></span>${medidor((g - l) / Math.max(1, g))}<small>${val(g - l)} em uso no cartão, ${val(l)} livres para retirar</small></button></li></ul></div>`; }).join('')}
      <div class="bloco"><header><h2>Metas</h2>${metasDe().length ? '<button class="liga" data-a="meta-form">Nova meta</button>' : ''}</header>${metasDe().length ? `<ul class="linhas">${metasDe().map(m => { const g = D.guardado(S, m); return `<li><button class="plano" data-a="meta" data-id="${esc(m.id)}"><span><b>${esc(m.nome)}</b><b>${val(g)}</b></span>${m.alvo ? medidor(g / m.alvo) : ''}<small>${!m.alvo ? 'Guardado' : g >= m.alvo ? 'Meta alcançada' : `Faltam ${val(m.alvo - g)} de ${val(m.alvo)}`}</small></button></li>`; }).join('')}</ul>` : vazio('meta-form', 'target', 'Criar uma meta', 'Viagem, reserva de emergência...')}</div>
      <div class="bloco"><header><h2>Acontecimentos</h2>${futuros.length ? '<button class="liga" data-a="evento-novo">Novo</button>' : ''}</header>${futuros.length ? `<ul class="linhas">${futuros.map(e => `<li><button class="linha" data-a="evento" data-id="${esc(e.id)}"><span class="selo">${ico(cat(e.cat).i)}</span><span class="txt"><b>${esc(e.nome)}</b><small>${curta(e.data)}${e.data.slice(0, 4) !== D.hoje().slice(0, 4) ? ' ' + e.data.slice(0, 4) : ''}</small></span><span class="val ${e.tipo === 'ganho' ? 'mais' : ''}">${e.tipo === 'ganho' ? '+' : '−'} ${val(e.valor)}</span></button></li>`).join('')}</ul>` : vazio('evento-novo', 'calendar-days', 'Adicionar acontecimento', 'Férias, 13º, prêmio, viagem...')}</div>
      <div class="bloco"><header><h2>Contas fixas</h2></header>${vazio('fixos', 'repeat', fx.length ? plural(fx.length, 'conta', 'contas') : 'Adicionar conta', fx.length ? val(tf) + ' por mês' : 'Aluguel, internet, assinaturas')}</div></div></section>`;
  }

  /* ---------- conta ---------- */
  const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ajuste = (a, i, t, sub) => `<li><button class="linha" data-a="${a}"><span class="selo">${ico(i)}</span><span class="txt"><b>${t}</b><small>${sub}</small></span>${seta()}</button></li>`;
  const chave = (a, i, t, sub, on) => `<li><button class="linha" role="switch" aria-checked="${on}" data-a="${a}"><span class="selo">${ico(i)}</span><span class="txt"><b>${t}</b><small>${sub}</small></span><span class="troca"></span></button></li>`;
  const TEMAS = { auto: 'Automático', light: 'Claro', dark: 'Escuro' };
  const tema = () => { try { return localStorage.getItem('capi:tema') || 'auto'; } catch { return 'auto'; } };
  function telaConta() {
    const sy = window.capiSync?.linha?.();
    app.innerHTML = `<section class="tela"><div class="miolo"><div class="cab eu"><button data-a="foto" aria-label="Trocar foto de perfil">${avatar()}<span>${ico('camera')}</span></button><h1>${esc(S.nome || 'Conta')}</h1></div>
      <div class="bloco"><header><h2>Seu dinheiro</h2></header><ul class="linhas">
        ${ajuste('salario', 'wallet', 'Salário', S.salario ? `${val(S.salario)}, todo dia ${S.dia}` : 'Sem valor fixo')}
        ${ajuste('ganhos', 'plus', 'Outros ganhos do mês', fixas('ganho').length ? fixas('ganho').map(f => `${esc(f.nome)} ${val(f.valor)}`).join(', ') : 'Benefício, pensão, bico fixo')}
        ${ajuste('acerto', 'scale', 'Corrigir saldo', 'Deixar igual ao do seu banco')}
        ${chave('sobra', 'repeat', 'Somar a sobra', 'O que sobrar entra no mês seguinte', S.sobra)}</ul></div>
      <div class="bloco"><header><h2>Aplicativo</h2></header><ul class="linhas">
        ${ajuste('nome', 'user', 'Seu nome', esc(S.nome || 'Não definido'))}
        ${window.capiSync?.ligado ? ajuste('avisos', 'bell', 'Avisos no celular', window.capiSync.textoAvisos()) : ''}
        ${ajuste('tema', 'contrast', 'Aparência', TEMAS[tema()])}
        ${chave('olho', 'eye-off', 'Esconder valores', 'Para abrir perto dos outros', S.oculto)}
        ${instalado() ? '' : ajuste('instalar', 'smartphone', 'Instalar no celular', 'Abrir em tela cheia, como app')}</ul></div>
      <div class="bloco"><header><h2>Seus dados</h2></header><ul class="linhas">
        ${sy ? ajuste('sync', 'cloud', sy[0], sy[1]) : ''}
        ${ajuste('exportar', 'download', 'Guardar uma cópia', 'Arquivo com tudo, para restaurar depois')}
        ${ajuste('importar', 'upload', 'Trazer uma cópia', 'Substitui o que está aqui')}
        ${ajuste('planilha', 'sheet', 'Exportar planilha', 'Lançamentos em CSV, abre no Excel')}
        ${ajuste('apagar', 'trash-2', 'Apagar tudo', 'Remove os dados deste aparelho')}</ul></div>
      <p class="rodape">${marca}Versão 3.9. ${sy?.[2] ? 'Seus dados ficam neste aparelho e na sua conta.' : 'Seus dados ficam só neste aparelho.'}</p></div></section>`;
  }

  /* ---------- pintura ---------- */
  const ABAS = [['inicio', 'Início', 'house'], ['historico', 'Histórico', 'receipt-text'], null, ['planejar', 'Planejar', 'target'], ['conta', 'Conta', 'user']];
  function pintar(tipo) {
    if (!S) return D.quebrado() ? telaQuebrada() : boasVindas();
    const r = D.resumo(S);
    abas.hidden = false; document.body.classList.add('com-menu');
    abas.innerHTML = marca + ABAS.map(x => x ? `<button data-a="aba" data-aba="${x[0]}" ${aba === x[0] ? 'aria-current="page"' : ''}>${ico(x[2])}<span>${x[1]}</span></button>` : `<button class="fab" data-a="novo" data-tipo="gasto" aria-label="Novo lançamento">${ico('plus')}<span>Lançar</span></button>`).join('');
    if (aba === 'inicio') $('.tela-inicio') ? atualizarInicio(r) : telaInicio(r);
    else ({ historico: telaHistorico, planejar: telaPlanejar, conta: telaConta })[aba]();
    if (tipo && aba === 'inicio') reagir(tipo);
  }
  function irPara(k) { if (k === aba) return scrollTo({ top: 0, behavior: 'smooth' }); rolagem[aba] = scrollY; aba = k; Object.assign(hist, { ciclo: null, cat: null, q: '', tipo: 'tudo', max: 8, todas: false }); pintar(); scrollTo(0, rolagem[k] || 0); }
  function telaQuebrada() {
    app.innerHTML = `<section class="bv"><form>${marca}<div><h1>Não consegui ler seus dados</h1><p>Eles continuam guardados neste aparelho. Baixe o arquivo antes de recomeçar, para poder recuperar.</p></div><div class="fim"><button type="button" class="grande" data-a="baixar-quebrado">Baixar o arquivo</button><button type="button" class="grande neutro" data-a="importar">Trazer uma cópia</button><button type="button" class="grande perigo" data-a="recomecar">Recomeçar do zero</button></div></form></section>`;
  }

  /* ---------- folha (painel que sobe) ---------- */
  let fechando, ocupado = false, aoSoltar = null;
  function abrir(html, titulo) {
    clearTimeout(fechando); ocupado = false; aoSoltar = null; lanc = null;
    dentro.innerHTML = `<div class="puxa"></div>${titulo ? `<div class="topo-folha"><h2 id="folha-t" tabindex="-1">${titulo}</h2><button class="fechar" data-a="fechar" aria-label="Fechar">${ico('x')}</button></div>` : ''}${html}`;
    folha.classList.remove('fecha'); folha.style.transform = '';
    if (!folha.open) folha.showModal();
    folha.scrollTop = 0; $('#folha-t')?.focus({ preventScroll: true });
  }
  function fechar(depois) {
    if (!folha.open) return depois?.();
    if (ocupado) return;
    ocupado = true; const solta = depois ? null : aoSoltar; aoSoltar = null; enviar = null;
    folha.style.transform = ''; folha.classList.add('fecha');
    fechando = setTimeout(() => { ocupado = false; lanc = null; folha.close(); folha.classList.remove('fecha'); depois ? depois() : solta ? solta() : S && pintar(); }, 190);
  }
  folha.addEventListener('cancel', e => { e.preventDefault(); fechar(); });
  folha.addEventListener('click', e => { if (e.target === folha) { const b = folha.getBoundingClientRect(); if (e.clientY < b.top || e.clientX < b.left || e.clientX > b.right || e.clientY > b.bottom) fechar(); } });
  folha.addEventListener('pointerdown', e => {
    if (!e.target.closest('.puxa')) return;
    const y = e.clientY; let d = 0; e.target.setPointerCapture(e.pointerId);
    const move = m => { d = Math.max(0, m.clientY - y); folha.style.transform = `translateY(${d}px)`; };
    const fim = () => { e.target.removeEventListener('pointermove', move); d > 70 ? fechar() : folha.style.transform = ''; };
    e.target.addEventListener('pointermove', move);
    e.target.addEventListener('pointerup', fim, { once: true }); e.target.addEventListener('pointercancel', fim, { once: true });
  });

  // Arrastar da borda esquerda fecha, como o voltar do iPhone.
  let borda = null;
  folha.addEventListener('touchstart', e => { const t = e.touches[0]; borda = e.touches.length === 1 && t.clientX < 28 ? [t.clientX, t.clientY] : null; }, { passive: true });
  folha.addEventListener('touchend', e => { if (!borda) return; const t = e.changedTouches[0]; if (t.clientX - borda[0] > 80 && Math.abs(t.clientY - borda[1]) < 60) fechar(); borda = null; }, { passive: true });

  /* ---------- lancamento ---------- */
  let lanc = null;
  const IOF = .035; // compra internacional no cartao, aliquota de 2026
  const NOMES = { gasto: 'Gasto', ganho: 'Ganho', cartao: 'Cartão' };
  function abrirLanc(o) {
    if (o.tipo === 'cartao' && !S.cartoes.length) return formCartao(null, () => abrirLanc(o));
    const l = { txt: '', desc: '', cat: CATS[o.tipo][0][0], data: D.hoje(), vezes: 1, cartao: S.cartoes[0]?.id, novo: true, ...o };
    const preso = l.base || l.fixo || l.fatura || l.meta || l.evento, tipos = l.novo ? ['gasto', 'ganho', 'cartao'] : l.tipo === 'cartao' ? ['cartao'] : ['gasto', 'ganho'];
    abrir(`<div class="topo-folha">${preso || tipos.length < 2 ? `<h2 id="folha-t" tabindex="-1">${esc(l.desc || NOMES[l.tipo])}</h2>` : `<h2 id="folha-t" class="so-leitor" tabindex="-1">Lançamento</h2><div class="seg" style="--c:${tipos.length}">${tipos.map(t => `<button data-a="tipo" data-k="${t}">${NOMES[t]}</button>`).join('')}</div>`}<button class="fechar" data-a="fechar" aria-label="Fechar">${ico('x')}</button></div>
      <div class="visor" aria-live="polite"></div>${preso ? '' : '<div class="rola" id="cats"></div>'}<div id="parcelas"></div>
      <div class="campos"><label class="campo"><span>Descrição</span><input id="l-desc" maxlength="60" placeholder="Opcional" autocomplete="off" enterkeyhint="done" value="${esc(l.desc)}"></label>
      <label class="campo"><span>Dia</span><input id="l-data" type="date" min="2000-01-01" max="${D.hoje()}" value="${l.data}"></label></div><p class="erro" role="alert"></p>
      <div class="teclas">${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0'].map(k => `<button data-a="tecla" data-k="${k}" ${k === ',' ? 'aria-label="Vírgula"' : ''}>${k}</button>`).join('')}<button data-a="tecla" data-k="x" aria-label="Apagar número">${ico('delete')}</button></div>
      <button class="grande" data-a="salvar-lanc" id="l-ok"></button>${l.novo ? '' : `<button class="grande perigo" data-a="excluir">${ico('trash-2')}Excluir</button>`}`);
    lanc = l;
    aoSoltar = () => { if (l.novo && ler(l.txt)) avisar('Lançamento não salvo', () => abrirLanc(l), 'Continuar'); S && pintar(); };
    pintarLanc(true);
    $('#cats [aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  function pintarLanc(cats) {
    const v = $('.visor'), ok = $('#l-ok'), n = ler(lanc.txt), c = lanc.tipo === 'cartao';
    v.textContent = 'R$ ' + (lanc.txt || '0'); v.classList.toggle('zero', !n); v.classList.toggle('longo', lanc.txt.length > 10);
    ok.disabled = !n; ok.textContent = lanc.novo ? (c ? 'Lançar no cartão' : 'Lançar ' + lanc.tipo) : 'Salvar';
    $$('[data-a=tipo]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === lanc.tipo));
    if (cats && $('#cats')) $('#cats').innerHTML = CATS[lanc.tipo].map(([k, n, i]) => `<button class="ficha" data-a="lcat" data-k="${k}">${ico(i)}${n}</button>`).join('');
    $$('[data-a=lcat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === lanc.cat));
    if (cats) $('#parcelas').innerHTML = c ? `<div class="campos"><label class="campo"><span>Cartão</span><select id="l-cartao">${S.cartoes.map(k => `<option value="${esc(k.id)}" ${k.id === lanc.cartao ? 'selected' : ''}>${esc(k.nome)}</option>`).join('')}</select></label>
      <label class="campo"><span>Parcelas</span><select id="l-vezes">${Array.from({ length: 24 }, (_, i) => `<option value="${i + 1}" ${i + 1 === lanc.vezes ? 'selected' : ''}>${i ? i + 1 + 'x' : 'À vista'}</option>`).join('')}</select></label></div><p class="nota" id="l-quando"></p>${lanc.novo ? ligado('l-iof', 'Compra internacional', 'Lança junto o IOF de 3,5%', lanc.iof) : ''}` : '';
    if (c) { const k = cartaoDe(lanc.cartao), f = D.faturaDaCompra(k, $('#l-data')?.value || lanc.data); $('#l-quando').textContent = `${lanc.vezes > 1 && n ? `${lanc.vezes}x de ${brl(Math.floor(n / lanc.vezes))}, a primeira na` : 'Entra na'} fatura de ${curta(f.venc)}`; }
  }
  function tecla(k) {
    const t = k === 'x' ? lanc.txt.replace(/[\d,]$/, '') : lanc.txt + k;
    lanc.txt = digitado(t); if (lanc.txt === '0' && k === 'x') lanc.txt = '';
    pintarLanc();
  }
  function salvarLanc() {
    const l = lanc, valor = l && ler(l.txt); if (!valor || ocupado) return;
    const dt = $('#l-data').value;
    if (!dt || dt < '2000-01-01') return $('.erro', dentro).textContent = 'Escolha o dia.';
    if (dt > D.hoje()) return $('.erro', dentro).textContent = 'Esse dia ainda não chegou. Para planejar, use Acontecimentos na aba Planejar.';
    const desc = $('#l-desc').value.trim(), iof = l.tipo === 'cartao' && l.novo && on('l-iof') ? Math.round(valor * IOF) : 0;
    const desfaz = mudar(s => {
      if (l.tipo === 'cartao') {
        const n = { cartao: l.cartao, desc, cat: l.cat, data: dt, total: valor, vezes: l.vezes };
        if (l.novo) { if (iof) s.compras.push({ id: D.id(), criado: Date.now() - 1, ...n, desc: `IOF${desc ? ' ' + desc : ''}`.slice(0, 60), total: iof, vezes: 1 }); s.compras.push({ id: D.id(), criado: Date.now(), ...n }); } else Object.assign(s.compras.find(x => x.id === l.id) || {}, n);
      } else if (l.novo) D.lancar(s, { tipo: l.tipo, valor, desc, cat: l.cat, data: dt });
      else Object.assign(s.tx.find(x => x.id === l.id) || {}, { tipo: l.tipo, valor, desc, cat: l.cat, data: dt });
    });
    fechar(() => {
      if (l.novo && aba === 'conta') { aba = 'inicio'; scrollTo(0, 0); }
      pintar(l.novo ? (l.tipo === 'cartao' ? null : l.tipo) : null);
      avisar(l.novo ? `${l.tipo === 'cartao' ? 'Compra' : NOMES[l.tipo]} de ${val(valor)}${iof ? ` + ${val(iof)} de IOF` : ''}` : 'Alteração salva', desfaz);
    });
  }

  const avisarNaFolha = t => { const f = $('.fala', dentro); if (f) f.insertAdjacentHTML('beforebegin', `<p class="nota" role="status">${esc(t)}</p>`); };

  /* ---------- formularios ---------- */
  const campoValor = (id, v, rot) => `<label class="campo"><span>${rot}</span><span class="reais">R$<input class="dinheiro" id="${id}" inputmode="decimal" autocomplete="off" placeholder="0" value="${emTexto(v)}"></span></label>`;
  const opDias = d => Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${i + 1 === d ? 'selected' : ''}>${i + 1}</option>`).join('');
  const campoDia = (id, d, rot) => `<label class="campo"><span>${rot}</span><select class="alto" id="${id}">${opDias(d)}</select></label>`;
  const campoTexto = (id, v, rot, ex = '') => `<label class="campo"><span>${rot}</span><input id="${id}" maxlength="40" autocomplete="off" placeholder="${ex}" value="${esc(v || '')}"></label>`;
  const ligado = (id, t, s, on) => `<button type="button" class="linha" role="switch" aria-checked="${!!on}" data-a="vira" id="${id}"><span class="txt"><b>${t}</b><small>${s}</small></span><span class="troca"></span></button>`;
  const on = id => $('#' + id).getAttribute('aria-checked') === 'true';
  const excluirBtn = (a, id, t) => `<button type="button" class="grande perigo" data-a="${a}" data-id="${esc(id)}">${ico('trash-2')}${t}</button>`;
  let enviar = null;
  function form(titulo, corpo, botao, fn, extra = '') {
    abrir(`<form class="pilha">${corpo}<p class="erro" role="alert"></p><button class="grande">${botao}</button>${extra}</form>`, titulo);
    enviar = fn;
  }
  const erro = t => { $('.erro', dentro).textContent = t; };
  const pronto = (msg, desfaz, tipo) => fechar(() => { pintar(tipo); avisar(msg, desfaz); });

  function listaFixos(t = 'gasto') {
    const g = t === 'ganho', l = fixas(t);
    abrir(`${l.length ? `<ul class="linhas">${l.sort((a, b) => a.dia - b.dia).map(f => `<li><button class="linha" data-a="fixo" data-id="${esc(f.id)}"><span class="selo">${ico(cat(f.cat).i)}</span><span class="txt"><b>${esc(f.nome)}</b><small>${f.ate && f.ate < D.hoje() ? 'Encerrada' : `Dia ${f.dia}, ${D.noCartao(S, f) ? 'no cartão ' + esc(cartaoDe(f.cartao).nome) : f.auto ? (g ? 'entra sozinho' : 'desconta sozinha') : 'você marca'}`}</small></span><span class="val">${val(f.valor)}</span></button></li>`).join('')}</ul>` : `<p class="vazio">${g ? 'O que você recebe todo mês além do salário: benefício, pensão, bico fixo.' : 'Aluguel, internet, assinaturas: o que se repete todo mês.'}</p>`}
      <button class="grande" data-a="fixo" data-t="${t}">${ico('plus')}${g ? 'Novo ganho do mês' : 'Nova conta fixa'}</button>`, g ? 'Outros ganhos do mês' : 'Contas fixas');
  }
  function formFixo(f, t = f?.tipo || 'gasto') {
    const g = t === 'ganho', mesFim = f?.ate?.slice(0, 7) || '';
    form(g ? (f ? 'Editar ganho' : 'Novo ganho do mês') : f ? 'Editar conta' : 'Nova conta fixa', `${campoTexto('f-nome', f?.nome, 'Nome', g ? 'Pé-de-Meia' : 'Internet')}
      <div class="campos">${campoValor('f-valor', f?.valor, 'Valor')}${campoDia('f-dia', f?.dia || 10, g ? 'Cai no dia' : 'Vence no dia')}</div>
      <div class="campos"><label class="campo"><span>Categoria</span><select id="f-cat">${CATS[t].map(([k, n]) => `<option value="${k}" ${k === (f?.cat || (g ? 'extra' : 'contas')) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="campo"><span>Último mês</span><select id="f-ate"><option value="">Sem fim</option>${Array.from({ length: 61 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + i); const k = D.iso(d).slice(0, 7); return `<option value="${k}" ${k === mesFim ? 'selected' : ''}>${limpo(F.m.format(d))} ${d.getFullYear()}</option>`; }).join('')}${mesFim && mesFim < D.hoje().slice(0, 7) ? `<option value="${mesFim}" selected>Encerrada</option>` : ''}</select></label></div>
      ${!g && S.cartoes.length ? `<label class="campo"><span>Paga com</span><select id="f-cartao"><option value="">Saldo da conta</option>${S.cartoes.map(k => `<option value="${esc(k.id)}" ${k.id === f?.cartao ? 'selected' : ''}>Cartão ${esc(k.nome)}</option>`).join('')}</select></label>` : ''}
      ${g ? ligado('f-auto', 'Entrar sozinho', 'Soma no saldo quando chegar o dia', f ? f.auto : true) : ligado('f-auto', 'Descontar sozinha', 'Sai do saldo no dia do vencimento', f ? f.auto : true)}${f ? '<p class="nota">O novo valor vale para os próximos pagamentos.</p>' : ''}`,
      'Salvar', () => {
        const ate = $('#f-ate').value, n = { nome: $('#f-nome').value.trim(), valor: ler($('#f-valor').value), dia: +$('#f-dia').value, cat: $('#f-cat').value, tipo: t, cartao: $('#f-cartao')?.value || undefined, auto: on('f-auto') || !!$('#f-cartao')?.value, ate: ate ? ate + '-31' : undefined };
        if (n.ate) { const d = D.data(ate + '-01'); n.ate = D.iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)); }
        if (!n.nome) return erro('Dê um nome.'); if (!n.valor) return erro('Coloque o valor.');
        let feito; const desfaz = mudar(s => {
          const x = f && s.fixos.find(y => y.id === f.id);
          if (x) D.mudarFixo(s, x, n); else s.fixos.push({ id: D.id(), desde: D.cicloDe(D.hoje(), s.dia).ini, ...n });
          feito = D.processar(s).contas.length;
        });
        pronto(feito ? `${n.nome}: salvo e já ${g ? 'somado' : n.cartao ? 'lançado no cartão' : 'descontado'}` : `${n.nome}: salvo`, desfaz, feito && !n.cartao ? t : null);
      }, f ? excluirBtn('tirar-fixo', f.id, g ? 'Excluir ganho' : 'Excluir conta fixa') : '');
    if ($('#f-cartao')?.value) $('#f-auto').hidden = true;
  }
  function fichaConta(d) {
    const f = S.fixos.find(x => x.id === d.id), rs = D.resumo(S), x = [...rs.contas, ...rs.receber].find(y => y.f?.id === d.id && y.venc === d.v), g = f?.tipo === 'ganho'; if (!f || !x) return;
    abrir(`<p class="grandao">${val(x.valor)}</p><p class="nota">${x.paga ? (g ? 'Recebido' : 'Paga') : (g ? 'Previsto para ' : x.venc < D.hoje() ? 'Venceu ' : 'Vence ') + diaNome(x.venc)}</p><div class="pilha" style="margin-top:18px">
      ${x.paga ? '' : `<button class="grande" data-a="pagar" data-id="${esc(f.id)}" data-v="${x.venc}">${g ? 'Já recebi' : 'Marcar como paga'}</button><button class="grande neutro" data-a="pular" data-id="${esc(f.id)}" data-v="${x.venc}">${g ? 'Não vem este mês' : 'Não vou pagar este mês'}</button>`}
      <button class="grande neutro" data-a="fixo" data-id="${esc(f.id)}">Editar</button></div>`, esc(f.nome));
  }

  /* cartao */
  function formCartao(c, depois) {
    form(c ? 'Editar cartão' : 'Novo cartão', `${campoTexto('c-nome', c?.nome, 'Nome do cartão', 'Nubank, C6...')}${campoValor('c-lim', c ? D.limite(S, c) : 0, 'Limite total hoje (opcional)')}${ligado('c-gar', 'Limite com dinheiro guardado', 'Como o Nu Limite Garantido: o que você guarda vira limite', c?.caixinha)}
      <div class="campos iguais">${campoDia('c-fecha', c?.fecha || 1, 'Fecha no dia')}${campoDia('c-vence', c?.vence || 10, 'Vence no dia')}</div><p class="nota">As datas aparecem no app do banco ou na fatura. Não peço o número do cartão.</p>`, 'Salvar', () => {
      const n = { nome: $('#c-nome').value.trim(), limite: ler($('#c-lim').value), fecha: +$('#c-fecha').value, vence: +$('#c-vence').value };
      if (!n.nome) return erro('Dê um nome para o cartão.'); if (n.fecha === n.vence) return erro('O fechamento e o vencimento não podem ser no mesmo dia.');
      const gar = on('c-gar');
      const desfaz = mudar(s => {
        let x = c && s.cartoes.find(y => y.id === c.id); if (x) Object.assign(x, n); else s.cartoes.push(x = { id: D.id(), ...n });
        if (!gar) { delete x.caixinha; delete x.fora; return; }
        let m = D.caixinha(s, x); if (!m) { m = { id: D.id(), nome: 'Caixinha de crédito', alvo: 0, inicial: 0 }; s.metas.push(m); x.caixinha = m.id; }
        // O limite do banco manda: rendimento a mais fica de fora, valor a menos entra como ja guardado.
        const dif = D.guardado(s, m) - n.limite; if (dif >= 0) x.fora = dif; else { m.inicial = (m.inicial || 0) - dif; x.fora = 0; }
      });
      if (depois) return fechar(depois);
      pronto('Cartão salvo', desfaz);
    }, c ? excluirBtn('tirar-cartao', c.id, 'Excluir cartão e compras') : '');
  }
  function fichaCartao(id, fid) {
    const c = cartaoDe(id); if (!c) return;
    const fs = D.faturas(S, c), f = fs.find(x => x.id === fid) || fs.find(x => x.id === faturaAtual(c).id) || fs.at(-1), lim = D.limite(S, c), gar = D.caixinha(S, c);
    const botoes = `<div class="acoes"><button data-a="novo" data-tipo="cartao" data-c="${esc(id)}">${ico('plus')}Compra</button>${gar ? `<button data-a="meta" data-id="${esc(gar.id)}">${ico('target')}Caixinha</button>` : ''}<button data-a="cartao-form" data-id="${esc(id)}">${ico('pencil')}Editar</button></div>`;
    if (!f) return abrir(`<p class="vazio">Nenhuma compra neste cartão ainda.</p>${botoes}`, esc(c.nome));
    // Ate 6 faturas, com a escolhida sempre a vista.
    const k = fs.indexOf(f), de = Math.max(0, Math.min(k - 3, fs.length - 6)), vis = fs.slice(de, de + 6), alto = Math.max(1, ...vis.map(x => x.total));
    const linhas = [...f.itens.map(({ compra: k, n, valor }) => ({ data: k.data, c: k.criado || 0, h: `<button class="mov" data-a="editar-compra" data-id="${esc(k.id)}"><time>${curta(k.data)}</time><span>${esc(k.desc || cat(k.cat).n)}${k.vezes > 1 ? ` <small>${n} de ${k.vezes}</small>` : ''}</span><b>${val(valor)}</b></button>` })),
      ...f.pagos.map(t => ({ data: t.data, c: t.criado || 0, h: `<button class="mov pago" data-a="editar" data-id="${esc(t.id)}"><time>${curta(t.data)}</time><span>Pagamento</span><b>− ${val(t.valor)}</b></button>` }))].sort((a, b) => b.data.localeCompare(a.data) || b.c - a.c);
    abrir(`${vis.length > 1 ? `<div class="colunas baixas">${vis.map(x => `<button data-a="cartao" data-id="${esc(id)}" data-f="${x.id}" aria-pressed="${x === f}" aria-label="Fatura de ${curta(x.venc)}: ${val(x.total)}"><i style="--h:${(x.total / alto * 100).toFixed(1)}%"></i>${limpo(F.m.format(D.data(x.venc)))}</button>`).join('')}</div>` : ''}
      <p class="nota">${f.falta ? (D.hoje() >= f.fecha ? 'Fatura fechada' : f.id === faturaAtual(c).id ? 'Fatura atual' : 'Próxima fatura') : 'Fatura paga'}</p><p class="grandao">${val(f.falta || f.total)}</p>
      <p class="nota">${f.falta ? maiuscula(situacao(f)) : `Venceu ${curta(f.venc)}`}${lim ? `. Limite disponível <span class="junto">${sinal(lim - D.usado(S, c))}</span>` : ''}</p>
      <div class="movs">${linhas.map(l => l.h).join('')}</div>${botoes}
      ${f.falta ? `<div class="pagar-fim"><button class="grande" data-a="opcoes-pagar" data-id="${esc(id)}" data-f="${f.id}">Pagar</button></div>` : ''}`, esc(c.nome));
  }
  function opcoesPagar(id, fid) {
    const c = cartaoDe(id), f = c && D.faturas(S, c).find(x => x.id === fid), m = c && D.caixinha(S, c), g = m ? D.guardado(S, m) : 0; if (!f?.falta) return;
    const l = (a, i, t, s) => `<li><button class="linha" data-a="${a}" data-id="${esc(id)}" data-f="${f.id}"><span class="selo">${ico(i)}</span><span class="txt"><b>${t}</b><small>${s}</small></span>${seta()}</button></li>`;
    abrir(`<p class="grandao">${val(f.falta)}</p><p class="nota">Aqui você só registra. O pagamento é no app do banco.</p><ul class="linhas" style="margin-top:12px">${l('pagar-fatura', 'check', 'Paguei tudo', 'Sai do saldo e libera o limite')}${l('pagar-parte', 'minus', 'Paguei uma parte', 'Você diz quanto')}${g > 0 ? l('pagar-caixinha', 'target', 'Usei o dinheiro guardado', `${val(g)} na ${esc(m.nome)}`) : ''}</ul>`, 'Pagar fatura');
  }
  function pagarParte(id, fid) {
    const c = cartaoDe(id), f = c && D.faturas(S, c).find(x => x.id === fid); if (!f?.falta) return;
    form('Paguei uma parte', `${campoValor('p-valor', 0, 'Quanto pagou')}<p class="nota">Faltam ${val(f.falta)}. O que pagar já libera limite.</p>`, 'Confirmar', () => {
      const v = ler($('#p-valor').value); if (!v) return erro('Coloque o valor.'); if (v > f.falta) return erro(`A fatura tem só ${brl(f.falta)} em aberto.`);
      pronto(`${val(v)} pagos na fatura`, mudar(s => D.pagarFatura(s, f, D.hoje(), v)), 'gasto');
    });
  }
  // Paga com a caixinha do limite garantido: o dinheiro volta ao saldo e quita a fatura na mesma hora.
  function pagarCaixinha(id, fid) {
    const c = cartaoDe(id), f = c && D.faturas(S, c).find(x => x.id === fid), m = c && D.caixinha(S, c); if (!f?.falta || !m) return;
    const v = Math.min(f.falta, D.guardado(S, m));
    form('Usar o dinheiro guardado', `<p>${val(v)} saem da ${esc(m.nome)} e pagam ${v < f.falta ? 'parte da fatura' : 'a fatura inteira'}.</p><p class="nota">Seu limite diminui no mesmo valor, até você guardar de novo.</p>`, 'Confirmar', () => pronto('Fatura paga com a caixinha', mudar(s => { D.moverMeta(s, m, -v); D.pagarFatura(s, f, D.hoje(), v); })));
  }

  /* planos */
  const planoDe = id => S.planos.find(p => p.id === id);
  // O que a Capi ja sabe e pode entrar no plano com um toque.
  function sugestoes(p) {
    const r = D.resumo(S), l = [], tem = o => p.itens.some(i => i.orig === o);
    if (r.saldo > 0) l.push({ orig: 'saldo', tipo: 'entra', nome: 'Saldo de hoje', valor: r.saldo });
    for (const x of r.receber) if (!x.paga && x.e?.id !== 'ferias:' + p.id) l.push({ orig: 'r:' + (x.e || x.f).id, tipo: 'entra', nome: (x.e || x.f).nome, valor: x.valor });
    for (const e of S.eventos) if (e.tipo === 'ganho' && e.id !== 'ferias:' + p.id && !S.tx.some(t => t.evento === e.id)) l.push({ orig: 'r:' + e.id, tipo: 'entra', nome: e.nome, valor: e.valor });
    for (const c of S.cartoes) for (const f of D.faturas(S, c)) if (f.falta) l.push({ orig: 'c:' + f.id + c.id, tipo: 'divida', nome: `Fatura ${c.nome}, ${limpo(F.m.format(D.data(f.venc)))}`, valor: f.falta });
    for (const x of r.contas) if (!x.paga && !x.fatura) l.push({ orig: 'd:' + (x.f || x.e).id, tipo: 'divida', nome: (x.f || x.e).nome, valor: x.valor });
    const v = new Set(); return l.filter(x => !tem(x.orig) && !v.has(x.orig) && v.add(x.orig)).slice(0, 8);
  }
  function novoPlano() {
    form('Novo plano', `${campoTexto('n-plano', '', 'Nome', 'Minhas férias')}<div class="fichas">${['Férias', '13º salário', 'Mês apertado', 'Sair das dívidas'].map(n => `<button type="button" class="ficha" data-a="nome-plano" data-k="${n}">${n}</button>`).join('')}</div>`, 'Criar plano', () => {
      const n = $('#n-plano').value.trim(); if (!n) return erro('Dê um nome para o plano.');
      const id = D.id(); mudar(s => s.planos.push({ id, nome: n, itens: [] })); fichaPlano(id);
    });
  }
  const SEC = { entra: ['Vai entrar', 'Quanto vou receber', 'Férias'], divida: ['Dívidas e contas', 'O que preciso pagar', 'Loja, empréstimo...'], quero: ['Quero comprar', 'O que dá para adiar', 'Tênis, celular...'] };
  function fichaPlano(id, y = 0) {
    const p = planoDe(id); if (!p) return; const k = D.contaPlano(p), sg = sugestoes(p), nomes = l => l.map(i => i.nome).join(l.length > 2 ? ', ' : ' e '), tudo = Math.max(1, k.entra, k.dividas + k.quero);
    const fala = !k.entra ? 'Comece dizendo quanto vai entrar.' : k.sobra > 0 ? `Dá para tudo. Você fica com ${val(k.sobra)}.` : !k.sobra ? 'Fecha certinho, mas não sobra nada.'
      : k.dividas > k.entra ? `Só as dívidas já passam ${val(k.dividas - k.entra)}. ${k.pagar.length ? `Com o que entra, dá para pagar: ${nomes(k.pagar)}.` : 'Tente negociar ou parcelar.'}` : `Se adiar ${nomes(k.cortar)}, a conta fecha e sobram ${val(k.sobra + k.cortar.reduce((n, i) => n + i.valor, 0))}.`;
    const fatia = (v, c) => v > 0 ? `<i class="${c}" style="width:${(v / tudo * 100).toFixed(2)}%"></i>` : '';
    abrir(`<div class="plastico placar${k.sobra < 0 ? ' alerta' : ''}"><small>${!k.entra ? 'Resultado' : k.sobra < 0 ? 'Não fecha, faltam' : 'A conta fecha, sobram'}</small><strong>${val(Math.abs(k.sobra))}</strong>
        <span class="fatias" role="img" aria-label="Dívidas ${val(k.dividas)}, compras ${val(k.quero)}, de ${val(k.entra)}">${fatia(k.dividas, 'f1')}${fatia(k.quero, 'f2')}</span>
        <span class="tres"><span><small>Entra</small><b>${val(k.entra)}</b></span><span><small><i class="f1"></i>Dívidas</small><b>${val(k.dividas)}</b></span><span><small><i class="f2"></i>Compras</small><b>${val(k.quero)}</b></span></span></div>
      <p class="fala">${esc(fala)}</p>${p.ferias ? blocoFerias(p) : ''}${!p.ferias && p.itens.some(i => i.tipo === 'entra' && !i.fora && /f[eé]rias/i.test(i.nome)) ? '<p class="nota">Atenção: nas férias o salário vem adiantado. No pagamento seguinte costuma cair menos, ou nada.</p>' : ''}${p.ferias ? '' : `<button class="linha calc" data-a="ferias" data-id="${esc(id)}"><span class="selo">${ico('sun')}</span><span class="txt"><b>Calcular minhas férias</b><small>Quanto recebo agora e quanto vem depois</small></span>${seta()}</button>`}
      ${sg.length ? `<p class="nota" style="margin-top:14px">Já sei disso, quer incluir?</p><div class="rola">${sg.map(x => `<button class="ficha" data-a="plano-sugere" data-id="${esc(id)}" data-k="${esc(x.orig)}">${ico('plus')}${esc(x.nome)} ${val(x.valor)}</button>`).join('')}</div>` : ''}
      ${Object.entries(SEC).map(([t, [h, sub]]) => { const l = p.itens.filter(i => i.tipo === t); return `<div class="sec"><header><h2>${h}</h2><button class="liga" data-a="plano-item" data-id="${esc(id)}" data-t="${t}">Adicionar</button></header>${l.length ? l.map(i => `<div class="opcao${i.fora ? ' fora' : ''}"><button role="checkbox" aria-checked="${!i.fora}" aria-label="Contar ${esc(i.nome)}" data-a="plano-liga" data-id="${esc(id)}" data-i="${esc(i.id)}"><i>${i.fora ? '' : ico('check')}</i></button><button data-a="plano-item" data-id="${esc(id)}" data-t="${t}" data-i="${esc(i.id)}"><span>${esc(i.nome)}${i.feito ? ` <small>${t === 'entra' ? 'recebido' : 'pago'}</small>` : ''}</span><b>${val(i.valor)}</b></button></div>`).join('') : `<p class="nota">${sub}</p>`}</div>`; }).join('')}
      <button class="grande perigo" data-a="tirar-plano" data-id="${esc(id)}">${ico('trash-2')}Excluir plano</button>`, esc(p.nome));
    folha.scrollTop = y;
  }
  /* ferias dentro do plano */
  const mesNome = m => F.my.format(D.data(m + '-01')).split(' de ')[0];
  const contaFerias = x => D.ferias(x.bruto, x.dias, x.ini, x.vt);
  function blocoFerias(p) {
    const f = contaFerias(p.ferias), tem = p.itens.some(i => i.orig === 'reserva'), usado = S.eventos.some(e => e.id === 'ferias:' + p.id);
    return `<div class="fer"><h2>Depois das férias</h2>${f.meses.map(m => `<p><span>Salário que cai em ${mesNome(m.paga)}</span><b>${val(m.valor)}</b></p>`).join('')}<p class="nota"><span>Num mês normal</span><b>${val(f.normal)}</b></p>
      <p class="nota so">Descontando isso, seu ganho a mais com as férias é de ${val(f.extra)}. O resto é salário adiantado.</p>
      <div class="acoes">${tem || f.perde <= 0 ? '' : `<button data-a="ferias-reserva" data-id="${esc(p.id)}">Separar ${val(f.perde)}</button>`}<button data-a="ferias" data-id="${esc(p.id)}">Mudar</button></div>
      ${usado ? '<p class="nota so">Já está nos Acontecimentos, e o próximo salário entra com o valor menor.</p>' : `<button class="liga" data-a="ferias-valer" data-id="${esc(p.id)}">Minhas férias estão marcadas</button>`}</div>`;
  }
  function formFerias(id) {
    const p = planoDe(id), x = p.ferias || {}, d = new Date(); d.setMonth(d.getMonth() + 1, 1);
    form('Calcular minhas férias', `${campoValor('h-bruto', x.bruto || S.bruto, 'Salário bruto (no contracheque)')}<div class="campos iguais"><label class="campo"><span>Quantos dias</span><select class="alto" id="h-dias">${[30, 20, 15, 14, 10].map(n => `<option ${n === (x.dias || 30) ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="campo"><span>Primeiro dia</span><input class="alto" id="h-ini" type="date" value="${x.ini || D.iso(d)}"></label></div>
      ${ligado('h-vt', 'Desconta vale-transporte', '6% do salário, nos dias trabalhados', x.vt ?? S.vt)}<p class="nota">É uma estimativa com INSS e um terço. Não conta Imposto de Renda. O valor final é o do recibo de férias.</p>`, 'Calcular', () => {
      const n = { bruto: ler($('#h-bruto').value), dias: +$('#h-dias').value, ini: $('#h-ini').value, vt: on('h-vt') }; if (!n.bruto) return erro('Coloque o salário bruto.'); if (!n.ini || n.ini < '2000-01-01') return erro('Escolha o primeiro dia.');
      const f = contaFerias(n);
      mudar(s => { const q = s.planos.find(y => y.id === id), i = q.itens.find(y => y.orig === 'ferias'), rs = q.itens.find(y => y.orig === 'reserva'); s.bruto = n.bruto; s.vt = n.vt; q.ferias = n;
        if (i) Object.assign(i, { nome: `Férias, ${n.dias} dias`, valor: f.liquido }); else q.itens.unshift({ id: D.id(), orig: 'ferias', tipo: 'entra', nome: `Férias, ${n.dias} dias`, valor: f.liquido });
        if (rs) rs.valor = Math.max(0, f.perde); });
      fichaPlano(id);
    }); aoSoltar = () => fichaPlano(id);
  }
  function itemPlano(id, t, iid) {
    const p = planoDe(id), i = p?.itens.find(x => x.id === iid); if (!p) return;
    const ok = outro => { const n = { nome: $('#q-nome').value.trim(), valor: ler($('#q-valor').value), tipo: t };
      if (!n.nome) return erro('Dê um nome.'); if (!n.valor) return erro('Coloque o valor.');
      mudar(s => { const l = s.planos.find(x => x.id === id).itens, x = l.find(y => y.id === iid); if (x) Object.assign(x, n); else l.push({ id: D.id(), ...n }); });
      outro ? itemPlano(id, t) : fichaPlano(id); };
    form(i ? 'Editar' : SEC[t][0], `${campoTexto('q-nome', i?.nome, 'O que é', SEC[t][2])}${campoValor('q-valor', i?.valor, 'Valor')}`, i ? 'Salvar' : 'Adicionar', () => ok(false),
      i ? `${i.orig || i.feito ? '' : `<button type="button" class="grande neutro" data-a="plano-feito" data-id="${esc(id)}" data-i="${esc(iid)}">${t === 'entra' ? 'Já recebi, lançar no saldo' : 'Já paguei, lançar no saldo'}</button>`}<button type="button" class="grande perigo" data-a="plano-tira" data-id="${esc(id)}" data-i="${esc(iid)}">${ico('trash-2')}Tirar do plano</button>` : '<button type="button" class="grande neutro" data-a="plano-mais">Salvar e adicionar outro</button>');
    maisUm = () => ok(true); aoSoltar = () => fichaPlano(id);
  }
  let maisUm = null;
  const noPlano = (d, fn) => { const y = folha.scrollTop; mudar(s => { const p = s.planos.find(x => x.id === d.id); if (p) fn(p, p.itens.find(i => i.id === d.i), s); }); fichaPlano(d.id, y); };

  /* acontecimentos */
  function novoEvento() {
    const l = (t, h) => `<div class="bloco solto"><header><h2>${h}</h2></header><div class="fichas">${EVENTOS[t].map(k => `<button class="ficha" data-a="evento-tipo" data-t="${t}" data-k="${k}">${ico(cat(k).i)}${cat(k).n}</button>`).join('')}</div></div>`;
    abrir(`<p class="nota">O que não é de todo mês. Você coloca a data e confirma quando acontecer.</p>${l('ganho', 'Vai entrar dinheiro')}${l('gasto', 'Vai sair dinheiro')}`, 'O que vai acontecer?');
  }
  function formEvento(e, t = e?.tipo, k = e?.cat) {
    const g = t === 'ganho';
    form(e ? 'Editar acontecimento' : cat(k).n, `${campoTexto('e-nome', e?.nome || (/^(extra|outros)$/.test(k) ? '' : cat(k).n), 'Nome', g ? 'Mega-Sena' : 'Pneu do carro')}
      <div class="campos">${campoValor('e-valor', e?.valor, g ? 'Quanto deve entrar' : 'Quanto deve custar')}<label class="campo"><span>Quando</span><input class="alto" id="e-data" type="date" min="2000-01-01" value="${e?.data || D.hoje()}"></label></div><p class="nota">Se a data já chegou, entra direto no saldo. Se é no futuro, fica planejado.</p>`, 'Salvar', () => {
      const n = { nome: $('#e-nome').value.trim(), valor: ler($('#e-valor').value), data: $('#e-data').value, tipo: t, cat: k };
      if (!n.nome) return erro('Dê um nome.'); if (!n.valor) return erro('Coloque o valor.'); if (!n.data || n.data < '2000-01-01') return erro('Escolha o dia.');
      const ja = !e && n.data <= D.hoje();
      const desfaz = mudar(s => { const x = e && s.eventos.find(y => y.id === e.id); if (x) return Object.assign(x, n); const id = D.id(); s.eventos.push({ id, ...n }); if (ja) D.lancar(s, { tipo: t, valor: n.valor, desc: n.nome, cat: k, data: n.data, evento: id }); });
      if (ja) aba = 'inicio';
      pronto(ja ? `${n.nome}: ${val(n.valor)}` : `${n.nome} planejado`, desfaz, ja ? t : null);
    }, e ? excluirBtn('tirar-evento', e.id, 'Excluir') : '');
  }
  function aconteceu(id) {
    const e = S.eventos.find(x => x.id === id); if (!e) return; const g = e.tipo === 'ganho';
    form(esc(e.nome), `${campoValor('x-valor', e.valor, g ? 'Quanto entrou de verdade' : 'Quanto custou de verdade')}`, 'Confirmar', () => {
      const v = ler($('#x-valor').value); if (!v) return erro('Coloque o valor.');
      pronto(`${e.nome}: ${val(v)}`, mudar(s => { if (!s.tx.some(t => t.evento === id)) D.lancar(s, { tipo: e.tipo, valor: v, desc: e.nome, cat: e.cat, data: D.hoje(), evento: id }); }), e.tipo);
    });
  }
  function fichaEvento(id) {
    const e = S.eventos.find(x => x.id === id); if (!e) return;
    abrir(`<p class="grandao">${val(e.valor)}</p><p class="nota">${maiuscula(diaNome(e.data))}</p><div class="pilha" style="margin-top:18px"><button class="grande" data-a="aconteceu" data-id="${esc(id)}">${e.tipo === 'ganho' ? 'Já recebi' : 'Já paguei'}</button><button class="grande neutro" data-a="evento-form" data-id="${esc(id)}">Editar</button></div>`, esc(e.nome));
  }

  /* limites e metas */
  function formLimite(k) {
    form(k ? 'Limite de ' + cat(k).n : 'Novo limite', `${k ? '' : `<label class="campo"><span>Categoria</span><select id="o-cat">${CATS.cartao.filter(c => !S.limites[c[0]]).map(([c, n]) => `<option value="${c}">${n}</option>`).join('')}</select></label>`}${campoValor('o-valor', S.limites[k], 'Quanto por mês')}`, 'Salvar', () => {
      const v = ler($('#o-valor').value), c = k || $('#o-cat').value; if (!v) return erro('Coloque o valor.');
      pronto('Limite salvo', mudar(s => { s.limites[c] = v; }));
    }, k ? excluirBtn('tirar-limite', k, 'Tirar limite') : '');
  }
  function formMeta(m) {
    const cx = m && ehCaixinha(m.id), fx = m && S.fixos.find(f => f.meta === m.id);
    form(cx ? 'Caixinha de crédito' : m ? 'Editar meta' : 'Nova meta', `${campoTexto('m-nome', m?.nome, cx ? 'Nome' : 'Para quê', 'Viagem, reserva...')}${cx ? '' : `${campoValor('m-alvo', m?.alvo, 'Quanto quer juntar (opcional)')}<div class="campos">${campoValor('m-mes', fx?.valor, 'Guardar todo mês (opcional)')}${campoDia('m-dia', fx?.dia || Math.min(28, S.dia + 1), 'No dia')}</div>`}`, 'Salvar', () => {
      const n = { nome: $('#m-nome').value.trim(), alvo: cx ? m.alvo : ler($('#m-alvo').value) }; if (!n.nome) return erro('Dê um nome para a meta.');
      const mes = cx ? 0 : ler($('#m-mes').value), dia = cx ? 1 : +$('#m-dia').value;
      pronto(cx ? 'Nome salvo' : 'Meta salva', mudar(s => {
        let x = m && s.metas.find(y => y.id === m.id); if (x) Object.assign(x, n); else s.metas.push(x = { id: D.id(), ...n });
        const f = s.fixos.find(y => y.meta === x.id), v = { nome: 'Guardar: ' + n.nome, valor: mes, dia, cat: 'meta', auto: true };
        if (!mes) s.fixos = s.fixos.filter(y => y.meta !== x.id); else if (f) D.mudarFixo(s, f, v); else s.fixos.push({ id: D.id(), meta: x.id, desde: D.hoje(), ...v });
      }));
    }, m && !cx ? excluirBtn('tirar-meta', m.id, 'Excluir meta') : '');
  }
  function fichaMeta(id) {
    const m = S.metas.find(x => x.id === id); if (!m) return; const g = D.guardado(S, m), cofre = S.cartoes.find(c => c.caixinha === id), preso = g - D.livreNaMeta(S, m);
    abrir(`<p class="grandao">${val(g)}</p><p class="nota">${cofre ? 'Tudo que você põe aqui vira limite' : !m.alvo ? 'Guardado' : g >= m.alvo ? 'Meta alcançada' : `Faltam ${val(m.alvo - g)} de ${val(m.alvo)}`}</p>${m.alvo ? medidor(g / m.alvo) : ''}${cofre ? `<ul class="linhas" style="margin-top:12px"><li class="linha"><span class="selo">${ico('lock-open')}</span><span class="txt"><b>Disponível agora</b><small>Pode retirar quando quiser</small></span><span class="val">${val(D.livreNaMeta(S, m))}</span></li><li class="linha"><span class="selo">${ico('lock')}</span><span class="txt"><b>Preso no cartão</b><small>${preso ? 'Pague a fatura para liberar' : 'Nada em uso'}</small></span><span class="val">${val(preso)}</span></li></ul><p class="nota">Limite do cartão: ${val(D.garantido(S, cofre))}. O rendimento não vira limite.</p>` : ''}<div class="pilha" style="margin-top:20px"><button class="grande" data-a="mover" data-id="${esc(id)}" data-s="1">${cofre ? 'Pôr dinheiro' : 'Guardar'}</button>${(cofre ? D.livreNaMeta(S, m) : g) > 0 ? `<button class="grande neutro" data-a="mover" data-id="${esc(id)}" data-s="-1">Retirar</button>` : ''}<button class="grande neutro" data-a="meta-form" data-id="${esc(id)}">${cofre ? 'Mudar o nome' : 'Editar meta'}</button></div>`, esc(m.nome));
  }
  function mover(id, sinal) {
    const m = S.metas.find(x => x.id === id); if (!m) return;
    const cx = ehCaixinha(id);
    form(cx ? (sinal > 0 ? 'Pôr limite no cartão' : 'Tirar da caixinha') : sinal > 0 ? `Guardar em ${esc(m.nome)}` : `Retirar de ${esc(m.nome)}`, `${campoValor('g-valor', 0, 'Valor')}<p class="nota">${S.cartoes.some(c => c.caixinha === id) ? (sinal > 0 ? 'Sai do saldo e vira limite no cartão, no mesmo valor.' : 'Volta para o saldo e diminui o limite do cartão.') : sinal > 0 ? 'Sai do saldo e fica separado na meta.' : 'Volta para o seu saldo.'}</p>`, sinal < 0 ? 'Retirar' : cx ? 'Virar limite' : 'Guardar', () => {
      const v = ler($('#g-valor').value); if (!v) return erro('Coloque o valor.'); if (sinal < 0 && v > D.guardado(S, m)) return erro(`Só tem ${brl(D.guardado(S, m))} guardados.`); if (sinal < 0 && v > D.livreNaMeta(S, m)) return erro(`Só ${brl(D.livreNaMeta(S, m))} estão livres. O resto garante compras do cartão: pague a fatura para liberar.`);
      pronto(`${val(v)} ${sinal < 0 ? 'de volta no saldo' : cx ? 'viraram limite' : 'guardados'}`, mudar(s => D.moverMeta(s, m, v * sinal)), sinal > 0 ? 'gasto' : 'ganho');
    });
  }

  /* arquivos */
  let convite = null;
  function guiaInstalar() {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (convite && !ios) { convite.prompt(); convite = null; return; }
    abrir(`<ul class="passos">${(ios ? [['share', 'Toque em Compartilhar', 'No Safari. No iOS 26 pode estar dentro dos três pontinhos.'], ['square-plus', 'Adicionar à Tela de Início', 'Role a lista até achar. Deixe “Abrir como app web” ligado.'], ['check', 'Toque em Adicionar', 'Depois abra a Capi pelo ícone novo.']]
      : [['ellipsis', 'Abra o menu do navegador', 'No iPhone, use o Safari.'], ['square-plus', 'Instalar ou Adicionar à tela inicial', 'O nome muda um pouco em cada navegador.'], ['check', 'Confirme', 'A Capi ganha um ícone próprio.']]).map(([i, t, s]) => `<li><span class="selo">${ico(i)}</span><span><b>${t}</b><br><span class="nota">${s}</span></span></li>`).join('')}</ul>
      ${S ? '<p class="nota">O app instalado começa vazio. Guarde uma cópia aqui e toque em “Trazer uma cópia” na primeira tela dele.</p>' : ''}<button class="grande" data-a="fechar" style="margin-top:14px">Entendi</button>`, 'Instalar no celular');
  }
  async function baixar(txt, nome, tipo) {
    const arq = new File([txt], nome, { type: tipo });
    if (navigator.canShare?.({ files: [arq] })) try { await navigator.share({ files: [arq], title: nome }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(arq); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return true;
  }
  async function exportar() {
    if (!await baixar(JSON.stringify(S), `capi-${D.hoje()}.json`, 'application/json')) return;
    try { localStorage.setItem('capi:copia', D.hoje()); } catch {}
    avisar('Cópia criada');
  }
  async function planilha() {
    const cel = t => { t = String(t ?? ''); if (/^[=+\-@\t]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; }, num = c => (c / 100).toFixed(2).replace('.', ',');
    const l = ordem(tudo()).map(t => [t.data.split('-').reverse().join('/'), cel(t.desc || cat(t.cat).n), catTx(t).n, t.vezes ? 'Cartão' : t.tipo === 'ganho' ? 'Ganho' : 'Gasto', t.vezes ? cel(cartaoDe(t.cartao)?.nome) : '', t.vezes || '', (t.tipo === 'ganho' ? '' : '-') + num(t.valor ?? t.total)].join(';'));
    if (await baixar('\ufeff' + ['Data;Descrição;Categoria;Tipo;Cartão;Parcelas;Valor', ...l].join('\r\n'), `capi-${D.hoje()}.csv`, 'text/csv')) avisar('Planilha criada');
  }
  // Corta no meio e reduz: a foto vai junto com os dados, entao precisa ser leve.
  async function porFoto(arq) {
    try {
      const u = URL.createObjectURL(arq), im = new Image(); im.src = u; await im.decode();
      const c = document.createElement('canvas'), n = Math.min(im.naturalWidth, im.naturalHeight); c.width = c.height = 240;
      c.getContext('2d').drawImage(im, (im.naturalWidth - n) / 2, (im.naturalHeight - n) / 2, n, n, 0, 0, 240, 240); URL.revokeObjectURL(u);
      const f = c.toDataURL('image/jpeg', .82); pronto('Foto salva', mudar(s => { s.foto = f; }));
    } catch { avisar('Não consegui abrir essa imagem'); }
  }
  async function importar(arq) {
    let s; try { s = JSON.parse(await arq.text()); if (!D.valido(s)) s = null; else { s = D.atualizar(s); D.processar(s); D.resumo(s); } } catch { s = null; }
    if (!s) return avisar('Esse arquivo não é uma cópia da Capi');
    form('Trazer esta cópia?', `<p>${plural(s.tx.length + s.compras.length, 'lançamento', 'lançamentos')}${s.nome ? ' de ' + esc(s.nome) : ''}. ${S ? 'O que está aqui agora será substituído.' : ''}</p>`, 'Trazer', () => {
      const antes = S && JSON.stringify(S); S = s; salvar();
      fechar(() => { app.innerHTML = ''; aba = 'inicio'; pintar(); avisar('Cópia restaurada', antes && (() => { S = JSON.parse(antes); salvar(); pintar(); })); });
    });
  }

  /* ---------- boas-vindas ---------- */
  const zero = () => ({ passo: 0, nome: '', salario: 0, dia: 5, fixos: [], ganhos: [] });
  let bv = zero(); try { bv = { ...bv, ...JSON.parse(sessionStorage.getItem('capi:bv')) }; } catch {}
  const SUG = [['Aluguel', 'casa'], ['Luz', 'contas'], ['Água', 'contas'], ['Internet', 'contas'], ['Celular', 'contas'], ['Streaming', 'assinaturas'], ['Academia', 'saude'], ['Faculdade', 'estudo'], ['Outra', 'outros']];
  const itens = (l, ex = 'Nome') => l.map((f, i) => `<div class="item"><input class="i-nome" aria-label="Nome" maxlength="40" placeholder="${ex}" value="${esc(f.nome)}"><span class="reais">R$<input class="i-valor dinheiro" aria-label="Valor" inputmode="decimal" placeholder="0" value="${emTexto(f.valor)}"></span><select class="i-dia" aria-label="Dia do vencimento">${opDias(f.dia).replace(/>(\d+)</g, '>dia $1<')}</select><button type="button" data-a="tira-item" data-i="${i}" aria-label="Tirar ${esc(f.nome)}">${ico('x')}</button></div>`).join('');
  function guardarBv() {
    if ($('#b-nome')) bv.nome = $('#b-nome').value.trim();
    if ($('#b-sal')) { bv.salario = ler($('#b-sal').value); bv.dia = +$('#b-dia').value; }
    $$('.item').forEach((l, i) => Object.assign(bv[bv.passo === 2 ? 'ganhos' : 'fixos'][i], { nome: $('.i-nome', l).value.trim(), valor: ler($('.i-valor', l).value), dia: +$('.i-dia', l).value }));
    try { sessionStorage.setItem('capi:bv', JSON.stringify(bv)); } catch {}
  }
  function estadoBv() {
    const s = { ...D.novo(), nome: bv.nome, salario: bv.salario, dia: bv.dia }, desde = D.cicloDe(D.hoje(), s.dia).ini;
    s.fixos = [...bv.fixos, ...bv.ganhos.map(g => ({ ...g, tipo: 'ganho', cat: 'extra' }))].filter(f => f.nome && f.valor).map(f => ({ id: D.id(), desde, auto: true, ...f }));
    D.processar(s); return s;
  }
  function boasVindas() {
    abas.hidden = true; document.body.classList.remove('com-menu');
    const p = bv.passo, corpo = [
      () => `${marca}<div class="cena"><div class="nivel">${onda('tras')}<div class="flut">${capiSVG('calma')}</div>${onda('')}<div class="corpo-agua"></div></div></div>
        <div><h1>Saiba quanto ainda tem até o próximo salário</h1><p>Cada gasto baixa o nível. Cada ganho sobe.</p></div>
        <div class="fim"><button class="grande">Começar</button>${instalado() ? '' : '<button type="button" class="grande neutro" data-a="instalar">Instalar no celular primeiro</button>'}<button type="button" class="liga" data-a="${window.capiSync?.ligado ? 'sync' : 'importar'}">${window.capiSync?.ligado ? 'Já tenho conta' : 'Trazer uma cópia'}</button></div>`,
      () => `<h1>Como você se chama?</h1><label class="campo"><span>Nome</span><input id="b-nome" maxlength="30" autocomplete="given-name" enterkeyhint="next" value="${esc(bv.nome)}"></label><div class="fim"><button class="grande">Continuar</button></div>`,
      () => `<div><h1>Quanto você recebe por mês?</h1><p>O valor líquido, que cai na conta.</p></div><div class="campos">${campoValor('b-sal', bv.salario, 'Salário')}${campoDia('b-dia', bv.dia, 'Cai no dia')}</div>${bv.ganhos.length ? `<div><p class="nota" style="margin-bottom:8px">Outros ganhos do mês</p>${itens(bv.ganhos, 'Pé-de-Meia')}</div>` : ''}<button type="button" class="liga esq" data-a="mais-ganho">${ico('plus')}${bv.ganhos.length ? 'Mais um ganho' : 'Recebo mais alguma coisa todo mês'}</button><p class="erro" role="alert"></p><div class="fim"><button class="grande">Continuar</button><button type="button" class="grande neutro" data-a="sem-salario">Não tenho valor fixo</button></div>`,
      () => `<div><h1>Quais contas se repetem todo mês?</h1><p>Cada uma sai do saldo no dia do vencimento. As que já venceram neste mês saem agora.</p></div><div class="fichas">${SUG.map(([n], i) => `<button type="button" class="ficha" data-a="sug" data-i="${i}" aria-pressed="${n !== 'Outra' && bv.fixos.some(f => f.nome === n)}">${n}</button>`).join('')}</div>
        <div class="lista">${itens(bv.fixos)}</div><p class="erro" role="alert"></p>
        <div class="fim"><button class="grande">${bv.fixos.length ? 'Continuar' : 'Pular por enquanto'}</button></div>`,
      () => `<div><h1>Quanto tem na conta hoje?</h1><p>Olhe no app do seu banco. Assim o saldo já começa certo.</p></div>${campoValor('b-saldo', 0, 'Saldo no banco')}${ligado('b-neg', 'Estou no negativo', 'Usando o cheque especial', false)}<p class="erro" role="alert"></p><div class="fim"><button class="grande">Concluir</button><button type="button" class="grande neutro" data-a="sem-saldo">Usar ${brl(D.resumo(estadoBv()).saldo)}, o salário menos as contas</button></div>`,
    ][p]();
    app.innerHTML = `<section class="bv"><form>${p ? `<div class="anda"><button type="button" class="redondo" data-a="bv-volta" aria-label="Voltar">${ico('chevron-left')}</button><i style="--p:${p / 4 * 100}%"></i></div>` : ''}${corpo}</form></section>`;
  }
  function passar(n = 1) { bv.passo += n; app.innerHTML = ''; guardarBv(); boasVindas(); scrollTo(0, 0); }
  function concluir(saldo) {
    S = estadoBv(); if (saldo != null) D.acertar(S, saldo);
    try { sessionStorage.removeItem('capi:bv'); } catch {}
    bv = zero(); salvar(); navigator.storage?.persist?.().catch(() => {});
    scrollTo(0, 0); aba = 'inicio'; pintar('ganho');
  }
  function falta(l, e) { bv[l] = bv[l].filter(f => f.nome || f.valor); const f = bv[l].find(f => !f.nome || !f.valor); if (f) e(f.nome ? `Falta o valor de ${f.nome}.` : 'Tem um item sem nome.'); return !!f; }
  function avancarBv() {
    guardarBv(); const e = t => { $('.bv .erro').textContent = t; };
    if (bv.passo === 2 && !bv.salario) return e('Coloque o valor ou toque em “Não tenho valor fixo”.');
    if (bv.passo === 2 && falta('ganhos', e)) return;
    if (bv.passo === 3 && falta('fixos', e)) return;
    if (bv.passo === 4) { const t = $('#b-saldo').value; if (!t) return e('Digite o saldo ou use o botão de baixo.'); return concluir(ler(t) * (on('b-neg') ? -1 : 1)); }
    passar();
  }

  /* ---------- acoes ---------- */
  const achar = (l, id) => S[l].find(x => x.id === id);
  const tirar = (msg, fn) => pronto(msg, mudar(fn));
  const acoes = {
    aba: d => irPara(d.aba), novo: d => abrirLanc({ tipo: d.tipo, ...(d.c ? { cartao: d.c } : {}) }), fechar: () => fechar(),
    olho: () => { mudar(s => { s.oculto = !s.oculto; }); pintar(); }, toque: () => reagir('toque'),
    editar: d => { const t = achar('tx', d.id); if (t) abrirLanc({ ...t, txt: emTexto(t.valor), novo: false }); },
    'editar-compra': d => { const t = achar('compras', d.id); if (t) abrirLanc({ ...t, tipo: 'cartao', txt: emTexto(t.total), novo: false }); },
    pagar: d => { const f = achar('fixos', d.id), rs = D.resumo(S), x = [...rs.contas, ...rs.receber].find(y => y.f?.id === d.id && y.venc === d.v), g = f?.tipo === 'ganho'; if (!f || !x || x.paga) return; pronto(g ? `${f.nome} entrou` : `${f.nome} paga`, mudar(s => D.pagar(s, f, d.v, D.hoje())), g ? 'ganho' : 'gasto'); },
    pular: d => { const f = achar('fixos', d.id); if (f) tirar(`${f.nome} fora deste mês`, s => D.pular(s, f, d.v)); },
    'pagar-fatura': d => { const c = cartaoDe(d.id), f = c && D.faturas(S, c).find(x => x.id === d.f); if (f?.falta) pronto(`Fatura ${c.nome} paga`, mudar(s => D.pagarFatura(s, f)), 'gasto'); },
    'opcoes-pagar': d => opcoesPagar(d.id, d.f), 'pagar-caixinha': d => pagarCaixinha(d.id, d.f), 'pagar-parte': d => pagarParte(d.id, d.f), conta: fichaConta, cartao: d => fichaCartao(d.id, d.f), 'cartao-form': d => formCartao(cartaoDe(d.id)), limite: d => formLimite(d.k), meta: d => fichaMeta(d.id), 'meta-form': d => formMeta(S.metas.find(m => m.id === d.id)), mover: d => mover(d.id, +d.s),
    plano: d => fichaPlano(d.id), 'plano-novo': novoPlano, 'nome-plano': d => { $('#n-plano').value = d.k; }, 'plano-item': d => itemPlano(d.id, d.t, d.i), 'plano-mais': () => maisUm?.(),
    'plano-liga': d => noPlano(d, (p, i) => { if (i.fora) delete i.fora; else i.fora = true; }), 'plano-tira': d => noPlano(d, (p, i) => { if (i?.orig === 'ferias') delete p.ferias; p.itens = p.itens.filter(x => x.id !== d.i); }),
    'plano-sugere': d => { const x = sugestoes(planoDe(d.id)).find(y => y.orig === d.k); if (x) noPlano(d, p => p.itens.push({ id: D.id(), ...x })); },
    'plano-feito': d => { noPlano(d, (p, i, s) => { i.feito = true; D.lancar(s, { tipo: i.tipo === 'entra' ? 'ganho' : 'gasto', valor: i.valor, desc: i.nome, cat: i.tipo === 'entra' ? 'extra' : i.tipo === 'divida' ? 'contas' : 'compras', data: D.hoje() }); }); avisarNaFolha('Lançado no saldo'); },
    ferias: d => formFerias(d.id), 'ferias-reserva': d => noPlano(d, p => p.itens.push({ id: D.id(), orig: 'reserva', tipo: 'divida', nome: 'Guardar para o salário menor', valor: contaFerias(p.ferias).perde })),
    'ferias-valer': d => noPlano(d, (p, _, s) => { const f = contaFerias(p.ferias); s.eventos = s.eventos.filter(e => e.id !== 'ferias:' + p.id); s.eventos.push({ id: 'ferias:' + p.id, nome: 'Férias', tipo: 'ganho', cat: 'ferias', valor: f.liquido, data: f.cai }); for (const m of f.meses) s.salarioMes[m.paga] = m.valor; }),
    'tirar-plano': d => tirar('Plano excluído', s => { const p = s.planos.find(x => x.id === d.id); if (p?.ferias && s.eventos.some(e => e.id === 'ferias:' + p.id)) for (const m of contaFerias(p.ferias).meses) delete s.salarioMes[m.paga]; s.eventos = s.eventos.filter(e => e.id !== 'ferias:' + d.id); s.planos = s.planos.filter(x => x.id !== d.id); }),
    'evento-novo': novoEvento, 'evento-tipo': d => formEvento(null, d.t, d.k), evento: d => fichaEvento(d.id), 'evento-form': d => formEvento(S.eventos.find(e => e.id === d.id)), aconteceu: d => aconteceu(d.id),
    'tirar-evento': d => tirar('Acontecimento excluído', s => { s.eventos = s.eventos.filter(e => e.id !== d.id); }),
    guardar: () => S.metas.length ? abrir(`<ul class="linhas">${S.metas.map(m => { const cx = ehCaixinha(m.id); return `<li><button class="linha" data-a="mover" data-s="1" data-id="${esc(m.id)}"><span class="selo">${ico(cx ? 'credit-card' : 'target')}</span><span class="txt"><b>${cx ? 'Caixinha de crédito' : esc(m.nome)}</b><small>${cx ? 'Vira limite no cartão' : val(D.guardado(S, m)) + (m.alvo ? ` de ${val(m.alvo)}` : '')}</small></span>${seta()}</button></li>`; }).join('')}<li><button class="linha" data-a="meta-form"><span class="selo">${ico('plus')}</span><span class="txt"><b>Nova meta</b><small>Viagem, reserva de emergência...</small></span>${seta()}</button></li></ul>`, 'Guardar onde?') : formMeta(),
    'tirar-cartao': d => tirar('Cartão excluído', s => { s.cartoes = s.cartoes.filter(c => c.id !== d.id); s.compras = s.compras.filter(c => c.cartao !== d.id); s.fixos.forEach(f => { if (f.cartao === d.id) delete f.cartao; }); }),
    'tirar-limite': d => tirar('Limite retirado', s => { delete s.limites[d.id]; }),
    'tirar-meta': d => { const m = achar('metas', d.id), g = D.guardado(S, m); tirar(g ? `Meta excluída, ${val(g)} voltaram ao saldo` : 'Meta excluída', s => { if (g > 0) D.moverMeta(s, m, -g); s.metas = s.metas.filter(x => x.id !== d.id); s.fixos = s.fixos.filter(f => f.meta !== d.id); s.cartoes.forEach(c => { if (c.caixinha === d.id) { c.limite = 0; delete c.caixinha; delete c.fora; } }); }); },
    'tirar-fixo': d => tirar('Excluído', s => { s.fixos = s.fixos.filter(f => f.id !== d.id); }),
    tipo: d => { if (lanc.tipo === d.k) return; if (d.k === 'cartao' && !S.cartoes.length) { const l = lanc; return formCartao(null, () => abrirLanc({ ...l, tipo: 'cartao', cat: CATS.cartao.some(c => c[0] === l.cat) ? l.cat : 'mercado' })); } lanc.tipo = d.k; if (!CATS[d.k].some(c => c[0] === lanc.cat)) lanc.cat = CATS[d.k][0][0]; pintarLanc(true); },
    lcat: d => { lanc.cat = d.k; pintarLanc(); }, tecla: d => tecla(d.k), 'salvar-lanc': salvarLanc,
    excluir: () => { const { id, tipo } = lanc, l = tipo === 'cartao' ? 'compras' : 'tx'; tirar('Lançamento excluído', s => { s[l] = s[l].filter(t => t.id !== id); }); },
    mes: d => { hist.ciclo = D.cicloMais(hist.ciclo, +d.n, S.dia); hist.cat = null; hist.max = 8; pintarHistorico(); }, 'ir-mes': d => { hist.ciclo = D.cicloDe(d.id, S.dia); hist.cat = null; hist.max = 8; pintarHistorico(); },
    filtro: d => { hist.tipo = d.k; hist.cat = null; pintarHistorico(); }, cat: d => { hist.cat = hist.cat === d.k ? null : d.k || null; hist.tipo = 'tudo'; pintarHistorico(); }, 'todas-cat': () => { hist.todas = true; pintarHistorico(); }, 'mais-lista': () => { hist.max += 20; pintarHistorico(); },
    fixos: () => listaFixos(), ganhos: () => listaFixos('ganho'), fixo: d => { const f = S.fixos.find(x => x.id === d.id); f?.meta ? formMeta(S.metas.find(m => m.id === f.meta)) : formFixo(f, d.t); }, instalar: guiaInstalar, exportar, planilha, importar: () => $('#arquivo').click(), sync: () => window.capiSync?.abrir(), avisos: () => window.capiSync?.avisos(),
    foto: () => S.foto ? abrir(`<div class="ver-foto">${avatar()}</div><div class="pilha"><button class="grande" data-a="escolher-foto">Trocar foto</button><button class="grande perigo" data-a="tirar-foto">Remover foto</button></div>`, 'Foto de perfil') : $('#arq-foto').click(),
    'escolher-foto': () => $('#arq-foto').click(), 'tirar-foto': () => tirar('Foto removida', s => { s.foto = ''; }),
    vira: (d, b) => { b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'); if (lanc && b.id === 'l-iof') lanc.iof = on('l-iof'); },
    sobra: () => { mudar(s => { s.sobra = !s.sobra; }); pintar(); },
    tema: () => abrir(`<ul class="linhas">${Object.entries(TEMAS).map(([k, n]) => `<li><button class="linha" data-a="por-tema" data-k="${k}"><span class="txt"><b>${n}</b></span>${tema() === k ? ico('check') : ''}</button></li>`).join('')}</ul>`, 'Aparência'),
    'por-tema': d => { try { localStorage.setItem('capi:tema', d.k); } catch {} porTema(); fechar(); },
    salario: () => form('Salário', `<div class="campos">${campoValor('s-valor', S.salario, 'Valor por mês')}${campoDia('s-dia', S.dia, 'Cai no dia')}</div><p class="nota">Vale a partir deste mês. Os anteriores ficam como estavam.</p>`, 'Salvar', () => {
      const v = ler($('#s-valor').value), dia = +$('#s-dia').value; if (!v) return erro('Coloque o valor ou toque em “Não tenho valor fixo”.');
      pronto('Salário atualizado', mudar(s => { D.mudarDia(s, dia); if (v !== s.salario) D.mudarSalario(s, v); }));
    }, S.salario ? '<button type="button" class="grande neutro" data-a="zerar-salario">Não tenho valor fixo</button>' : ''),
    'zerar-salario': () => tirar('Salário retirado', s => D.mudarSalario(s, 0)),
    nome: () => form('Seu nome', campoTexto('n-nome', S.nome, 'Nome'), 'Salvar', () => { const n = $('#n-nome').value.trim().slice(0, 30); pronto('Nome salvo', mudar(s => { s.nome = n; })); }),
    acerto: () => { const s = D.resumo(S).saldo; form('Corrigir saldo', `<p class="nota">Veja no app do banco quanto tem agora. A diferença entra como um lançamento.</p>${campoValor('a-valor', S.oculto ? 0 : Math.abs(s), 'Saldo no banco')}${ligado('a-neg', 'Estou no negativo', 'Usando o cheque especial', s < 0)}`, 'Corrigir', () => {
      const t = $('#a-valor').value; if (!t) return erro('Digite o saldo. Se não tem nada, digite 0.');
      const alvo = ler(t) * (on('a-neg') ? -1 : 1); let dif; const desfaz = mudar(x => { dif = D.acertar(x, alvo); });
      pronto(dif ? 'Saldo corrigido' : 'Já estava certo', dif ? desfaz : null, dif > 0 ? 'ganho' : dif ? 'gasto' : null); }); },
    apagar: () => form('Apagar tudo?', `<p>Salário, contas e ${plural(S.tx.length + S.compras.length, 'lançamento', 'lançamentos')} somem deste aparelho. Não dá para desfazer.${window.capiSync?.dentro?.() ? ' O que está na sua conta continua lá.' : ''}</p>`, 'Manter meus dados', () => fechar(), '<button type="button" class="grande perigo" data-a="apagar-mesmo">Apagar tudo</button>'),
    'apagar-mesmo': () => fechar(() => { fecharAviso(); D.apagar(); window.capiSync?.esquecer?.(); S = null; aba = 'inicio'; bv = zero(); app.innerHTML = ''; pintar(); }),
    'baixar-quebrado': () => baixar(D.quebrado(), 'capi-dados.txt', 'text/plain'), recomecar: () => { D.apagar(); D.carregar(); pintar(); },
    'bv-volta': () => { guardarBv(); passar(-1); }, 'sem-salario': () => { guardarBv(); bv.salario = 0; $('#b-sal').value = ''; if (!falta('ganhos', t => { $('.bv .erro').textContent = t; })) passar(); },
    'mais-ganho': () => { guardarBv(); bv.ganhos.push({ nome: '', valor: 0, dia: 10 }); boasVindas(); $$('.i-nome').at(-1).focus(); }, 'sem-saldo': () => concluir(null),
    sug: d => { guardarBv(); const [n, c] = SUG[d.i]; let i = n === 'Outra' ? -1 : bv.fixos.findIndex(f => f.nome === n); if (i < 0) i = bv.fixos.push({ nome: n === 'Outra' ? '' : n, valor: 0, dia: 10, cat: c }) - 1; boasVindas(); const l = $$('.item')[i]; $(n === 'Outra' ? '.i-nome' : '.i-valor', l).focus(); l.scrollIntoView({ block: 'nearest' }); },
    'tira-item': d => { guardarBv(); bv[bv.passo === 2 ? 'ganhos' : 'fixos'].splice(d.i, 1); boasVindas(); guardarBv(); },
  };
  // Toque duplo rapido em botoes que mexem no dinheiro nao vale duas vezes: a lista anda e o segundo pegaria outra conta.
  const LENTAS = /^(pagar|pagar-fatura|pular|excluir|tirar-|salvar-lanc|zerar|sem-saldo|plano-feito|plano-sugere)/; let ultima = 0;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    if (LENTAS.test(b.dataset.a)) { if (e.timeStamp - ultima < 700 || ocupado) return; ultima = e.timeStamp; }
    acoes[b.dataset.a]?.(b.dataset, b);
  });
  document.addEventListener('submit', e => { e.preventDefault(); if (e.target.closest('.bv')) avancarBv(); else if (!ocupado) enviar?.(); });
  document.addEventListener('input', e => {
    const i = e.target; $$('.erro').forEach(x => { x.textContent = ''; });
    if (i.classList.contains('dinheiro')) i.value = digitado(i.value.replace(/\.(\d{0,2})$/, (m, d) => e.data === '.' ? ',' + d : m));
    if (i.id === 'busca') { hist.q = i.value; hist.max = 8; pintarHistorico(); }
    if (lanc) { if (i.id === 'l-desc') lanc.desc = i.value; if (i.id === 'l-data' && i.value) lanc.data = i.value; }
  });
  document.addEventListener('change', e => {
    const i = e.target;
    if (i.id === 'arq-foto' && i.files[0]) { porFoto(i.files[0]); i.value = ''; }
    if (i.id === 'arquivo' && i.files[0]) { importar(i.files[0]); i.value = ''; }
    if (lanc) { if (i.id === 'l-cartao') lanc.cartao = i.value; if (i.id === 'l-vezes') lanc.vezes = +i.value; if (/^l-(cartao|vezes|data)$/.test(i.id)) pintarLanc(); }
    if (i.id === 'f-cartao') $('#f-auto').hidden = !!i.value; // no cartao, sempre lanca sozinha
    if (/^b-|^i-/.test(i.id || i.className)) guardarBv();
  });
  document.addEventListener('keydown', e => {
    if (!lanc || !folha.open) return;
    if (e.key === 'Enter' && e.target.id === 'l-desc') { e.preventDefault(); return salvarLanc(); }
    if (/INPUT|SELECT/.test(e.target.tagName)) return;
    if (/^[\d,]$/.test(e.key)) tecla(e.key); else if (e.key === '.') tecla(','); else if (e.key === 'Backspace') tecla('x'); else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); salvarLanc(); }
  });

  // O Safari ignora o viewport e deixa dar zoom com pinca; em app isso nao existe.
  for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, e => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });

  // Deslizar para o lado troca o mes no Historico, como em app.
  let toque = null;
  document.addEventListener('touchstart', e => { toque = aba === 'historico' && !folha.open && S && !hist.q && e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!toque) return;
    const [x0, y0] = toque, dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; toque = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 45 && x0 > 28 && x0 < innerWidth - 28) $(`.mes [data-n="${dx > 0 ? -1 : 1}"]:not(:disabled)`)?.click();
  }, { passive: true });

  /* ---------- partida ---------- */
  function porTema() { const t = tema(); if (t === 'auto') { if (document.documentElement.dataset.meu) { delete document.documentElement.dataset.theme; delete document.documentElement.dataset.meu; } } else { document.documentElement.dataset.theme = t; document.documentElement.dataset.meu = 1; } }
  function virada() {
    if (!S) return null;
    const f = D.processar(S);
    if (f.salarios || f.contas.length) salvar();
    return f.salarios ? ['ganho', `Salário de ${val(S.salario)} entrou`] : f.contas.length ? ['gasto', f.contas.length === 1 ? `${f.contas[0].nome} ${f.contas[0].tipo === 'ganho' ? 'entrou no saldo' : D.noCartao(S, f.contas[0]) ? 'lançada no cartão' : 'descontada'}` : `${f.contas.length} lançamentos do mês feitos`] : null;
  }
  let diaVisto = D.hoje();
  function conferirDia() {
    if (document.hidden || !S || D.hoje() === diaVisto) return;
    diaVisto = D.hoje(); hist.ciclo = null; const v = virada();
    if (!folha.open) { pintar(v?.[0]); if (v) avisar(v[1]); }
  }
  setInterval(conferirDia, 20000);
  document.addEventListener('visibilitychange', conferirDia);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; });
  addEventListener('storage', e => { if (e.key === 'capi:v2') { S = D.carregar(); if (!folha.open) { app.innerHTML = ''; pintar(); } } });
  function lembrarCopia() {
    if (!S || window.capiSync?.dentro?.() || S.tx.length + S.compras.length < 15) return;
    let u; try { u = localStorage.getItem('capi:copia') || S.criado; } catch { return; }
    if (D.dias(u, D.hoje()) >= 30) { try { localStorage.setItem('capi:copia', D.hoje()); } catch {} avisar('Faz um mês sem cópia de segurança', exportar, 'Guardar'); }
  }
  // Ponte para a sincronizacao (sync.js).
  window.capiApp = { D, ler: () => S, trocar: s => { S = s; D.processar(S); D.salvar(S); if (!folha.open) { app.innerHTML = ''; pintar(); } }, abrir, form, erro, fechar, avisar, pintar, esc, mudar, ligado, on, val: brl };

  porTema();
  $('.ab-capi').innerHTML = capiSVG('calma'); $('.ab-marca').innerHTML = marca;
  const v0 = virada();
  setTimeout(() => {
    const ab = $('#abertura'), t0 = performance.now(); 
    try { pintar(); } finally {
      // So sai da abertura com a tela de tras pronta.
      setTimeout(() => { ab.classList.add('sai'); document.body.classList.remove('abrindo'); setTimeout(() => ab.remove(), 680); }, Math.max(60, 420 - (performance.now() - t0)));
    }
    setTimeout(() => folha.open || aviso.childElementCount ? 0 : v0 ? (reagir(v0[0]), avisar(v0[1])) : lembrarCopia(), 1300);
    const q = new URLSearchParams(location.search).get('novo'); if (S && NOMES[q]) { history.replaceState(null, '', './'); abrirLanc({ tipo: q }); } }, 280);
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    const tinha = !!navigator.serviceWorker.controller; let ja = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha && !ja && !folha.open && S) { ja = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
