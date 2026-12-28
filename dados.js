// Regras do dinheiro. Sem tela aqui: tudo em centavos (inteiros) e datas "AAAA-MM-DD" locais.
const Dados = (() => {
  const CHAVE = 'capi:v2', ANTIGAS = ['capi:v1', 'pingo:v1'];
  const p2 = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const data = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
  const hoje = () => iso(new Date());
  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const dias = (a, b) => Math.round((data(b) - data(a)) / 864e5);

  // Dia 31 vira o ultimo dia nos meses curtos.
  const noMes = (ano, mes, dia) => {
    const ult = new Date(ano, mes + 1, 0).getDate();
    return iso(new Date(ano, mes, Math.min(dia, ult)));
  };

  // O "mes" do app vai de um pagamento ate a vespera do proximo.
  function cicloDoMes(ano, mes, dia) {
    const ini = noMes(ano, mes, dia), n = new Date(ano, mes + 1, 1);
    return { id: ini.slice(0, 7), ini, fim: noMes(n.getFullYear(), n.getMonth(), dia) }; // fim nao entra
  }
  function cicloDe(dt, dia) {
    const d = data(dt), c = cicloDoMes(d.getFullYear(), d.getMonth(), dia);
    return dt >= c.ini ? c : cicloMais(c, -1, dia);
  }
  function cicloMais(c, n, dia) {
    const [a, m] = c.id.split('-').map(Number), d = new Date(a, m - 1 + n, 1);
    return cicloDoMes(d.getFullYear(), d.getMonth(), dia);
  }

  const novo = () => ({
    v: 2, nome: '', foto: '', salario: 0, dia: 5, sobra: true, oculto: false,
    fixos: [], tx: [], autos: {}, cartoes: [], compras: [], limites: {}, metas: [], eventos: [], planos: [], bruto: 0, vt: false, salarioMes: {}, avisos: { contas: true, entradas: true, diario: false }, ultimoCiclo: null, criado: hoje(),
  });

  // Dado ilegivel nunca e sobrescrito em silencio: fica guardado e a tela avisa.
  const QUEBRADO = 'capi:quebrado';
  let ruim = null;
  function carregar() {
    ruim = null;
    for (const k of [CHAVE, ...ANTIGAS]) {
      let t; try { t = localStorage.getItem(k); } catch { return null; }
      if (!t) continue;
      try { const s = JSON.parse(t); if (valido(s)) { ruim = null; return atualizar(s); } } catch {}
      ruim ??= t;
    }
    if (ruim) try { localStorage.setItem(QUEBRADO, ruim); } catch {}
    return null;
  }
  const quebrado = () => ruim;
  function salvar(s) {
    try { localStorage.setItem(CHAVE, JSON.stringify(s)); return true; } catch { return false; }
  }
  const apagar = () => { try { for (const k of [CHAVE, ...ANTIGAS]) localStorage.removeItem(k); } catch {} };

  const cent = n => Number.isSafeInteger(n) && n >= 0;
  const ehData = d => typeof d === 'string' && d >= '1990' && /^\d{4}-\d{2}-\d{2}$/.test(d) && iso(data(d)) === d;
  const texto = (t, n) => typeof t === 'string' && t.length <= n;
  const ehId = t => typeof t === 'string' && /^[\w:.-]{1,80}$/.test(t);
  const ehDia = d => Number.isInteger(d) && d >= 1 && d <= 31;
  const lista = (l, f) => l === undefined || (Array.isArray(l) && l.every(x => x && typeof x === 'object' && ehId(x.id) && f(x)) && new Set(l.map(x => x.id)).size === l.length);
  const mapa = (m, f) => m === undefined || (!!m && typeof m === 'object' && !Array.isArray(m) && Object.entries(m).every(([k, v]) => ehId(k) && f(v)));
  const talvez = (x, f) => x === undefined || x === null || f(x);
  function valido(s) {
    return !!s && (s.v === 1 || s.v === 2) && cent(s.salario) && ehDia(s.dia) && Array.isArray(s.tx) && Array.isArray(s.fixos)
      && talvez(s.nome, x => texto(x, 60)) && talvez(s.foto, x => x === '' || (texto(x, 120000) && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x))) && talvez(s.ultimoCiclo, x => /^\d{4}-(0[1-9]|1[0-2])$/.test(x)) && talvez(s.criado, ehData) && mapa(s.autos, () => true)
      && lista(s.tx, t => cent(t.valor) && ehData(t.data) && (t.tipo === 'gasto' || t.tipo === 'ganho') && ehId(t.cat) && talvez(t.desc, x => texto(x, 200)) && talvez(t.venc, ehData) && talvez(t.fixo, ehId) && talvez(t.fatura, x => /^\d{4}-\d{2}$/.test(x)) && talvez(t.cartao, ehId) && talvez(t.meta, ehId) && talvez(t.evento, ehId))
      && lista(s.fixos, f => cent(f.valor) && ehDia(f.dia) && ehData(f.desde) && talvez(f.ate, ehData) && talvez(f.cartao, ehId) && talvez(f.meta, ehId) && texto(f.nome, 80) && ehId(f.cat) && talvez(f.tipo, x => x === 'gasto' || x === 'ganho'))
      && lista(s.cartoes, c => texto(c.nome, 60) && cent(c.limite) && ehDia(c.fecha) && ehDia(c.vence) && talvez(c.caixinha, ehId) && talvez(c.fora, cent))
      && lista(s.compras, c => ehId(c.cartao) && cent(c.total) && Number.isInteger(c.vezes) && c.vezes >= 1 && c.vezes <= 99 && ehData(c.data) && ehId(c.cat) && talvez(c.fixo, ehId) && talvez(c.venc, ehData) && talvez(c.desc, x => texto(x, 200)))
      && lista(s.metas, m => texto(m.nome, 60) && cent(m.alvo) && talvez(m.inicial, cent)) && mapa(s.limites, cent) && mapa(s.salarioMes, cent) && talvez(s.bruto, cent) && mapa(s.avisos, x => typeof x === 'boolean')
      && lista(s.planos, p => texto(p.nome, 60) && talvez(p.ferias, f => cent(f.bruto) && Number.isInteger(f.dias) && f.dias > 0 && f.dias <= 30 && ehData(f.ini)) && lista(p.itens, i => texto(i.nome, 60) && cent(i.valor) && /^(entra|divida|quero)$/.test(i.tipo)))
      && lista(s.eventos, e => texto(e.nome, 60) && cent(e.valor) && ehData(e.data) && ehId(e.cat) && (e.tipo === 'gasto' || e.tipo === 'ganho'));
  }
  function atualizar(s) {
    const r = { ...novo() };
    for (const k of Object.keys(r)) if (s[k] !== undefined && s[k] !== null) r[k] = s[k];
    r.avisos = { ...novo().avisos, ...r.avisos };
    r.autos = Object.fromEntries(Object.entries(r.autos).map(([k, v]) => [k.replace(/(:\d{4}-\d{2})-\d{2}$/, '$1'), v]));
    r.v = 2;
    return r;
  }

  function lancar(s, t) {
    const x = { id: id(), criado: Date.now(), desc: '', ...t };
    s.tx.push(x);
    return x;
  }

  // Vencimentos de uma conta fixa entre duas datas (as duas entram).
  function vencimentos(f, de, ate) {
    const r = [], ini = de > f.desde ? de : f.desde, d = data(ini);
    if (f.ate && f.ate < ate) ate = f.ate;
    for (let a = d.getFullYear(), m = d.getMonth(); ; m++) {
      const k = new Date(a, m, 1), v = noMes(k.getFullYear(), k.getMonth(), f.dia);
      if (v > ate) break;
      if (v >= ini) r.push(v);
    }
    return r;
  }
  // Uma conta vence uma vez por mes: a chave e o mes, assim trocar o dia nunca cobra de novo.
  const chaveMes = (f, venc) => f.id + ':' + venc.slice(0, 7);
  const pular = (s, f, venc) => { s.autos[chaveMes(f, venc)] = 'pulou'; };
  const paga = (s, f, venc) => { const e = t => t.fixo === f.id && t.venc && t.venc.slice(0, 7) === venc.slice(0, 7); return s.tx.find(e) || s.compras.find(e); };
  // Assinatura no cartao: em vez de sair do saldo, vira compra na fatura.
  const noCartao = (s, f) => f.cartao && s.cartoes.some(c => c.id === f.cartao);
  function cobrar(s, f, venc) {
    const c = { id: D_ID(f, venc), criado: Date.now(), cartao: f.cartao, desc: f.nome, cat: f.cat, data: venc, total: f.valor, vezes: 1, fixo: f.id, venc };
    if (!s.compras.some(x => x.id === c.id)) s.compras.push(c);
  }
  const D_ID = (f, venc) => 'auto:' + chaveMes(f, venc);
  const pagar = (s, f, venc, dt) => lancar(s, { tipo: f.tipo === 'ganho' ? 'ganho' : 'gasto', valor: f.valor, desc: f.nome, cat: f.cat, data: dt, fixo: f.id, venc, ...(f.meta ? { meta: f.meta } : {}) });

  // Coloca o salario de cada ciclo novo e desconta as contas automaticas que venceram.
  function processar(s, dt = hoje()) {
    const atual = cicloDe(dt, s.dia), feito = { salarios: 0, contas: [] };
    let c = s.ultimoCiclo ? cicloMais({ id: s.ultimoCiclo }, 1, s.dia) : atual;
    if (c.id < atual.id) { const lim = cicloMais(atual, -60, s.dia); if (c.id < lim.id) c = lim; }
    for (; c.id <= atual.id; c = cicloMais(c, 1, s.dia)) {
      if (s.salario > 0) { const v = s.salarioMes?.[c.id] ?? s.salario; if (v > 0) { porSalario(s, c, v); feito.salarios++; } }
      s.ultimoCiclo = c.id;
    }
    for (const f of s.fixos) if (f.auto || noCartao(s, f)) for (const v of vencimentos(f, f.autoDesde > f.desde ? f.autoDesde : f.desde, dt)) {
      const k = chaveMes(f, v);
      if (s.autos[k]) continue;
      s.autos[k] = 1;
      if (!paga(s, f, v)) { if (noCartao(s, f)) cobrar(s, f, v); else pagar(s, f, v, v).id = 'auto:' + k; feito.contas.push(f); }
    }
    return feito;
  }

  // Id fixo: dois aparelhos que lancam o mesmo salario geram o mesmo registro.
  const porSalario = (s, c, valor) => { lancar(s, { tipo: 'ganho', valor, desc: 'Salário', cat: 'salario', data: c.ini, base: true }).id = 'sal:' + c.ini; };
  const salarioDo = (s, c) => s.tx.find(t => t.id === 'sal:' + c.ini) || s.tx.find(t => t.base && t.data >= c.ini && t.data < c.fim);

  function mudarSalario(s, valor, dt = hoje()) {
    processar(s, dt);
    const c = cicloDe(dt, s.dia), t = salarioDo(s, c);
    s.salario = valor;
    if (t) { if (valor) t.valor = valor; else s.tx = s.tx.filter(x => x !== t); }
    else if (valor) porSalario(s, c, valor);
  }
  function mudarDia(s, dia, dt = hoje()) {
    if (dia === s.dia) return;
    processar(s, dt);
    const antes = cicloDe(dt, s.dia), t = salarioDo(s, antes);
    s.dia = dia;
    const c = cicloDe(dt, dia);
    // So muda a data do salario se for o mesmo mes, ou se for o primeiro (correcao do cadastro).
    const unico = s.tx.filter(x => x.base).length === 1, novoMes = c.id > antes.id && !unico;
    if (t && !novoMes) { t.data = c.ini; t.id = 'sal:' + c.ini; }
    else if (novoMes && s.salario) porSalario(s, c, s.salario);
    s.ultimoCiclo = c.id;
  }

  function mudarFixo(s, f, novo, dt = hoje()) {
    const dia = f.dia, auto = f.auto, mes = dt.slice(0, 8) + '01';
    Object.assign(f, novo);
    if (f.dia !== dia && mes > f.desde) f.desde = mes; // dia novo so vale deste mes em diante
    if (f.auto && !auto) f.autoDesde = dt;             // o que venceu com o automatico desligado fica em aberto
  }

  const soma = (l, tipo) => l.reduce((n, t) => n + (t.tipo === tipo ? t.valor : 0), 0);
  const doCiclo = (s, c) => s.tx.filter(t => t.data >= c.ini && t.data < c.fim);


  /* ---------- cartao ---------- */
  // A fatura leva o nome do mes em que vence. Compra no dia do fechamento ja cai na seguinte.
  function faturaEm(c, ano, mes) { // mes do fechamento
    const f = new Date(ano, mes, 1), fecha = noMes(f.getFullYear(), f.getMonth(), c.fecha);
    const v = new Date(ano, mes + (c.vence > c.fecha ? 0 : 1), 1), venc = noMes(v.getFullYear(), v.getMonth(), c.vence);
    return { id: venc.slice(0, 7), fecha, venc };
  }
  function faturaDaCompra(c, dt, mais = 0) {
    const d = data(dt), a = d.getFullYear(), m = d.getMonth();
    return faturaEm(c, a, m + (dt < noMes(a, m, c.fecha) ? 0 : 1) + mais);
  }
  // Os centavos que sobram da divisao vao na primeira parcela.
  const parcela = (k, i) => Math.floor(k.total / k.vezes) + (i === 0 ? k.total % k.vezes : 0);
  function faturas(s, c) {
    const m = new Map();
    for (const k of s.compras) if (k.cartao === c.id) for (let i = 0; i < k.vezes; i++) {
      const f = faturaDaCompra(c, k.data, i);
      if (!m.has(f.id)) m.set(f.id, { ...f, cartao: c, itens: [], pagos: [], total: 0, pago: 0 });
      const x = m.get(f.id); x.itens.push({ compra: k, n: i + 1, valor: parcela(k, i) }); x.total += parcela(k, i);
    }
    for (const t of s.tx) if (t.cartao === c.id && t.fatura && m.has(t.fatura)) { m.get(t.fatura).pago += t.valor; m.get(t.fatura).pagos.push(t); }
    return [...m.values()].map(f => ({ ...f, falta: Math.max(0, f.total - f.pago) })).sort((a, b) => a.id.localeCompare(b.id));
  }
  const usado = (s, c) => faturas(s, c).reduce((n, f) => n + f.falta, 0);
  const pagarFatura = (s, f, dt = hoje(), valor = f.falta) => lancar(s, { tipo: 'gasto', valor, desc: 'Fatura ' + f.cartao.nome, cat: 'fatura', data: dt, cartao: f.cartao.id, fatura: f.id });

  /* ---------- metas ---------- */
  const guardado = (s, m) => s.tx.reduce((n, t) => n + (t.meta === m.id ? (t.tipo === 'gasto' ? t.valor : -t.valor) : 0), m.inicial || 0);
  // Limite garantido: o dinheiro guardado na caixinha vira limite. c.fora e o rendimento, que o banco nao conta.
  const caixinha = (s, c) => s.metas.find(m => m.id === c.caixinha);
  const garantido = (s, c) => { const m = caixinha(s, c); return m ? Math.max(0, guardado(s, m) - (c.fora || 0)) : 0; };
  const limite = (s, c) => caixinha(s, c) ? garantido(s, c) : c.limite;
  // Quanto da caixinha pode sair: o que garante compras em aberto fica preso.
  function livreNaMeta(s, m) { const c = s.cartoes.find(c => c.caixinha === m.id), g = guardado(s, m); return c ? Math.max(0, Math.min(g, g - usado(s, c))) : g; }
  const moverMeta = (s, m, valor, dt = hoje()) => lancar(s, { tipo: valor > 0 ? 'gasto' : 'ganho', valor: Math.abs(valor), desc: m.nome, cat: 'meta', data: dt, meta: m.id });

  /* ---------- consumo: o que foi gasto de verdade, por categoria ---------- */
  // Pagar fatura ou guardar dinheiro nao e consumo. Compra parcelada conta uma parcela por mes.
  function consumo(s, c) {
    const por = {}, poe = (k, v) => { por[k] = (por[k] || 0) + v; };
    for (const t of doCiclo(s, c)) if (t.tipo === 'gasto' && !t.meta && !t.fatura) poe(t.cat, t.valor);
    for (const k of s.compras) { const d = data(k.data); for (let i = 0; i < k.vezes; i++) { const x = noMes(new Date(d.getFullYear(), d.getMonth() + i, 1).getFullYear(), (d.getMonth() + i) % 12, d.getDate()); if (x >= c.fim) break; if (x >= c.ini) poe(k.cat, parcela(k, i)); } }
    return { por, total: Object.values(por).reduce((a, b) => a + b, 0) };
  }

  const semMeta = l => l.filter(t => !t.meta);
  function resumo(s, dt = hoje()) {
    const c = cicloDe(dt, s.dia), l = doCiclo(s, c), ant = s.sobra ? s.tx.filter(t => t.data < c.ini) : [];
    const veio = soma(ant, 'ganho') - soma(ant, 'gasto');
    const saldo = veio + soma(l, 'ganho') - soma(l, 'gasto'), entrou = soma(semMeta(l), 'ganho'), saiu = soma(semMeta(l), 'gasto');
    const base = entrou + Math.max(0, veio), nivel = base > 0 ? Math.max(0, Math.min(1, saldo / base)) : 0;
    const f0 = data(c.fim), ult = iso(new Date(f0.getFullYear(), f0.getMonth(), f0.getDate() - 1));
    // Ganhos fixos que ainda nao cairam aparecem a parte: dinheiro que nao chegou nao entra no "pode gastar".
    const receber = s.fixos.filter(f => f.tipo === 'ganho').flatMap(f => vencimentos(f, c.ini, ult).filter(v => s.autos[chaveMes(f, v)] !== 'pulou').map(venc => { const t = paga(s, f, venc); return { f, venc, valor: t ? t.valor : f.valor, paga: !!t }; }))
      .sort((a, b) => a.venc.localeCompare(b.venc));
    // Acontecimentos planejados: contam no ciclo da data, e continuam aparecendo se passaram e ninguem confirmou.
    const eventos = tipo => s.eventos.filter(e => e.tipo === tipo && e.data <= ult && !s.tx.some(t => t.evento === e.id)).map(e => ({ e, venc: e.data, valor: e.valor, paga: false }));
    receber.push(...eventos('ganho')); receber.sort((a, b) => a.venc.localeCompare(b.venc));
    const contas = [
      ...eventos('gasto'),
      ...s.fixos.filter(f => f.tipo !== 'ganho' && !noCartao(s, f)).flatMap(f => vencimentos(f, f.desde, ult).filter(v => s.autos[chaveMes(f, v)] !== 'pulou')
        .map(venc => { const t = paga(s, f, venc); return { f, venc, valor: t ? t.valor : f.valor, paga: !!t }; })
        .filter(x => x.venc >= c.ini || (!x.paga && !s.autos[chaveMes(f, x.venc)]))), // de meses passados, so as atrasadas
      ...s.cartoes.flatMap(k => faturas(s, k).filter(f => f.venc <= ult && (f.falta || f.venc >= c.ini)).map(f => ({ fatura: f, venc: f.venc, valor: f.falta || f.total, paga: !f.falta }))),
    ].sort((a, b) => a.venc.localeCompare(b.venc));
    const pendente = contas.reduce((n, x) => n + (x.paga ? 0 : x.valor), 0);
    const faltam = Math.max(1, dias(dt, c.fim)), livre = saldo - pendente;
    return { c, veio, entrou, saiu, saldo, base, nivel, contas, receber, pendente, livre, faltam, porDia: Math.max(0, Math.floor(livre / faltam)) };
  }

  /* ---------- ferias ---------- */
  // INSS por faixas (tabela de 2026). Nao calcula Imposto de Renda.
  const inss = v => { let r = 0, de = 0; for (const [ate, p] of [[162100, .075], [290284, .09], [435427, .12], [847555, .14]]) { if (v <= de) break; r += (Math.min(v, ate) - de) * p; de = ate; } return Math.round(r); };
  // Ferias pagas: dias + 1/3, menos INSS. Os meses em que ela cai tem salario so dos dias trabalhados.
  function ferias(bruto, dias, ini, vt) {
    const parte = n => Math.round(bruto * n / 30), base = parte(dias), terco = Math.round(base / 3), total = base + terco, normal = bruto - inss(bruto) - (vt ? Math.round(bruto * .06) : 0);
    const d0 = data(ini), fim = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + dias - 1), cai = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - 2), meses = [];
    for (let m = new Date(d0.getFullYear(), d0.getMonth(), 1); m <= fim; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
      const ult = new Date(m.getFullYear(), m.getMonth() + 1, 0), a = d0 > m ? d0 : m, b = fim < ult ? fim : ult, fora = Math.round((b - a) / 864e5) + 1;
      const trab = fora >= ult.getDate() ? 0 : Math.max(0, 30 - fora), sal = parte(trab), fer = Math.round(total * fora / dias), prox = new Date(m.getFullYear(), m.getMonth() + 1, 1);
      meses.push({ mes: iso(m).slice(0, 7), paga: iso(prox).slice(0, 7), fora, valor: Math.max(0, sal - (inss(sal + fer) - inss(fer)) - (vt ? Math.round(sal * .06) : 0)), normal });
    }
    const liquido = total - inss(total), perde = meses.reduce((n, m) => n + m.normal - m.valor, 0);
    return { base, terco, inss: inss(total), liquido, cai: iso(cai), volta: iso(new Date(fim.getFullYear(), fim.getMonth(), fim.getDate() + 1)), meses, normal, perde, extra: liquido - perde };
  }

  /* ---------- planos: a conta fecha? ---------- */
  function contaPlano(p) {
    const vale = p.itens.filter(i => !i.fora), soma = t => vale.reduce((n, i) => n + (i.tipo === t ? i.valor : 0), 0);
    const entra = soma('entra'), dividas = soma('divida'), quero = soma('quero'), sobra = entra - dividas - quero, r = { entra, dividas, quero, sobra, cortar: [], pagar: [] };
    if (sobra >= 0) return r;
    // Nao fecha: primeiro mexe no que e desejo. Um item so, o menor que resolve; senao, os maiores ate resolver.
    const falta = -sobra, q = vale.filter(i => i.tipo === 'quero').sort((a, b) => a.valor - b.valor), um = q.find(i => i.valor >= falta);
    if (um) r.cortar = [um];
    else { let n = 0; for (const i of q.reverse()) { if (n >= falta) break; r.cortar.push(i); n += i.valor; } }
    // Nem sem os desejos: diz quais dividas cabem, na ordem da lista.
    if (dividas > entra) { let n = entra; for (const i of vale) if (i.tipo === 'divida' && i.valor <= n) { r.pagar.push(i); n -= i.valor; } }
    return r;
  }

  /* ---------- agenda de avisos ---------- */
  // Simula os proximos dias numa copia e lista o que vale avisar. "dinheiro" formata (ou esconde) os valores.
  function agenda(s, dt, dinheiro, ate = 45) {
    const c = JSON.parse(JSON.stringify(s)), l = [], p = c.avisos, mais = (d, n) => { const x = data(d); x.setDate(x.getDate() + n); return iso(x); };
    const poe = (chave, dia, titulo, corpo, h = 9) => { if (dia >= dt) l.push({ chave: chave + ':' + dia, dia, hora: h, titulo, corpo }); };
    const fim = mais(dt, ate), nasceu = new Set(c.tx.map(t => t.id));
    // Simula so o salario e as contas automaticas; o que e manual segue em aberto.
    for (let d = dt; d <= fim; d = mais(d, 1)) processar(c, d);
    if (p.entradas) for (const t of c.tx) if (!nasceu.has(t.id) && t.tipo === 'ganho') poe('entrou:' + t.id, t.data, t.base ? 'Salário na conta' : t.desc, `${dinheiro(t.valor)} já somados no seu saldo.`);
    for (const f of s.fixos) for (const v of vencimentos(f, f.desde > dt ? f.desde : mais(dt, -2), fim)) {
      if (paga(s, f, v) || s.autos[chaveMes(f, v)]) continue;
      if (f.tipo === 'ganho') { if (p.entradas && !f.auto) poe('fixo:' + f.id, v, f.nome, `Era para cair hoje: ${dinheiro(f.valor)}. Já recebeu?`); continue; }
      if (!p.contas || noCartao(s, f)) continue;
      poe('antes:' + f.id, mais(v, -1), `${f.nome} vence amanhã`, f.auto ? `${dinheiro(f.valor)} saem do saldo sozinhos.` : `${dinheiro(f.valor)}. Lembre de pagar.`);
      if (!f.auto) { poe('hoje:' + f.id, v, `${f.nome} vence hoje`, `${dinheiro(f.valor)}. Pagou? Marque no app.`); poe('passou:' + f.id, mais(v, 2), `${f.nome} está em aberto`, 'Venceu há 2 dias. Se já pagou, marque no app.'); }
    }
    if (p.contas) for (const k of s.cartoes) for (const f of faturas(s, k)) if (f.falta && f.venc <= fim) {
      const id = k.id + ':' + f.id; poe('fechou:' + id, f.fecha, `Fatura ${k.nome} fechou`, `${dinheiro(f.falta)}, vence dia ${data(f.venc).getDate()}.`);
      poe('fatura:' + id, mais(f.venc, -1), `Fatura ${k.nome} vence amanhã`, `${dinheiro(f.falta)}. Lembre de pagar.`); poe('faturahoje:' + id, f.venc, `Fatura ${k.nome} vence hoje`, `${dinheiro(f.falta)}. Pagou? Marque no app.`);
    }
    for (const e of s.eventos) if (e.data <= fim && !s.tx.some(t => t.evento === e.id) && (e.tipo === 'ganho' ? p.entradas : p.contas)) poe('evento:' + e.id, e.data, `${e.nome} é hoje`, `Previsto: ${dinheiro(e.valor)}. Confirme no app quando acontecer.`);
    if (p.diario) for (let d = dt, n = 0; n < 30; d = mais(d, 1), n++) poe('diario', d, 'Gastou algo hoje?', 'Anote em segundos, antes de esquecer.', 20);
    return l.sort((a, b) => a.dia.localeCompare(b.dia) || a.hora - b.hora).slice(0, 150);
  }

  /* ---------- juntar aparelhos ---------- */
  // Compara cada lado com a ultima versao em comum (base). So um lado mexeu: vale ele. Os dois: vale o daqui.
  function juntar(base, aqui, la) {
    const canon = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([m], [n]) => m < n ? -1 : 1)) : v);
    const ig = (a, b) => canon(a) === canon(b), esc = (b, a, l) => ig(a, b) ? l : a;
    const r = { ...novo() };
    for (const k of Object.keys(r)) {
      const b = base?.[k], a = aqui[k], l = la[k];
      if (Array.isArray(r[k])) {
        const M = x => new Map((x || []).map(i => [i.id, i])), B = M(b), A = M(a), L = M(l);
        r[k] = [...new Set([...L.keys(), ...A.keys()])].map(i => esc(B.get(i), A.get(i), L.get(i))).filter(Boolean);
      } else if (k === 'autos' || k === 'limites' || k === 'salarioMes') {
        r[k] = {};
        for (const i of new Set([...Object.keys(l || {}), ...Object.keys(a || {})])) { const v = esc(b?.[i], a?.[i], l?.[i]); if (v !== undefined) r[k][i] = v; }
      } else r[k] = k === 'ultimoCiclo' ? [a, l].filter(Boolean).sort().at(-1) ?? null : esc(b, a, l);
    }
    r.v = 2;
    return r;
  }

  // Lanca a diferenca para o saldo do app bater com o do banco.
  function acertar(s, alvo, dt = hoje()) {
    const dif = alvo - resumo(s, dt).saldo;
    if (dif) lancar(s, { tipo: dif > 0 ? 'ganho' : 'gasto', valor: Math.abs(dif), desc: 'Acerto de saldo', cat: 'acerto', data: dt });
    return dif;
  }

  return { ferias, contaPlano, caixinha, garantido, limite, livreNaMeta, noCartao, agenda, quebrado, pular, atualizar, faturaDaCompra, faturas, usado, pagarFatura, parcela, guardado, moverMeta, consumo, juntar, vencimentos, iso, data, hoje, id, dias, cicloDe, cicloMais, novo, carregar, salvar, apagar, valido, lancar, pagar, processar, mudarSalario, mudarDia, mudarFixo, resumo, acertar, doCiclo, soma };
})();
if (typeof module !== 'undefined') module.exports = Dados;
