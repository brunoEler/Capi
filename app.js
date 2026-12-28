{
  const D = Dados, $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
  const app = $('#app'), abas = $('#abas'), folha = $('#folha'), dentro = $('.folha-dentro'), aviso = $('#aviso');
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const nf = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const brl = c => nf.format(c / 100).replace(/\u00a0/g, ' ');
  const MAX = 99999999999; // R$ 999 milhoes

  const CATS = {
    gasto: [['mercado', 'Mercado', 'shopping-cart'], ['comida', 'Comida', 'utensils'], ['transporte', 'Transporte', 'bus'], ['casa', 'Casa', 'house'],
      ['contas', 'Contas', 'zap'], ['assinaturas', 'Assinaturas', 'tv'], ['cartao', 'Cartão', 'credit-card'], ['compras', 'Compras', 'shirt'], ['lazer', 'Lazer', 'gamepad-2'],
      ['saude', 'Saúde', 'heart-pulse'], ['estudo', 'Estudo', 'graduation-cap'], ['pet', 'Pet', 'paw-print'], ['outros', 'Outros', 'ellipsis']],
    ganho: [['extra', 'Extra', 'briefcase'], ['pix', 'Pix', 'banknote'], ['presente', 'Presente', 'gift'], ['reembolso', 'Reembolso', 'undo-2'], ['entrou', 'Outros', 'ellipsis']],
  };
  const CAT = Object.fromEntries([...CATS.gasto, ...CATS.ganho, ['salario', 'Salário', 'wallet'], ['acerto', 'Acerto', 'scale']].map(([k, n, i]) => [k, { n, i }]));
  const cat = k => CAT[k] || CAT.outros;

  const fmt = (o) => new Intl.DateTimeFormat('pt-BR', o);
  const curta = s => fmt({ day: 'numeric', month: 'short' }).format(D.data(s)).replace('.', '').replace(' de ', ' ');
  function diaNome(s) {
    const n = D.dias(s, D.hoje());
    if (n === 0) return 'Hoje'; if (n === 1) return 'Ontem'; if (n === -1) return 'Amanhã';
    return fmt({ weekday: 'short', day: 'numeric', month: 'short' }).format(D.data(s)).replace(/\./g, '').replace(' de ', ' ');
  }
  const vespera = s => { const d = D.data(s); d.setDate(d.getDate() - 1); return D.iso(d); };
  function nomeCiclo(c) {
    if (c.ini.endsWith('-01')) { const t = fmt({ month: 'long', year: 'numeric' }).format(D.data(c.ini)); return t[0].toUpperCase() + t.slice(1); }
    return `${curta(c.ini)} a ${curta(vespera(c.fim))}`;
  }

  let S = D.carregar(), aba = 'inicio', falaTimer, avisoTimer, semSalvar = false;
  const hist = { ciclo: null, q: '', tipo: 'tudo', cat: null };
  const salvar = () => { if (!D.salvar(S) && !semSalvar) { semSalvar = true; avisar('Este navegador não deixou salvar os dados'); } };
  const val = c => S.oculto ? 'R$ ••••' : brl(c);

  /* ---------- avisos, com desfazer ---------- */
  function avisar(txt, desfazer) {
    clearTimeout(avisoTimer);
    const d = document.createElement('div'), s = document.createElement('span');
    s.textContent = txt; d.append(s);
    if (desfazer) { const b = document.createElement('button'); b.textContent = 'Desfazer'; b.onclick = () => { aviso.replaceChildren(); desfazer(); }; d.append(b); }
    aviso.replaceChildren(d);
    avisoTimer = setTimeout(() => aviso.replaceChildren(), desfazer ? 6000 : 3200);
  }
  const foto = () => { const antes = JSON.stringify(S); return () => { S = JSON.parse(antes); salvar(); pintar(); }; };

  /* ---------- inicio ---------- */
  function humor(r) {
    const h = new Date().getHours();
    if (r.saldo < 0 || (r.saldo === 0 && r.base > 0)) return 'seco';
    if (h < 6) return 'dormindo';
    if (!r.base) return 'tranquilo';
    return r.nivel > .85 ? 'rico' : r.nivel > .5 ? 'feliz' : r.nivel > .28 ? 'tranquilo' : r.nivel > .1 ? 'preocupado' : 'apertado';
  }
  const sorteia = l => l[Math.floor(Math.random() * l.length)];
  function fala(r) {
    const h = humor(r), d = r.faltam === 1 ? '1 dia' : `${r.faltam} dias`;
    if (h !== 'seco' && r.livre < 0) return 'Tem conta pra pagar maior que o saldo. Fica de olho!';
    return sorteia({
      rico: ['Copo cheio! Que vista boa.', 'Tô de óculos porque tá brilhando.'],
      feliz: ['Tá indo bem, a água tá boa.', `Faltam ${d} e ainda tem bastante.`],
      tranquilo: r.base ? ['Seguimos boiando, sem pressa.', `Dá pra chegar. Faltam ${d}.`] : ['Me conta quanto entrou pra encher o copo!'],
      preocupado: ['Tá baixando… vamos com calma?', `Ainda faltam ${d}. Segura um pouco.`],
      apertado: ['Tô quase encostando no fundo!', `Só o essencial por ${d}, tá?`],
      seco: ['Secou. Logo o copo enche de novo.', 'Acabou a água… respira, a gente se ajeita.'],
      dormindo: ['Zzz… sonhando com o salário.'],
    }[h]);
  }
  const onda = c => `<svg class="onda ${c}" viewBox="0 0 800 18" preserveAspectRatio="none"><path d="M0 9Q50 -5 100 9T200 9T300 9T400 9T500 9T600 9T700 9T800 9V18H0Z"/></svg>`;
  const linhaTx = t => `<li><button class="linha" data-a="editar" data-id="${esc(t.id)}"><span class="selo ${t.tipo === 'ganho' ? 'sol' : ''}">${ico(cat(t.cat).i)}</span>
    <span class="txt"><b>${esc(t.desc || cat(t.cat).n)}</b><small>${t.desc && t.desc !== cat(t.cat).n ? cat(t.cat).n + ', ' : ''}${diaNome(t.data).toLowerCase()}</small></span>
    <span class="val ${t.tipo === 'ganho' ? 'mais' : ''}">${t.tipo === 'ganho' ? '+' : '−'} ${val(t.valor)}</span></button></li>`;
  const ordem = l => [...l].sort((a, b) => b.data.localeCompare(a.data) || b.criado - a.criado);

  function telaInicio(r) {
    app.innerHTML = `<section class="tela tela-inicio">
      <div class="tanque">
        <div class="oi"><p>Olá, ${esc(S.nome || 'você')}</p><button class="redondo" data-a="olho"></button></div>
        <div class="saldo"><small>Saldo de agora</small><strong id="saldo"></strong></div>
        <div class="copo"><div class="nivel" style="--n:0">
          ${onda('tras')}
          <div class="flut"><button data-a="cocega" aria-label="Fazer cócega no Pingo">${pingoSVG(humor(r), 'boia')}</button></div>
          <div class="balao" aria-live="polite"></div>
          ${onda('')}<div class="corpo-agua">${[[12, 9, 0], [30, 6, 2.1], [48, 11, 3.4], [66, 7, 1.2], [84, 9, 2.8]].map(([x, t, a]) => `<i class="bolha" style="left:${x}%;width:${t}px;height:${t}px;bottom:300px;animation-delay:${a}s"></i>`).join('')}</div>
          <p class="regua"></p>
        </div></div>
      </div>
      <div class="miolo">
        <div class="dois"><button class="grande gasto" data-a="novo" data-tipo="gasto">${ico('minus')}Gasto</button><button class="grande ganho" data-a="novo" data-tipo="ganho">${ico('plus')}Ganho</button></div>
        <div id="baixo"></div>
      </div></section>`;
    falar(fala(r));
    mostrado = 0;
    atualizarInicio(r, true);
  }

  function atualizarInicio(r, primeira) {
    const p = $('.tanque .pingo'), olho = $('[data-a=olho]');
    p.dataset.humor = humor(r);
    olho.innerHTML = ico(S.oculto ? 'eye-off' : 'eye'); olho.setAttribute('aria-label', S.oculto ? 'Mostrar valores' : 'Esconder valores');
    const sobe = () => $('.nivel')?.style.setProperty('--n', r.nivel.toFixed(3));
    primeira ? requestAnimationFrame(() => requestAnimationFrame(sobe)) : sobe();
    contar(r.saldo);
    $('.regua').textContent = r.base ? `${Math.round(r.nivel * 100)}% do que entrou` : '';
    const ult = ordem(S.tx).slice(0, 5), abertas = r.contas.filter(x => !x.paga), quando = curta(r.c.fim);
    $('#baixo').innerHTML = `
      <div class="pordia">${r.livre >= 0
        ? `<span>Pode gastar por dia</span><b>${val(r.porDia)}</b><span>até ${quando}${r.pendente ? `, já guardando ${val(r.pendente)} das contas` : ', quando cai o próximo'}</span>`
        : `<span>Falta para fechar o mês</span><b>${val(-r.livre)}</b><span>até ${quando}, contando as contas em aberto</span>`}</div>
      ${S.fixos.length ? `<div class="bloco"><header><h2>Contas do mês</h2><button class="liga" data-a="fixos">Editar</button></header>
        <ul class="linhas">${[...abertas, ...r.contas.filter(x => x.paga)].map(x => `<li class="linha ${x.paga ? 'feito' : ''}"><span class="selo">${ico(x.paga ? 'check' : cat(x.f.cat).i)}</span>
          <span class="txt"><b>${esc(x.f.nome)}</b><small>${val(x.f.valor)}, ${x.paga ? 'paga' : x.venc < D.hoje() ? `venceu ${curta(x.venc)}` : `vence ${diaNome(x.venc).toLowerCase()}`}</small></span>
          ${x.paga ? '' : `<button class="pagar" data-a="pagar" data-id="${esc(x.f.id)}" data-v="${x.venc}">Pagar</button>`}</li>`).join('') || '<li class="nota">Nenhuma conta vence neste mês.</li>'}</ul></div>`
        : `<div class="bloco"><header><h2>Contas do mês</h2></header><button class="linha" data-a="fixo"><span class="selo">${ico('plus')}</span><span class="txt"><b>Adicionar conta fixa</b><small>Aluguel, internet, assinaturas</small></span></button></div>`}
      <div class="bloco"><header><h2>Últimas</h2>${S.tx.length > 5 ? '<button class="liga" data-a="aba" data-aba="historico">Ver tudo</button>' : ''}</header>
        ${ult.length ? `<ul class="linhas">${ult.map(linhaTx).join('')}</ul>` : `<div class="vazio">Nada por aqui ainda. Toque em Gasto ou Ganho para começar.</div>`}</div>`;
  }

  let mostrado = 0, contaId = 0;
  function contar(alvo) {
    const el = $('#saldo'), de = mostrado, t0 = performance.now(), eu = ++contaId;
    const poe = v => { el.textContent = val(v); el.classList.toggle('longo', brl(alvo).length > 12); };
    mostrado = alvo;
    if (S.oculto || de === alvo || matchMedia('(prefers-reduced-motion:reduce)').matches) return poe(alvo);
    (function anda(t) {
      if (eu !== contaId || !el.isConnected) return;
      const k = Math.min(1, Math.max(0, (t - t0) / 900)), e = 1 - (1 - k) ** 3;
      poe(Math.round(de + (alvo - de) * e));
      if (k < 1) requestAnimationFrame(anda);
    })(t0);
    setTimeout(() => { if (eu === contaId && el.isConnected) poe(alvo); }, 1000);
  }
  function falar(txt, ms = 5200) {
    const b = $('.balao'); if (!b) return;
    clearTimeout(falaTimer);
    const p = document.createElement('p'); p.textContent = txt; b.replaceChildren(p);
    falaTimer = setTimeout(() => b.replaceChildren(), ms);
  }
  function reagir(tipo, txt) {
    const p = $('.tanque .pingo'); if (!p) return;
    p.classList.remove('r-ganho', 'r-gasto', 'r-cocega', 'r-tchau'); void p.getBoundingClientRect();
    p.classList.add('r-' + tipo);
    clearTimeout(p.fim); p.fim = setTimeout(() => p.classList.remove('r-' + tipo), { ganho: 1700, gasto: 1300, cocega: 1300, tchau: 2200 }[tipo]);
    if (txt) falar(txt);
    const tq = $('.tanque'), n = { ganho: 12, gasto: 1 }[tipo] || 0;
    for (let i = 0; i < n; i++) {
      const m = document.createElement('i'); m.className = 'moeda' + (tipo === 'gasto' ? ' sai' : '');
      if (tipo === 'ganho') { m.style.left = 6 + Math.random() * 84 + '%'; m.style.animationDelay = i * 60 + 'ms'; }
      tq.append(m); setTimeout(() => m.remove(), 1900);
    }
  }

  /* ---------- historico ---------- */
  function telaHistorico() {
    const atual = D.cicloDe(D.hoje(), S.dia);
    hist.ciclo ??= atual;
    app.innerHTML = `<section class="tela"><div class="miolo"><div class="cab"><h1>Histórico</h1></div>
      <div class="mes"><button data-a="mes" data-n="-1" aria-label="Mês anterior">${ico('chevron-left')}</button><b></b><button data-a="mes" data-n="1" aria-label="Próximo mês">${ico('chevron-right')}</button></div>
      <div id="resumo"></div>
      <div class="bloco"><label class="busca">${ico('search')}<span class="so-leitor">Buscar lançamento</span><input id="busca" type="search" placeholder="Buscar" value="${esc(hist.q)}" autocomplete="off"></label>
      <div class="fichas">${[['tudo', 'Tudo'], ['gasto', 'Gastos'], ['ganho', 'Ganhos']].map(([k, n]) => `<button class="ficha" data-a="filtro" data-k="${k}">${n}</button>`).join('')}</div>
      <div id="lista"></div></div></div></section>`;
    pintarHistorico();
  }
  function pintarHistorico(soLista) {
    const atual = D.cicloDe(D.hoje(), S.dia), c = hist.ciclo, todos = D.doCiclo(S, c);
    const prim = S.tx.reduce((m, t) => t.data < m ? t.data : m, D.hoje());
    if (!soLista) {
      $('.mes b').textContent = nomeCiclo(c);
      $('.mes [data-n="-1"]').disabled = c.ini <= prim; $('.mes [data-n="1"]').disabled = c.ini >= atual.ini;
      const por = {}; todos.forEach(t => { if (t.tipo === 'gasto') por[t.cat] = (por[t.cat] || 0) + t.valor; });
      const cs = Object.entries(por).sort((a, b) => b[1] - a[1]), mx = cs[0]?.[1] || 1, tot = D.soma(todos, 'gasto');
      $('#resumo').innerHTML = `<div class="par"><div><small>Entrou</small><b>${val(D.soma(todos, 'ganho'))}</b></div><div><small>Saiu</small><b>${val(tot)}</b></div></div>
        ${cs.length ? `<div class="bloco"><header><h2>Para onde foi</h2></header>${cs.map(([k, v]) => `<button class="barra" data-a="cat" data-k="${esc(k)}" ${hist.cat ? `aria-pressed="${hist.cat === k}"` : ''}><span><b>${cat(k).n}</b>${val(v)}, ${v / tot < .01 ? '<1' : Math.round(v / tot * 100)}%</span><i style="--w:${Math.max(2, v / mx * 100)}%"></i></button>`).join('')}</div>` : ''}`;
    }
    $$('[data-a=filtro]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === hist.tipo));
    const semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), q = semAcento(hist.q.trim());
    const l = ordem(todos.filter(t => (hist.tipo === 'tudo' || t.tipo === hist.tipo) && (!hist.cat || (t.cat === hist.cat && t.tipo === 'gasto')) && (!q || semAcento(t.desc + ' ' + cat(t.cat).n).includes(q))));
    const g = new Map(); l.forEach(t => g.set(t.data, [...(g.get(t.data) || []), t]));
    $('#lista').innerHTML = [...g].map(([d, ts]) => { const s = D.soma(ts, 'gasto'); return `<p class="diah"><span>${diaNome(d)}</span><span>${s ? '− ' + val(s) : ''}</span></p><ul class="linhas">${ts.map(linhaTx).join('')}</ul>`; }).join('')
      || `<div class="vazio">${pingoSVG(q || hist.cat ? 'preocupado' : 'dormindo')}${q || hist.cat || hist.tipo !== 'tudo' ? 'Não achei nada com esse filtro.' : 'Nenhum lançamento neste mês.'}</div>`;
  }

  /* ---------- conta ---------- */
  const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ajuste = (a, i, t, sub, fim = ico('chevron-right')) => `<li><button class="linha" data-a="${a}"><span class="selo">${ico(i)}</span><span class="txt"><b>${t}</b><small>${sub}</small></span>${fim}</button></li>`;
  const chave = (a, i, t, sub, on) => `<li><button class="linha" role="switch" aria-checked="${on}" data-a="${a}"><span class="selo">${ico(i)}</span><span class="txt"><b>${t}</b><small>${sub}</small></span><span class="troca"></span></button></li>`;
  function telaConta(r) {
    const tf = S.fixos.reduce((n, f) => n + f.valor, 0);
    app.innerHTML = `<section class="tela"><div class="miolo"><div class="cab"><div class="perfil">${pingoSVG(humor(r))}<div><h1>${esc(S.nome || 'Sua conta')}</h1><p>Com o Pingo desde ${curta(S.criado)}</p></div></div></div>
      <div class="bloco" style="margin-top:8px"><header><h2>Seu dinheiro</h2></header><ul class="linhas">
        ${ajuste('salario', 'wallet', 'Salário', S.salario ? `${val(S.salario)}, todo dia ${S.dia}` : 'Não definido')}
        ${ajuste('fixos', 'repeat', 'Contas fixas', S.fixos.length ? `${S.fixos.length} ${S.fixos.length === 1 ? 'conta' : 'contas'}, ${val(tf)} por mês` : 'Nenhuma ainda')}
        ${ajuste('acerto', 'scale', 'Acertar saldo', 'Deixar igual ao do seu banco')}
        ${chave('sobra', 'undo-2', 'Levar a sobra', 'O que sobrar passa para o mês seguinte', S.sobra)}</ul></div>
      <div class="bloco"><header><h2>Aplicativo</h2></header><ul class="linhas">
        ${ajuste('nome', 'user', 'Seu nome', esc(S.nome || 'Não definido'))}
        ${chave('olho', 'eye-off', 'Esconder valores', 'Para abrir perto dos outros', S.oculto)}
        ${instalado() ? '' : ajuste('instalar', 'smartphone', 'Instalar no celular', 'Abrir em tela cheia, como app')}</ul></div>
      <div class="bloco"><header><h2>Seus dados</h2></header><p class="nota">Ficam só neste aparelho. Guarde uma cópia de vez em quando.</p><ul class="linhas">
        ${ajuste('exportar', 'download', 'Guardar uma cópia', 'Salva um arquivo com tudo')}
        ${ajuste('importar', 'upload', 'Trazer de uma cópia', 'Substitui o que está aqui')}
        ${ajuste('apagar', 'trash-2', 'Apagar tudo', 'Volta ao começo')}</ul></div>
      <div class="rodape">${marca}Versão 1.0</div><input type="file" id="arquivo" accept=".json,application/json" hidden></div></section>`;
  }

  /* ---------- pintura geral ---------- */
  function pintar(tipo, txt) {
    if (!S) return boasVindas();
    const r = D.resumo(S);
    abas.hidden = false;
    abas.innerHTML = `<div class="pilula">${[['inicio', 'Início', 'house'], ['historico', 'Histórico', 'receipt-text'], ['conta', 'Conta', 'user']].map(([k, n, i]) => `<button data-a="aba" data-aba="${k}" ${aba === k ? 'aria-current="page"' : ''}>${ico(i)}${n}</button>`).join('')}</div><button class="fab" data-a="novo" data-tipo="gasto" aria-label="Novo lançamento">${ico('plus')}</button>`;
    if (aba === 'inicio') $('.tela-inicio') ? atualizarInicio(r) : telaInicio(r);
    else if (aba === 'historico') telaHistorico();
    else telaConta(r);
    if (tipo && aba === 'inicio') reagir(tipo, txt);
  }
  function irPara(k) { if (k === aba) return scrollTo({ top: 0, behavior: 'smooth' }); aba = k; hist.ciclo = null; hist.cat = null; hist.q = ''; hist.tipo = 'tudo'; pintar(); scrollTo(0, 0); }

  /* ---------- folha (painel que sobe) ---------- */
  function abrir(html, titulo) {
    dentro.innerHTML = `<div class="puxa"></div>${titulo ? `<div class="topo-folha"><h2>${titulo}</h2><button class="fechar" data-a="fechar" aria-label="Fechar">${ico('x')}</button></div>` : ''}${html}`;
    folha.classList.remove('fecha'); folha.style.transform = '';
    if (!folha.open) folha.showModal();
    folha.scrollTop = 0; document.activeElement?.blur?.();
  }
  let fechando;
  function fechar(depois) {
    if (!folha.open) return depois?.();
    folha.style.transform = ''; folha.classList.add('fecha'); lanc = null;
    clearTimeout(fechando); fechando = setTimeout(() => { folha.close(); folha.classList.remove('fecha'); depois?.(); }, 200);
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

  /* lancamento */
  let lanc = null;
  function abrirLanc(tipo, t) {
    lanc = t ? { ...t } : { tipo, valor: 0, desc: '', cat: CATS[tipo][0][0], data: D.hoje() };
    lanc.novo = !t;
    const preso = t && (t.base || t.fixo);
    abrir(`<div class="topo-folha">${preso ? `<h2>${esc(t.desc)}</h2>` : `<div class="seg"><button class="gasto" data-a="tipo" data-k="gasto">Gasto</button><button class="ganho" data-a="tipo" data-k="ganho">Ganho</button></div>`}<button class="fechar" data-a="fechar" aria-label="Fechar">${ico('x')}</button></div>
      <div class="visor" aria-live="polite"></div>${preso ? '' : '<div class="rola" id="cats"></div>'}
      <div class="campos"><label class="campo"><span>Descrição</span><input id="l-desc" maxlength="60" placeholder="Opcional" autocomplete="off" enterkeyhint="done" value="${esc(lanc.desc)}"></label>
      <label class="campo"><span>Dia</span><input id="l-data" type="date" max="${D.hoje()}" value="${lanc.data}"></label></div>
      <div class="teclas">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map(k => `<button data-a="tecla" data-k="${k}">${k}</button>`).join('')}<button data-a="tecla" data-k="x" aria-label="Apagar número">${ico('delete')}</button></div>
      <button class="grande" data-a="salvar-lanc" id="l-ok"></button>${t ? `<button class="grande perigo" data-a="excluir">${ico('trash-2')}Excluir</button>` : ''}`);
    pintarLanc(true);
  }
  function pintarLanc(cats) {
    const v = $('.visor'), ok = $('#l-ok');
    v.textContent = brl(lanc.valor); v.classList.toggle('zero', !lanc.valor); v.classList.toggle('longo', lanc.valor > 99999999);
    ok.disabled = !lanc.valor; ok.className = 'grande ' + lanc.tipo; ok.textContent = lanc.novo ? (lanc.tipo === 'gasto' ? 'Lançar gasto' : 'Lançar ganho') : 'Salvar';
    $$('[data-a=tipo]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === lanc.tipo));
    if (cats && $('#cats')) $('#cats').innerHTML = CATS[lanc.tipo].map(([k, n, i]) => `<button class="ficha" data-a="lcat" data-k="${k}">${ico(i)}${n}</button>`).join('');
    $$('[data-a=lcat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === lanc.cat));
  }
  function tecla(k) {
    const v = k === 'x' ? Math.floor(lanc.valor / 10) : lanc.valor * 10 ** k.length + Number(k);
    if (v <= MAX) lanc.valor = v;
    pintarLanc();
    const e = $('.visor'); e.classList.remove('pulsa'); void e.offsetWidth; e.classList.add('pulsa');
  }
  function salvarLanc() {
    if (!lanc?.valor) return;
    const { novo, ...t } = lanc, hj = D.hoje(), desfaz = foto();
    t.desc = $('#l-desc').value.trim();
    t.data = $('#l-data').value || hj; if (t.data > hj) t.data = hj;
    if (novo) D.lancar(S, t); else Object.assign(S.tx.find(x => x.id === t.id), t);
    salvar();
    const nome = t.desc || cat(t.cat).n;
    fechar(() => {
      if (novo && aba === 'conta') irPara('inicio');
      pintar(novo ? t.tipo : null, t.tipo === 'gasto' ? sorteia([`Lá se foi ${nome}…`, `Anotado: ${nome}.`, 'Ui, senti a água baixar.']) : sorteia(['Choveu dinheiro!', 'Oba, a água subiu!', 'Mais fundo pra nadar!']));
      avisar(novo ? `${t.tipo === 'gasto' ? 'Gasto' : 'Ganho'} de ${brl(t.valor)}` : 'Alteração salva', desfaz);
    });
  }

  /* formularios da conta */
  const lerValor = i => Math.min(MAX, Number(i.value.replace(/\D/g, '')) || 0);
  const campoValor = (id, v, rot) => `<label class="campo"><span>${rot}</span><input class="dinheiro" id="${id}" inputmode="numeric" autocomplete="off" placeholder="R$ 0,00" value="${v ? brl(v) : ''}"></label>`;
  const opDias = d => Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${i + 1 === d ? 'selected' : ''}>${i + 1}</option>`).join('');
  const campoDia = (id, d, rot) => `<label class="campo"><span>${rot}</span><select id="${id}">${opDias(d)}</select></label>`;
  let enviar = null;
  function form(titulo, corpo, botao, fn, extra = '') {
    enviar = fn;
    abrir(`<form class="pilha">${corpo}<button class="grande ok">${botao}</button>${extra}</form>`, titulo);
  }
  function listaFixos() {
    abrir(`${S.fixos.length ? `<ul class="linhas">${[...S.fixos].sort((a, b) => a.dia - b.dia).map(f => `<li><button class="linha" data-a="fixo" data-id="${esc(f.id)}"><span class="selo">${ico(cat(f.cat).i)}</span><span class="txt"><b>${esc(f.nome)}</b><small>Dia ${f.dia}, ${f.auto ? 'desconta sozinho' : 'você marca'}</small></span><span class="val">${val(f.valor)}</span></button></li>`).join('')}</ul>` : `<div class="vazio">${pingoSVG('tranquilo')}Aluguel, internet, assinaturas: o que se repete todo mês.</div>`}
      <button class="grande ok" data-a="fixo" style="margin-top:14px">${ico('plus')}Nova conta fixa</button>`, 'Contas fixas');
  }
  function formFixo(f) {
    form(f ? 'Editar conta' : 'Nova conta fixa', `<label class="campo"><span>Nome</span><input id="f-nome" maxlength="40" autocomplete="off" placeholder="Internet" value="${esc(f?.nome || '')}"></label>
      <div class="campos">${campoValor('f-valor', f?.valor, 'Valor')}${campoDia('f-dia', f?.dia || 10, 'Vence no dia').replace('<select', '<select style="height:60px"')}</div>
      <label class="campo"><span>Categoria</span><select id="f-cat">${CATS.gasto.map(([k, n]) => `<option value="${k}" ${k === (f?.cat || 'contas') ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <button type="button" class="linha" role="switch" aria-checked="${f ? !!f.auto : true}" data-a="vira" id="f-auto"><span class="txt"><b>Descontar sozinho</b><small>Sai do saldo no dia do vencimento</small></span><span class="troca"></span></button><p class="erro" role="alert"></p>`,
      'Salvar', () => {
        const n = { nome: $('#f-nome').value.trim(), valor: lerValor($('#f-valor')), dia: +$('#f-dia').value, cat: $('#f-cat').value, auto: $('#f-auto').getAttribute('aria-checked') === 'true' };
        if (!n.nome || !n.valor) return $('.erro').textContent = 'Preencha o nome e o valor.';
        const desfaz = foto();
        if (f) D.mudarFixo(S, f, n); else S.fixos.push({ id: D.id(), desde: D.cicloDe(D.hoje(), S.dia).ini, ...n });
        const feito = D.processar(S); salvar();
        fechar(() => { pintar(feito.contas.length ? 'gasto' : null, `${n.nome} já descontada.`); avisar(feito.contas.length ? `${n.nome} salva e já descontada` : `${n.nome} salva`, desfaz); });
      }, f ? `<button type="button" class="grande perigo" data-a="tirar-fixo" data-id="${esc(f.id)}">${ico('trash-2')}Excluir conta fixa</button>` : '');
  }
  function guiaInstalar() {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (convite && !ios) { convite.prompt(); convite = null; return; }
    abrir(`<ul class="passos">${(ios ? [['share', 'Toque em Compartilhar', 'No Safari. No iOS 26 pode estar dentro dos três pontinhos.'], ['square-plus', 'Adicionar à Tela de Início', 'Role a lista até achar. Deixe “Abrir como app web” ligado.'], ['check', 'Toque em Adicionar', 'Pronto: abra o Pingo pelo ícone novo.']]
      : [['ellipsis', 'Abra o menu do navegador', 'No iPhone, use o Safari.'], ['square-plus', 'Instalar ou Adicionar à tela inicial', 'O nome muda um pouco em cada navegador.'], ['check', 'Confirme', 'O Pingo ganha um ícone próprio.']]).map(([i, t, s]) => `<li><span class="selo">${ico(i)}</span><span><b>${t}</b><br><span class="nota">${s}</span></span></li>`).join('')}</ul>
      ${S ? '<p class="nota">O app instalado começa vazio. Para levar o que já lançou, guarde uma cópia aqui e traga ela no app.</p>' : ''}<button class="grande ok" data-a="fechar" style="margin-top:14px">Entendi</button>`, 'Instalar no celular');
  }
  async function exportar() {
    const txt = JSON.stringify(S), nome = `pingo-${D.hoje()}.json`, arq = new File([txt], nome, { type: 'application/json' });
    if (navigator.canShare?.({ files: [arq] })) {
      try { await navigator.share({ files: [arq], title: nome }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(arq); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    avisar('Cópia enviada para os downloads');
  }
  async function importar(arq) {
    let s; try { s = JSON.parse(await arq.text()); } catch {}
    if (!D.valido(s)) return avisar('Esse arquivo não é uma cópia do Pingo');
    form('Trazer esta cópia?', `<p>São ${s.tx.length} lançamentos de ${esc(s.nome || 'alguém')}. O que está aqui agora será substituído.</p>`, 'Substituir', () => {
      const desfaz = foto(); S = { ...D.novo(), ...s }; D.processar(S); salvar(); fechar(() => { pintar(); avisar('Cópia restaurada', desfaz); });
    });
  }

  /* ---------- boas-vindas ---------- */
  const bv = { passo: 0, nome: '', salario: 0, dia: 5, fixos: [] };
  const SUG = [['Aluguel', 'casa'], ['Luz', 'contas'], ['Água', 'contas'], ['Internet', 'contas'], ['Celular', 'contas'], ['Cartão', 'cartao'], ['Streaming', 'assinaturas'], ['Academia', 'saude'], ['Faculdade', 'estudo'], ['Outra', 'outros']];
  function guardarBv() {
    if ($('#b-nome')) bv.nome = $('#b-nome').value.trim();
    if ($('#b-sal')) { bv.salario = lerValor($('#b-sal')); bv.dia = +$('#b-dia').value; }
    $$('.item').forEach((l, i) => Object.assign(bv.fixos[i], { nome: $('.i-nome', l).value.trim(), valor: lerValor($('.i-valor', l)), dia: +$('.i-dia', l).value }));
  }
  function boasVindas() {
    abas.hidden = true;
    const p = bv.passo, corpo = [
      () => `<div class="palco">${pingoSVG('feliz', 'r-tchau')}</div>${marca}<div><h1>Oi! Eu sou o Pingo.</h1><p>Eu boio no seu salário. Você gasta, a água baixa. Entrou dinheiro, ela sobe.</p></div>
        <button class="grande ok">Começar</button>${instalado() ? '' : `<button type="button" class="grande neutro" data-a="instalar">${ico('smartphone')}Instalar antes no celular</button>`}`,
      () => `<div class="palco">${pingoSVG('tranquilo')}</div><h1>Como te chamo?</h1><label class="campo"><span>Seu nome</span><input id="b-nome" maxlength="30" autocomplete="given-name" enterkeyhint="next" value="${esc(bv.nome)}"></label><button class="grande ok">Continuar</button>`,
      () => `<div class="palco">${pingoSVG('rico')}</div><div><h1>Quanto cai na sua conta por mês?</h1><p>O valor líquido, já com os descontos.</p></div><div class="campos">${campoValor('b-sal', bv.salario, 'Salário')}${campoDia('b-dia', bv.dia, 'Cai no dia').replace('<select', '<select style="height:60px"')}</div><p class="erro" role="alert"></p><button class="grande ok">Continuar</button><button type="button" class="grande neutro" data-a="sem-salario">Não tenho valor fixo</button>`,
      () => `<div class="palco curto">${pingoSVG('preocupado')}</div><div><h1>O que sai todo mês?</h1><p>Toque para adicionar. Eu desconto no dia do vencimento, e as que já venceram neste mês saem agora.</p></div><div class="fichas sug" style="margin:0">${SUG.map(([n], i) => `<button type="button" class="ficha" data-a="sug" data-i="${i}">${ico('plus')}${n}</button>`).join('')}</div>
        <div class="lista">${bv.fixos.map((f, i) => `<div class="item"><input class="i-nome" aria-label="Nome" maxlength="40" placeholder="Nome" value="${esc(f.nome)}"><input class="i-valor dinheiro" aria-label="Valor" inputmode="numeric" placeholder="R$ 0,00" value="${f.valor ? brl(f.valor) : ''}"><select class="i-dia" aria-label="Dia do vencimento">${opDias(f.dia).replace(/>(\d+)</g, '>dia $1<')}</select><button type="button" data-a="tira-item" data-i="${i}" aria-label="Tirar">${ico('x')}</button></div>`).join('')}</div><p class="erro" role="alert"></p>
        <button class="grande ok">${bv.fixos.length ? 'Encher o copo' : 'Pular por enquanto'}</button>`,
    ][p]();
    if (!$('.bv')) app.innerHTML = `<section class="bv"><div class="mar">${onda('tras')}${onda('')}<div class="corpo-agua"></div></div><form></form></section>`;
    $('.bv .mar').style.setProperty('--alt', [26, 32, 36, 90][p] + '%'); $('.bv').style.setProperty('--alt', [26, 32, 36, 90][p] + '%');
    $('.bv form').innerHTML = (p ? `<button type="button" class="redondo volta" data-a="bv-volta" aria-label="Voltar">${ico('chevron-left')}</button>` : '') + corpo;
  }
  function avancarBv() {
    guardarBv();
    if (bv.passo === 2 && !bv.salario) return $('.erro').textContent = 'Coloque o valor ou toque em “Não tenho valor fixo”.';
    if (bv.passo === 3) {
      const cheios = bv.fixos.filter(f => f.nome || f.valor);
      if (cheios.some(f => !f.nome || !f.valor)) return $('.erro').textContent = 'Tem conta sem nome ou sem valor.';
      S = { ...D.novo(), nome: bv.nome, salario: bv.salario, dia: bv.dia };
      const desde = D.cicloDe(D.hoje(), S.dia).ini;
      S.fixos = cheios.map(f => ({ id: D.id(), desde, auto: true, ...f }));
      D.processar(S); salvar(); navigator.storage?.persist?.().catch(() => {});
      scrollTo(0, 0); return pintar('ganho', `Prontinho${S.nome ? ', ' + S.nome : ''}! Bora nadar?`);
    }
    bv.passo++; boasVindas();
  }

  /* ---------- acoes ---------- */
  const acoes = {
    aba: d => irPara(d.aba), novo: d => abrirLanc(d.tipo), fechar: () => fechar(),
    olho: () => { S.oculto = !S.oculto; salvar(); pintar(); },
    cocega: () => reagir('cocega', sorteia(['Hihi, faz cócega!', 'Ei! Olha a onda.', 'Glub glub!', fala(D.resumo(S))])),
    editar: d => { const t = S.tx.find(t => t.id === d.id); if (t) abrirLanc(t.tipo, t); },
    pagar: d => { const f = S.fixos.find(f => f.id === d.id), desfaz = foto(); D.pagar(S, f, d.v, D.hoje()); salvar(); pintar('gasto', `${f.nome} paga. Menos uma!`); avisar(`${f.nome} paga`, desfaz); },
    tipo: d => { if (lanc.tipo === d.k) return; lanc.tipo = d.k; lanc.cat = CATS[d.k][0][0]; pintarLanc(true); },
    lcat: d => { lanc.cat = d.k; pintarLanc(); }, tecla: d => tecla(d.k), 'salvar-lanc': salvarLanc,
    excluir: () => { const id = lanc.id, desfaz = foto(); S.tx = S.tx.filter(t => t.id !== id); salvar(); fechar(() => { pintar(); avisar('Lançamento excluído', desfaz); }); },
    mes: d => { hist.ciclo = D.cicloMais(hist.ciclo, +d.n, S.dia); hist.cat = null; pintarHistorico(); },
    filtro: d => { hist.tipo = d.k; hist.cat = null; pintarHistorico(); },
    cat: d => { hist.cat = hist.cat === d.k ? null : d.k; hist.tipo = 'tudo'; pintarHistorico(); },
    fixos: listaFixos, fixo: d => formFixo(S.fixos.find(f => f.id === d.id)), instalar: guiaInstalar, exportar, importar: () => $('#arquivo').click(),
    'tirar-fixo': d => { const desfaz = foto(); S.fixos = S.fixos.filter(f => f.id !== d.id); salvar(); fechar(() => { pintar(); avisar('Conta fixa excluída', desfaz); }); },
    vira: (d, b) => b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'),
    sobra: () => { S.sobra = !S.sobra; salvar(); pintar(); },
    salario: () => form('Salário', `<div class="campos">${campoValor('s-valor', S.salario, 'Valor por mês')}${campoDia('s-dia', S.dia, 'Cai no dia').replace('<select', '<select style="height:60px"')}</div><p class="nota">Vale a partir deste mês. Os meses anteriores ficam como estavam.</p>`, 'Salvar', () => {
      const desfaz = foto(), v = lerValor($('#s-valor')); D.mudarDia(S, +$('#s-dia').value); if (v !== S.salario) D.mudarSalario(S, v); D.processar(S); salvar(); fechar(() => { pintar(); avisar('Salário atualizado', desfaz); });
    }),
    nome: () => form('Seu nome', `<label class="campo"><span>Nome</span><input id="n-nome" maxlength="30" value="${esc(S.nome)}"></label>`, 'Salvar', () => { S.nome = $('#n-nome').value.trim(); salvar(); fechar(pintar0); }),
    acerto: () => { const s = D.resumo(S).saldo; form('Acertar saldo', `<p class="nota">Digite quanto tem no banco agora. Eu lanço a diferença.</p>${campoValor('a-valor', Math.max(0, s), 'Saldo de verdade')}`, 'Acertar', () => { const desfaz = foto(), dif = D.acertar(S, lerValor($('#a-valor'))); salvar(); fechar(() => { pintar(); avisar(dif ? `Saldo acertado (${dif > 0 ? '+' : '−'} ${brl(Math.abs(dif))})` : 'Já estava certo', dif ? desfaz : null); }); }); },
    apagar: () => form('Apagar tudo?', `<div class="vazio" style="padding:0">${pingoSVG('seco')}</div><p>Salário, contas e ${S.tx.length} lançamentos somem deste aparelho. Não dá para desfazer.</p>`, 'Manter meus dados', () => fechar(), `<button type="button" class="grande perigo" data-a="apagar-mesmo">Apagar tudo</button>`),
    'apagar-mesmo': () => fechar(() => { D.apagar(); S = null; aba = 'inicio'; Object.assign(bv, { passo: 0, nome: '', salario: 0, dia: 5, fixos: [] }); app.innerHTML = ''; boasVindas(); }),
    'bv-volta': () => { guardarBv(); bv.passo--; boasVindas(); },
    'sem-salario': () => { bv.dia = +$('#b-dia').value; bv.salario = 0; bv.passo++; boasVindas(); },
    sug: d => { guardarBv(); const [n, c] = SUG[d.i]; bv.fixos.push({ nome: n === 'Outra' ? '' : n, valor: 0, dia: 10, cat: c }); boasVindas(); const l = $$('.item').at(-1); $(n === 'Outra' ? '.i-nome' : '.i-valor', l).focus(); l.scrollIntoView({ block: 'nearest' }); },
    'tira-item': d => { guardarBv(); bv.fixos.splice(d.i, 1); boasVindas(); },
  };
  const pintar0 = () => pintar();
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) acoes[b.dataset.a]?.(b.dataset, b); });
  document.addEventListener('submit', e => { e.preventDefault(); if (e.target.closest('.bv')) avancarBv(); else enviar?.(); });
  document.addEventListener('input', e => {
    const i = e.target;
    if (i.classList.contains('dinheiro')) { const v = lerValor(i); i.value = v ? brl(v) : ''; }
    if (i.id === 'busca') { hist.q = i.value; pintarHistorico(true); }
  });
  document.addEventListener('change', e => { if (e.target.id === 'arquivo' && e.target.files[0]) { importar(e.target.files[0]); e.target.value = ''; } });
  document.addEventListener('keydown', e => {
    if (!lanc || !folha.open || /INPUT|SELECT/.test(e.target.tagName)) return;
    if (/^\d$/.test(e.key)) tecla(e.key); else if (e.key === 'Backspace') tecla('x'); else if (e.key === 'Enter' && e.target.dataset?.a !== 'fechar') { e.preventDefault(); salvarLanc(); }
  });

  /* ---------- partida ---------- */
  function virada() {
    if (!S) return null;
    const f = D.processar(S);
    if (f.salarios || f.contas.length) salvar();
    return f.salarios ? ['ganho', 'Caiu o salário! Copo cheio.'] : f.contas.length ? ['gasto', `Descontei ${f.contas.length === 1 ? f.contas[0].nome : f.contas.length + ' contas'} do mês.`] : null;
  }
  let convite = null, diaVisto = D.hoje();
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !S || folha.open || D.hoje() === diaVisto) return;
    diaVisto = D.hoje(); hist.ciclo = null; const v = virada(); pintar(...(v || []));
  });
  addEventListener('storage', e => { if (e.key === 'pingo:v1' && !folha.open) { S = D.carregar(); app.innerHTML = ''; pintar(); } });

  $('.ab-gota').innerHTML = pingoSVG('feliz'); $('.ab-marca').innerHTML = marca;
  setTimeout(() => $('#abertura').remove(), 1300);
  const v0 = virada();
  setTimeout(() => { pintar(); if (v0) setTimeout(() => aba === 'inicio' && reagir(...v0), 700); }, 700);
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
