// Regras do dinheiro. Sem tela aqui: tudo em centavos (inteiros) e datas "AAAA-MM-DD" locais.
const Dados = (() => {
  const CHAVE = 'capi:v1', ANTIGA = 'pingo:v1'; // o app ja se chamou Pingo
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
    v: 1, nome: '', salario: 0, dia: 5, sobra: true, oculto: false,
    fixos: [], tx: [], autos: {}, ultimoCiclo: null, criado: hoje(),
  });

  function carregar() {
    try { const s = JSON.parse(localStorage.getItem(CHAVE) || localStorage.getItem(ANTIGA)); return valido(s) ? { ...novo(), ...s } : null; }
    catch { return null; }
  }
  function salvar(s) {
    try { localStorage.setItem(CHAVE, JSON.stringify(s)); return true; } catch { return false; }
  }
  const apagar = () => { try { localStorage.removeItem(CHAVE); localStorage.removeItem(ANTIGA); } catch {} };

  const cent = n => Number.isSafeInteger(n) && n >= 0;
  const ehData = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && iso(data(d)) === d;
  function valido(s) {
    return !!s && s.v === 1 && cent(s.salario) && s.dia >= 1 && s.dia <= 31 && Array.isArray(s.tx) && Array.isArray(s.fixos)
      && s.tx.every(t => t && cent(t.valor) && ehData(t.data) && (t.tipo === 'gasto' || t.tipo === 'ganho'))
      && s.fixos.every(f => f && cent(f.valor) && f.dia >= 1 && f.dia <= 31 && ehData(f.desde));
  }

  function lancar(s, t) {
    const x = { id: id(), criado: Date.now(), desc: '', ...t };
    s.tx.push(x);
    return x;
  }

  // Vencimentos de uma conta fixa entre duas datas (as duas entram).
  function vencimentos(f, de, ate) {
    const r = [], ini = de > f.desde ? de : f.desde, d = data(ini);
    for (let a = d.getFullYear(), m = d.getMonth(); ; m++) {
      const k = new Date(a, m, 1), v = noMes(k.getFullYear(), k.getMonth(), f.dia);
      if (v > ate) break;
      if (v >= ini) r.push(v);
    }
    return r;
  }
  const paga = (s, f, venc) => s.tx.some(t => t.fixo === f.id && t.venc === venc);
  const pagar = (s, f, venc, dt) => lancar(s, { tipo: 'gasto', valor: f.valor, desc: f.nome, cat: f.cat, data: dt, fixo: f.id, venc });

  // Coloca o salario de cada ciclo novo e desconta as contas automaticas que venceram.
  function processar(s, dt = hoje()) {
    const atual = cicloDe(dt, s.dia), feito = { salarios: 0, contas: [] };
    let c = s.ultimoCiclo ? cicloMais({ id: s.ultimoCiclo }, 1, s.dia) : atual;
    for (; c.id <= atual.id; c = cicloMais(c, 1, s.dia)) {
      if (s.salario > 0) { lancar(s, { tipo: 'ganho', valor: s.salario, desc: 'Salário', cat: 'salario', data: c.ini, base: true }); feito.salarios++; }
      s.ultimoCiclo = c.id;
    }
    for (const f of s.fixos) if (f.auto) for (const v of vencimentos(f, f.desde, dt)) {
      const k = f.id + ':' + v;
      if (s.autos[k]) continue;
      s.autos[k] = 1;
      if (!paga(s, f, v)) { pagar(s, f, v, v); feito.contas.push(f); }
    }
    return feito;
  }

  const salarioAtual = s => s.tx.filter(t => t.base).sort((a, b) => b.data.localeCompare(a.data))[0];

  function mudarSalario(s, valor, dt = hoje()) {
    const c = cicloDe(dt, s.dia), t = salarioAtual(s);
    s.salario = valor;
    if (t && t.data >= c.ini) { if (valor) t.valor = valor; else s.tx = s.tx.filter(x => x !== t); }
    else if (valor) lancar(s, { tipo: 'ganho', valor, desc: 'Salário', cat: 'salario', data: c.ini, base: true });
  }
  function mudarDia(s, dia, dt = hoje()) {
    if (dia === s.dia) return;
    const t = salarioAtual(s), antes = cicloDe(dt, s.dia);
    s.dia = dia;
    const c = cicloDe(dt, dia);
    if (t && t.data >= antes.ini) t.data = c.ini;
    s.ultimoCiclo = c.id;
  }

  // Se a conta ja foi paga neste ciclo, trocar o dia nao pode cobrar de novo.
  function mudarFixo(s, f, novo, dt = hoje()) {
    const c = cicloDe(dt, s.dia), dia = f.dia, no = x => x >= c.ini && x < c.fim;
    const antes = vencimentos(f, c.ini, c.fim).filter(no);
    Object.assign(f, novo);
    if (f.dia === dia) return;
    const depois = vencimentos(f, c.ini, c.fim).filter(no);
    antes.forEach((v, i) => {
      const t = s.tx.find(t => t.fixo === f.id && t.venc === v);
      if (t && depois[i]) { t.venc = depois[i]; s.autos[f.id + ':' + depois[i]] = 1; }
    });
  }

  const soma = (l, tipo) => l.reduce((n, t) => n + (t.tipo === tipo ? t.valor : 0), 0);
  const doCiclo = (s, c) => s.tx.filter(t => t.data >= c.ini && t.data < c.fim);

  function resumo(s, dt = hoje()) {
    const c = cicloDe(dt, s.dia), l = doCiclo(s, c), ant = s.sobra ? s.tx.filter(t => t.data < c.ini) : [];
    const veio = soma(ant, 'ganho') - soma(ant, 'gasto');
    const entrou = soma(l, 'ganho'), saiu = soma(l, 'gasto'), saldo = veio + entrou - saiu;
    const base = entrou + Math.max(0, veio), nivel = base > 0 ? Math.max(0, Math.min(1, saldo / base)) : 0;
    const ult = iso(new Date(data(c.fim).getFullYear(), data(c.fim).getMonth(), data(c.fim).getDate() - 1));
    const contas = s.fixos.flatMap(f => vencimentos(f, c.ini, ult).map(venc => ({ f, venc, paga: paga(s, f, venc) })))
      .sort((a, b) => a.venc.localeCompare(b.venc));
    const pendente = contas.reduce((n, x) => n + (x.paga ? 0 : x.f.valor), 0);
    const faltam = Math.max(1, dias(dt, c.fim)), livre = saldo - pendente;
    return { c, veio, entrou, saiu, saldo, base, nivel, contas, pendente, livre, faltam, porDia: Math.max(0, Math.floor(livre / faltam)) };
  }

  // Lanca a diferenca para o saldo do app bater com o do banco.
  function acertar(s, alvo, dt = hoje()) {
    const dif = alvo - resumo(s, dt).saldo;
    if (dif) lancar(s, { tipo: dif > 0 ? 'ganho' : 'gasto', valor: Math.abs(dif), desc: 'Acerto de saldo', cat: 'acerto', data: dt });
    return dif;
  }

  return { iso, data, hoje, id, dias, cicloDe, cicloMais, novo, carregar, salvar, apagar, valido, lancar, pagar, processar, mudarSalario, mudarDia, mudarFixo, resumo, acertar, doCiclo, soma };
})();
if (typeof module !== 'undefined') module.exports = Dados;
