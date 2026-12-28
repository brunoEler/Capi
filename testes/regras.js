// node testes/regras.js
const D = require('../dados.js'), a = require('assert');
const c = x => JSON.parse(JSON.stringify(x));
const base = (dt, o) => { const s = Object.assign(D.novo(), { salario: 300000, dia: 5, criado: dt }, o); D.processar(s, dt); return s; };
const fixo = (o) => ({ id: 'a', nome: 'Aluguel', valor: 100000, cat: 'casa', dia: 10, auto: true, desde: '2026-12-05', ...o });
const T = {
  'conta automatica, pendente e por dia'() {
    const s = base('2026-12-28', { fixos: [fixo(), fixo({ id: 'b', valor: 10000, dia: 31, auto: false })] }), r = D.resumo(s, '2026-12-28');
    a.deepEqual([r.saldo, r.pendente, r.faltam, r.porDia, r.c.ini], [200000, 10000, 8, 23750, '2026-12-05']);
    D.processar(s, '2026-12-28'); a.equal(s.tx.length, 2);
  },
  'meses sem abrir, sobra e conta apagada'() {
    const s = base('2026-12-28', { fixos: [fixo()] }); D.processar(s, '2027-03-06');
    a.equal(D.resumo(s, '2027-03-06').saldo, 4 * 300000 - 3 * 100000);
    s.sobra = false; a.equal(D.resumo(s, '2027-03-06').saldo, 300000); s.sobra = true;
    s.tx = s.tx.filter(t => t.venc !== '2027-02-10'); D.processar(s, '2027-03-06'); a.equal(s.tx.filter(t => t.fixo).length, 2);
  },
  'mudar o vencimento nunca cobra de novo'() {
    const s = base('2026-08-13', { fixos: [fixo({ dia: 12, desde: '2026-08-05' })] }); D.processar(s, '2026-12-20');
    const antes = D.resumo(s, '2026-12-20').saldo; D.mudarFixo(s, s.fixos[0], { dia: 15 }, '2026-12-20'); D.processar(s, '2026-12-20');
    a.equal(D.resumo(s, '2026-12-20').saldo, antes);
    D.processar(s, '2027-01-16'); a.equal(s.tx.filter(t => t.fixo).at(-1).data, '2027-01-15');
    const q = base('2027-01-04', { fixos: [fixo({ dia: 3, desde: '2026-12-05' })] }); a.equal(q.tx.filter(t => t.fixo).length, 1);
    D.mudarFixo(q, q.fixos[0], { dia: 10 }, '2027-01-12'); D.processar(q, '2027-01-12'); a.equal(q.tx.filter(t => t.fixo).length, 1);
    const w = base('2027-01-12', { fixos: [fixo({ dia: 12, desde: '2027-01-05' })] }); D.mudarFixo(w, w.fixos[0], { dia: 3 }, '2027-01-12'); D.processar(w, '2027-02-04');
    a.deepEqual(w.tx.filter(t => t.fixo).map(t => t.data), ['2027-01-12', '2027-02-03']);
  },
  'religar o automatico nao cobra o passado'() {
    const s = base('2026-08-13', { fixos: [fixo({ desde: '2026-08-05' })] }), f = s.fixos[0]; D.mudarFixo(s, f, { auto: false }, '2026-09-01');
    D.processar(s, '2026-12-20'); const n = s.tx.filter(t => t.fixo).length; D.mudarFixo(s, f, { auto: true }, '2026-12-20'); D.processar(s, '2026-12-20');
    a.equal(s.tx.filter(t => t.fixo).length, n); D.processar(s, '2027-01-10'); a.equal(s.tx.filter(t => t.fixo).length, n + 1);
  },
  'conta atrasada continua aparecendo, pulada some'() {
    const s = base('2026-12-20', { fixos: [fixo({ auto: false })] }); D.processar(s, '2027-01-06'); let r = D.resumo(s, '2027-01-06');
    a.deepEqual(r.contas.map(x => x.venc), ['2026-12-10', '2027-01-10']); a.equal(r.pendente, 200000);
    D.pular(s, s.fixos[0], '2026-12-10'); a.equal(D.resumo(s, '2027-01-06').pendente, 100000);
  },
  'mudar o dia do pagamento'() {
    const q = base('2026-12-10', { salario: 100 }); D.mudarDia(q, 20, '2026-12-10'); a.deepEqual(q.tx.map(t => t.data), ['2026-11-20']);
    D.processar(q, '2026-12-20'); a.equal(q.tx.length, 2); D.mudarDia(q, 5, '2026-12-20'); D.processar(q, '2026-12-20'); a.equal(q.tx.length, 2);
    const w = base('2026-11-10', { salario: 100 }); D.processar(w, '2027-01-03'); D.mudarDia(w, 1, '2027-01-03'); a.deepEqual(w.tx.map(t => t.data).sort(), ['2026-11-05', '2026-12-05', '2027-01-01']);
    D.processar(w, '2027-02-02'); a.equal(w.tx.length, 4); a.equal(new Set(w.tx.map(t => t.id)).size, 4);
  },
  'salario com a tela aberta na virada'() {
    const s = base('2027-01-04', {}); D.mudarSalario(s, 320000, '2027-01-05'); D.processar(s, '2027-01-05'); a.deepEqual(s.tx.map(t => t.valor), [300000, 320000]);
    const q = base('2027-01-04', {}); D.mudarDia(q, 4, '2027-01-05'); D.processar(q, '2027-01-05'); a.equal(q.tx.length, 2);
  },
  'mudar salario e acertar saldo'() {
    const q = base('2026-12-20', { salario: 100 }); D.mudarSalario(q, 0, '2026-12-20'); a.equal(q.tx.length, 0); D.mudarSalario(q, 70, '2026-12-20');
    a.equal(D.resumo(q, '2026-12-20').entrou, 70); D.acertar(q, -500, '2026-12-20'); a.equal(D.resumo(q, '2026-12-20').saldo, -500);
  },
  'dia 31'() {
    a.deepEqual([D.cicloDe('2027-02-28', 31).ini, D.cicloDe('2027-02-28', 31).fim, D.cicloDe('2027-02-27', 31).ini], ['2027-02-28', '2027-03-31', '2027-01-31']);
  },
  'cartao: faturas, limite e pagamento'() {
    const s = base('2026-12-10', { salario: 500000, cartoes: [{ id: 'c', nome: 'Roxo', limite: 200000, fecha: 28, vence: 7 }] }), k = s.cartoes[0];
    s.compras = [{ id: 'k1', cartao: 'c', desc: 'TV', cat: 'casa', data: '2026-12-10', total: 100000, vezes: 3 }, { id: 'k2', cartao: 'c', desc: '', cat: 'lazer', data: '2026-12-28', total: 5000, vezes: 1 }];
    const f = D.faturas(s, k); a.deepEqual(f.map(x => [x.venc, x.total]), [['2027-01-07', 33334], ['2027-02-07', 38333], ['2027-03-07', 33333]]);
    a.equal(D.usado(s, k), 105000); a.equal(D.resumo(s, '2026-12-20').pendente, 0);
    D.processar(s, '2027-01-06'); a.equal(D.resumo(s, '2027-01-06').pendente, 33334);
    D.pagarFatura(s, f[0], '2027-01-06'); a.equal(D.resumo(s, '2027-01-06').saldo, 966666); a.equal(D.resumo(s, '2027-01-06').pendente, 0); a.equal(D.usado(s, k), 71666);
    a.equal(D.consumo(s, D.cicloDe('2026-12-20', 5)).total, 38334); a.equal(D.consumo(s, D.cicloDe('2027-01-10', 5)).total, 33333);
    a.equal(D.resumo(s, '2027-04-06').pendente, 71666);
    s.compras = [{ id: 'k', cartao: 'c', cat: 'casa', data: '2026-10-31', total: 600, vezes: 6 }]; let t = 0;
    for (let i = 0; i < 12; i++) t += D.consumo(s, D.cicloMais(D.cicloDe('2026-10-10', 5), i, 5)).total; a.equal(t, 600);
  },
  'metas saem do saldo mas nao sao gasto'() {
    const s = base('2026-12-10', { metas: [{ id: 'm', nome: 'Viagem', alvo: 1000 }] }), an = D.resumo(s, '2026-12-10');
    D.moverMeta(s, s.metas[0], 200, '2026-12-10'); D.moverMeta(s, s.metas[0], -50, '2026-12-10'); const de = D.resumo(s, '2026-12-10');
    a.deepEqual([D.guardado(s, s.metas[0]), an.saldo - de.saldo, de.saiu, de.entrou], [150, 150, an.saiu, an.entrou]);
  },
  'juntar dois aparelhos'() {
    const b = base('2026-12-10', { fixos: [fixo()] }); for (const v of [1, 2]) D.lancar(b, { tipo: 'gasto', valor: v * 100, cat: 'casa', data: '2026-12-10' });
    const x = c(b), y = c(b); D.processar(x, '2027-01-11'); D.processar(y, '2027-01-11');
    x.tx = x.tx.filter(t => t.valor !== 100); y.tx.find(t => t.valor === 200).valor = 250; D.lancar(x, { tipo: 'gasto', valor: 7, cat: 'casa', data: '2027-01-06' }); y.nome = 'Z';
    const j = D.juntar(b, x, y); a.deepEqual(j.tx.map(t => t.valor).sort((m, n) => m - n), [7, 250, 100000, 100000, 300000, 300000]);
    a.equal(D.resumo(j, '2027-01-11').saldo, D.resumo(D.juntar(b, y, x), '2027-01-11').saldo); a.equal(j.nome, 'Z'); a.equal(j.ultimoCiclo, '2027-01');
  },
  'outros ganhos do mes'() {
    const s = base('2026-12-06', { salario: 70100, fixos: [fixo({ id: 'p', nome: 'Pe-de-Meia', valor: 10000, dia: 20, tipo: 'ganho', cat: 'extra' })] }); let r = D.resumo(s, '2026-12-06');
    a.deepEqual([r.saldo, r.contas.length, r.receber.length, r.pendente], [70100, 0, 1, 0]);
    D.processar(s, '2026-12-20'); r = D.resumo(s, '2026-12-20'); a.deepEqual([r.saldo, r.entrou, r.receber[0].paga], [80100, 80100, true]);
    D.processar(s, '2027-02-21'); a.equal(D.resumo(s, '2027-02-21').saldo, 3 * 80100);
  },
  'acontecimentos'() {
    const s = base('2026-12-06', { eventos: [{ id: 'e', nome: 'Ferias', tipo: 'ganho', valor: 50000, data: '2027-01-20', cat: 'ferias' }, { id: 'g', nome: 'Viagem', tipo: 'gasto', valor: 20000, data: '2026-12-30', cat: 'viagem' }] });
    let r = D.resumo(s, '2026-12-06'); a.deepEqual([r.pendente, r.receber.length, r.saldo], [20000, 0, 300000]);
    D.processar(s, '2027-01-21'); r = D.resumo(s, '2027-01-21'); a.deepEqual([r.receber.length, r.pendente], [1, 20000]);
    D.lancar(s, { tipo: 'ganho', valor: 48000, cat: 'ferias', data: '2027-01-21', evento: 'e' }); a.equal(D.resumo(s, '2027-01-21').receber.length, 0); a(D.valido(s));
  },
  'agenda de avisos'() {
    const s = base('2026-12-20', { fixos: [fixo({ id: 'm', nome: 'Luz', auto: false, dia: 28 }), fixo({ id: 'x', nome: 'Net', dia: 30 }), fixo({ id: 'g', nome: 'Pe', tipo: 'ganho', cat: 'extra', dia: 22 })], cartoes: [{ id: 'c', nome: 'Roxo', limite: 0, fecha: 27, vence: 7 }], compras: [{ id: 'k', cartao: 'c', cat: 'casa', data: '2026-12-20', total: 900, vezes: 1 }] });
    const antes = JSON.stringify(s), l = D.agenda(s, '2026-12-20', c => 'R$' + c / 100, 20), t = l.map(x => x.dia.slice(5) + ' ' + x.titulo); a.equal(JSON.stringify(s), antes);
    a.deepEqual(t, ['12-22 Pe', '12-27 Luz vence amanhã', '12-27 Fatura Roxo fechou', '12-28 Luz vence hoje', '12-29 Net vence amanhã', '12-30 Luz está em aberto', '01-05 Salário na conta', '01-06 Fatura Roxo vence amanhã', '01-07 Fatura Roxo vence hoje']);
    D.pagar(s, s.fixos[0], '2026-12-28', '2026-12-20'); a(!D.agenda(s, '2026-12-20', String, 20).some(x => /Luz/.test(x.titulo)));
    s.avisos = { contas: false, entradas: false, diario: true }; const d = D.agenda(s, '2026-12-20', String); a.equal(d.length, 30); a.equal(new Set(d.map(x => x.chave)).size, 30);
  },
  'assinatura no cartao e limite garantido'() {
    const s = base('2026-12-08', { cartoes: [{ id: 'c', nome: 'Nu', limite: 0, fecha: 2, vence: 10, caixinha: 'm', fora: 13 }], metas: [{ id: 'm', nome: 'Caixinha', alvo: 0, inicial: 28476 }], fixos: [fixo({ id: 'cl', nome: 'Claude', valor: 12000, cartao: 'c' })] }), c0 = s.cartoes[0], m = s.metas[0];
    a.equal(D.limite(s, c0), 28463); D.processar(s, '2026-12-11'); D.processar(s, '2026-12-11');
    a.deepEqual([D.resumo(s, '2026-12-11').saldo, s.compras.length, D.usado(s, c0), D.resumo(s, '2026-12-11').contas.length], [300000, 1, 12000, 0]); a(D.valido(s));
    a.equal(D.livreNaMeta(s, m), 16476); D.moverMeta(s, m, 5000, '2026-12-11'); a.equal(D.limite(s, c0), 33463);
    D.processar(s, '2027-01-06'); a.equal(D.resumo(s, '2027-01-06').pendente, 12000);
    a(!D.agenda(s, '2027-01-06', String, 20).some(x => /Claude vence/.test(x.titulo)));
    const x = c(s), y = c(s); D.processar(x, '2027-01-12'); D.processar(y, '2027-01-12'); a.equal(D.juntar(s, x, y).compras.length, 2);
  },
  'plano: fecha ou nao fecha'() {
    const i = (nome, tipo, valor, fora) => ({ id: nome, nome, tipo, valor, fora }), p = { id: 'p', nome: 'Ferias', itens: [i('ferias', 'entra', 100000), i('luz', 'divida', 30000), i('cartao', 'divida', 40000), i('tenis', 'quero', 20000), i('fone', 'quero', 5000)] };
    let r = D.contaPlano(p); a.deepEqual([r.entra, r.dividas, r.quero, r.sobra], [100000, 70000, 25000, 5000]);
    p.itens.push(i('jogo', 'quero', 10000)); r = D.contaPlano(p); a.deepEqual([r.sobra, r.cortar.map(x => x.nome)], [-5000, ['fone']]);
    p.itens.find(x => x.nome === 'tenis').fora = true; a.equal(D.contaPlano(p).sobra, 15000);
    p.itens[0].valor = 60000; r = D.contaPlano(p); a.deepEqual([r.cortar.map(x => x.nome), r.pagar.map(x => x.nome)], [['jogo', 'fone'], ['luz']]);
    a(D.valido({ ...D.novo(), planos: [p] }));
  },
  'ferias e salario menor'() {
    let f = D.ferias(81050, 30, '2027-02-01', true); a.deepEqual([f.normal, f.base, f.terco, f.liquido, f.cai], [70108, 81050, 27017, 99962, '2027-01-30']);
    a.deepEqual(f.meses.map(m => [m.mes, m.paga, m.fora]), [['2027-02', '2027-03', 28], ['2027-03', '2027-04', 2]]); a.equal(f.meses[0].valor, 0);
    f = D.ferias(81050, 15, '2027-01-11', true); a.equal(f.liquido, 49981); a.equal(f.meses.length, 1); a(Math.abs(f.meses[0].valor - 35054) <= 1); a(Math.abs(f.extra - 14927) <= 2);
    const s = base('2027-01-06', { salario: 70108, salarioMes: { '2027-02': 35054 } }); D.processar(s, '2027-03-06'); a.deepEqual(s.tx.map(t => t.valor), [70108, 35054, 70108]);
  },
  'guardar todo mes na meta'() {
    const s = base('2027-01-05', { metas: [{ id: 'r', nome: 'Reserva', alvo: 0 }], fixos: [fixo({ id: 'g', nome: 'Guardar', valor: 2000, dia: 6, cat: 'meta', meta: 'r', desde: '2027-01-01' })] });
    a.equal(D.resumo(s, '2027-01-05').pendente, 2000); D.processar(s, '2027-02-07'); a.equal(D.guardado(s, s.metas[0]), 4000); a.equal(D.resumo(s, '2027-02-07').saiu, 0); a(D.valido(s));
  },
  'copias invalidas'() {
    a(D.valido({ ...D.novo(), v: 1 })); a(!D.valido({ ...D.novo(), dia: 5.5 })); a(!D.valido({ ...D.novo(), autos: null }));
    a(!D.valido({ ...D.novo(), tx: [{ id: '"><img>', tipo: 'gasto', valor: 1, data: '2026-01-01', cat: 'x' }] }));
    const s = base('2026-12-10', { ultimoCiclo: '1990-01' }); a(s.tx.length <= 61);
    a.deepEqual(D.atualizar({ v: 1, autos: { 'x:2026-12-10': 1 } }).autos, { 'x:2026-12': 1 });
  },
};
let ruim = 0;
for (const [n, f] of Object.entries(T)) try { f(); console.log('ok   ', n); } catch (e) { ruim++; console.log('FALHA', n, '\n     ', e.message.split('\n').slice(0, 12).join('\n      ')); }
process.exit(ruim ? 1 : 0);
