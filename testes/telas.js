// Fluxo completo no navegador: NODE_PATH=$(npm root -g) node testes/telas.js [pasta para as imagens]
const { chromium, devices } = require('playwright'), a = require('assert'), http = require('http'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), O = process.argv[2], TIPO = { html: 'text/html', js: 'text/javascript', css: 'text/css', webmanifest: 'application/manifest+json', png: 'image/png', woff2: 'font/woff2' };
const srv = http.createServer((q, s) => { let p = decodeURI(q.url.split('?')[0]).replace(/^\/capi\//, '/'); if (p === '/') p = '/index.html'; if (p === '/config.js') { s.writeHead(200, { 'Content-Type': 'text/javascript' }); return s.end("const CAPI_BANCO={url:'',chave:''}"); } fs.readFile(path.join(R, p), (e, d) => { s.writeHead(e ? 404 : 200, { 'Content-Type': TIPO[p.split('.').pop()] || 'text/plain' }); s.end(d); }); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const U = `http://localhost:${srv.address().port}/capi/`, b = await chromium.launch(), er = [];
  const { defaultBrowserType, ...iph } = devices['iPhone 15'];
  const novo = async (dt, o = {}) => { const c = await b.newContext({ ...iph, deviceScaleFactor: O ? 2 : 1, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', viewport: { width: 393, height: 780 }, ...o }), p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => er.push(e.message)); p.on('console', m => m.type() === 'error' && er.push(m.text())); await p.clock.install({ time: new Date(dt) }); return p; };
  let n = 0; const foto = async (p, k, w = 500) => { await p.waitForTimeout(w); if (O) await p.screenshot({ path: `${O}/${String(++n).padStart(2, '0')}-${k}.png` }); };
  const T = async (p, t) => p.click(`${await p.evaluate(() => !!document.querySelector('dialog[open]:not(.fecha)')) ? 'dialog ' : ''}:is(button,a):visible:has-text("${t}")`), saldo = async p => { await p.waitForTimeout(1100); return (await p.textContent('#saldo')).replace(/\s/g, ''); };
  const estado = p => p.evaluate(() => JSON.parse(localStorage['capi:v2']));
  const digita = async (p, v) => { for (const k of v) await p.click(`.teclas [data-k="${k}"]`); };

  const jornada = async () => {
    const p = await novo('2026-12-28T15:00:00-03:00'); await p.goto(U); await foto(p, 'abertura', 420); await foto(p, 'inicio-bv', 1200);
    await T(p, 'Começar'); await p.fill('#b-nome', 'Bruno'); await T(p, 'Continuar');
    await p.locator('#b-sal').pressSequentially('701'); await T(p, 'Recebo mais'); await p.locator('.i-nome').fill('Pé-de-Meia'); await p.locator('.i-valor').pressSequentially('100'); await p.locator('.i-dia').selectOption('30'); await foto(p, 'salario');
    a.equal(await p.inputValue('#b-sal'), '701'); await T(p, 'Continuar'); await T(p, 'Internet'); await p.locator('.i-valor').pressSequentially('99,9'); await p.locator('.i-dia').selectOption('12'); await foto(p, 'contas');
    await p.reload(); await p.waitForTimeout(1200); a.equal(await p.inputValue('.i-valor'), '99,90'); await T(p, 'Continuar'); await foto(p, 'saldo-hoje'); await p.locator('#b-saldo').pressSequentially('450'); await T(p, 'Concluir');
    await foto(p, 'inicio', 1800); a.equal(await saldo(p), 'R$450,00'); a.match(await p.textContent('#baixo'), /Para receber.*Pé-de-Meia/s);
    await T(p, 'Recebi'); a.equal(await saldo(p), 'R$550,00'); a.equal(await p.locator('text=Para receber').count(), 0);
    await p.click('.atalhos .forte'); await digita(p, '45,9'); await T(p, 'Comida'); await p.fill('#l-desc', 'Pizza <b>'); await foto(p, 'folha'); await p.click('#l-ok'); a.equal(await saldo(p), 'R$504,10');
    await p.click('#aviso button'); a.equal(await saldo(p), 'R$550,00');
    await T(p, 'No cartão'); await p.fill('#c-nome', 'Roxo'); await p.locator('#c-lim').pressSequentially('1000'); await p.selectOption('#c-fecha', '3'); await p.selectOption('#c-vence', '10'); await foto(p, 'cartao-novo'); await T(p, 'Salvar');
    await p.waitForSelector('#l-vezes'); await digita(p, '300'); await p.selectOption('#l-vezes', '3'); await p.fill('#l-desc', 'Tênis'); await foto(p, 'compra'); a.match(await p.textContent('#l-quando'), /3x de R\$ 100,00.*10 jan/); await p.click('#l-ok'); await p.waitForTimeout(600); a.equal(await saldo(p), 'R$550,00');
    await p.click('[data-aba=planejar]'); await T(p, 'Definir um limite'); await p.locator('#o-valor').pressSequentially('200'); await p.selectOption('#o-cat', 'compras'); await T(p, 'Salvar'); await p.waitForTimeout(400);
    await T(p, 'Criar uma meta'); await p.fill('#m-nome', 'Celular novo'); await p.locator('#m-alvo').pressSequentially('1500'); await T(p, 'Salvar'); await p.waitForTimeout(400); await p.click('.plano:has-text("Celular")'); await T(p, 'Guardar'); await p.locator('#g-valor').pressSequentially('50'); await p.click('dialog form .grande'); await foto(p, 'planejar', 700);
    // plano: a conta fecha?
    await T(p, 'Montar um plano'); await T(p, 'Férias'); await T(p, 'Criar plano'); await p.waitForSelector('.placar'); await p.click('.rola .ficha:has-text("Fatura")'); await p.waitForTimeout(100);
    await p.click('[data-a=plano-item][data-t=entra]'); await p.fill('#q-nome', 'Férias'); await p.fill('#q-valor', '900'); await T(p, 'Adicionar');
    await p.click('[data-a=plano-item][data-t=divida]'); await p.fill('#q-nome', 'Loja'); await p.fill('#q-valor', '500'); await T(p, 'Salvar e adicionar outro'); await p.fill('#q-nome', 'Amigo'); await p.fill('#q-valor', '100'); await p.press('#q-valor', 'Enter');
    await p.waitForSelector('.placar'); a.match(await p.textContent('.placar'), /fecha, sobram.*200,00/s); await p.click('[data-a=plano-item][data-t=quero]'); await p.fill('#q-nome', 'Tênis'); await p.fill('#q-valor', '350'); await T(p, 'Adicionar'); a.match(await p.textContent('dialog'), /Não fecha, faltam.*150,00.*Se adiar Tênis, a conta fecha e sobram R\$ 200,00/s); await foto(p, 'plano');
    await p.click('.opcao:has-text("Tênis") [role=checkbox]'); a.match(await p.textContent('.fala'), /fica com R\$ 200,00/); await p.click('.opcao:has-text("Amigo") button:last-child'); await T(p, 'Já paguei'); a.equal((await estado(p)).tx.at(-1).valor, 10000); await p.evaluate(() => {}); await p.click('.fechar'); await p.waitForTimeout(400); await foto(p, 'planejar-plano'); await p.click('.plano:has-text("Férias")'); await T(p, 'Excluir plano'); await p.waitForTimeout(400);
    await p.evaluate(() => { const s = JSON.parse(localStorage['capi:v2']); s.tx = s.tx.filter(t => t.desc !== 'Amigo'); localStorage['capi:v2'] = JSON.stringify(s); }); await p.reload(); await p.waitForTimeout(1700); await p.click('[data-aba=planejar]');
    await T(p, 'Adicionar acontecimento'); await foto(p, 'acontecimento'); await T(p, 'Férias'); await p.locator('#e-valor').pressSequentially('900'); await p.fill('#e-data', '2027-01-20'); await foto(p, 'ferias'); await p.click('dialog form .grande'); await p.waitForTimeout(500);
    await p.click('.plano:has-text("Roxo")'); await foto(p, 'fatura'); await p.click('.fechar'); await p.waitForTimeout(400);
    await p.click('[data-aba=inicio]'); a.equal(await saldo(p), 'R$500,00'); await p.waitForTimeout(3500); await foto(p, 'inicio2');
    await p.click('.acoes [data-tipo=cartao]'); await digita(p, '118,4'); await p.fill('#l-desc', 'Claude'); await p.click('#l-iof'); await foto(p, 'iof'); await p.click('#l-ok'); await p.waitForTimeout(500); a.deepEqual((await estado(p)).compras.slice(-2).map(c => [c.desc, c.total]), [['IOF Claude', 414], ['Claude', 11840]]); a.match(await p.textContent('#aviso'), /4,14 de IOF/); await p.click('#aviso button'); a.equal((await estado(p)).compras.length, 1);
    // pinca nao da zoom; cartao e metas no inicio
    a.equal(await p.evaluate(() => { const e = new Event('gesturestart', { cancelable: true, bubbles: true }); document.dispatchEvent(e); return e.defaultPrevented; }), true); a.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.tela')).touchAction), 'pan-x pan-y');
    const ses = await p.context().newCDPSession(p); await ses.send('Input.synthesizePinchGesture', { x: 190, y: 400, scaleFactor: 2.5, gestureSourceType: 'touch' }); a.equal(await p.evaluate(() => visualViewport.scale), 1);
    await p.evaluate(() => scrollTo(0, 330)); await foto(p, 'cartao-inicio', 400); a.match(await p.textContent('#baixo'), /Roxo.*Fatura atual.*100,00.*Limite disponível.*700,00.*Guardado em metas.*50,00/s);
    await p.click('.plastico button'); await T(p, 'Pagar'); await T(p, 'Paguei uma parte'); await p.fill('#p-valor', '40'); await p.click('dialog form .grande'); await p.waitForTimeout(500); a.match(await p.textContent('#baixo'), /60,00.*Limite disponível.*740,00/s); await p.click('#aviso button'); a.equal(await saldo(p), 'R$500,00');
    // limite garantido e assinatura no cartao
    await p.evaluate(() => scrollTo(0, 300)); await p.click('.plastico button'); await T(p, 'Editar'); await p.fill('#c-lim', '284,63'); await p.click('#c-gar'); await foto(p, 'cartao-garantido'); await T(p, 'Salvar'); await p.waitForTimeout(500); a.match(await p.textContent('#baixo'), /Limite garantido.*Limite disponível−R\$ 15,37.*Guarde R\$ 15,37/s); await foto(p, 'garantido', 200);
    await p.click('.plastico button'); await foto(p, 'fatura-nova'); await T(p, 'Caixinha'); await foto(p, 'caixinha'); a.match(await p.textContent('dialog'), /Disponível agora.*0,00.*Preso no cartão.*284,63/s); await p.click('.fechar'); await p.waitForTimeout(400);
    await p.click('.acoes [data-a=mover]'); await p.fill('#g-valor', '20'); await p.click('dialog form .grande'); await p.waitForTimeout(500); a.match(await p.textContent('#baixo'), /Limite disponívelR\$ 4,63/); await p.click('#aviso button');
    await p.click('[data-a=fixos]'); await T(p, 'Nova conta fixa'); await p.fill('#f-nome', 'Claude'); await p.fill('#f-valor', '118,40'); await p.selectOption('#f-dia', '24'); await p.selectOption('#f-cartao', { index: 1 }); await foto(p, 'assinatura'); const s9 = await saldo(p); await T(p, 'Salvar'); await p.waitForTimeout(500); a.equal(await saldo(p), s9); a.equal((await estado(p)).compras.at(-1).total, 11840); await p.click('#aviso button');
    await p.evaluate(() => scrollTo(0, 0));
    // foto de perfil e a Capi se mexendo
    await p.click('[data-aba=conta]'); await p.setInputFiles('#arq-foto', path.join(R, 'icones/icone-512.png')); await p.waitForTimeout(700); a.match((await estado(p)).foto, /^data:image\/jpeg/); a((await estado(p)).foto.length < 40000); await foto(p, 'foto'); await p.click('[data-aba=inicio]'); a.match(await p.getAttribute('#inicial', 'style'), /data:image/);
    const vistos = new Set(); for (let i = 0; i < 26; i++) { vistos.add(await p.evaluate(() => { const r = document.querySelector('.flut .p-corpo').getBoundingClientRect(); return Math.round(r.x / 12) + ',' + Math.round(r.y / 6); })); await p.waitForTimeout(250); } a(vistos.size > 5, 'Capi parada'); await foto(p, 'capi-viva', 10);
    // virada do mes, historico e temas
    await p.clock.setSystemTime(new Date('2027-01-06T12:00:00-03:00')); await p.reload(); await p.waitForTimeout(1500); a.equal(await saldo(p), 'R$1.201,00'); await foto(p, 'janeiro'); a.match(await p.textContent('#baixo'), /Fatura Roxo/);
    await p.click('[data-a=aconteceu]'); await p.fill('#x-valor', '850'); await p.click('dialog form .grande'); await p.waitForTimeout(400); a.equal(await saldo(p), 'R$2.051,00'); await p.click('#aviso button'); a.equal(await saldo(p), 'R$1.201,00');
    await p.click('[data-a=pagar-fatura]'); a.equal(await saldo(p), 'R$1.101,00'); await p.click('[data-aba=historico]'); await foto(p, 'historico', 3600); await p.fill('#busca', 'tenis'); a.equal(await p.locator('#lista .linha').count(), 1); await p.click('[data-aba=conta]'); await foto(p, 'conta');
    await T(p, 'Aparência'); await T(p, 'Escuro'); await p.waitForTimeout(400); await p.click('[data-aba=inicio]'); await foto(p, 'escuro', 1500); await p.click('[data-aba=planejar]'); await foto(p, 'escuro2');
    for (const [w, h] of [[320, 568], [768, 900], [1280, 800]]) { await p.setViewportSize({ width: w, height: h }); for (const k of ['inicio', 'historico', 'planejar', 'conta']) { await p.click(`[data-aba=${k}]`, { force: true }); if (k === 'inicio' || w === 1280 && k === 'historico') await foto(p, `w${w}-${k}`, 1300); a(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `estouro ${w} ${k}`); } }
    await p.context().setOffline(true); await p.reload(); await p.waitForTimeout(1500); await p.click('[data-aba=inicio]'); a.equal(await saldo(p), 'R$1.101,00');
    // copia: baixa, apaga, traz de volta
    const s = await estado(p); await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.waitForTimeout(1200); await p.setInputFiles('#arquivo', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"v":2}') }); a.match(await p.textContent('#aviso'), /não é uma cópia/);
    await p.setInputFiles('#arquivo', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(s)) }); await p.click('dialog form .grande'); await p.waitForTimeout(600); a.equal(await saldo(p), 'R$1.101,00'); a.deepEqual(await estado(p), s);
  };
  const deslizes = async () => {
    const s0 = { v: 1, nome: 'Ana', salario: 300000, dia: 5, sobra: true, oculto: false, autos: {}, ultimoCiclo: '2026-12', criado: '2026-12-05', tx: [{ id: 's', tipo: 'ganho', valor: 300000, desc: 'Salário', cat: 'salario', data: '2026-12-05', base: true }], fixos: ['Aluguel', 'Internet'].map((n, i) => ({ id: 'f' + i, nome: n, valor: 10000 * (i + 1), dia: 20 + i, cat: 'casa', auto: false, desde: '2026-12-05' })) };
    const p = await novo('2027-01-04T23:50:00-03:00'); await p.goto(U); await p.evaluate(s => { localStorage['capi:v1'] = JSON.stringify(s); }, s0); await p.reload(); await p.waitForTimeout(1200); a.equal(await saldo(p), 'R$3.000,00');
    await p.locator('.pagar').first().dblclick(); await p.waitForTimeout(500); a.equal(await saldo(p), 'R$2.900,00');
    // desfazer so o lancamento, sem mexer no resto
    await p.click('.atalhos .forte'); await digita(p, '10'); await p.click('#l-ok'); await p.waitForTimeout(500); a.equal(await saldo(p), 'R$2.890,00'); await p.click('[data-a=olho]'); a.equal(await p.locator('#aviso button').count(), 0); await p.click('[data-a=olho]');
    // conta fixa com Enter duas vezes
    await p.click('[data-a=fixos]'); await T(p, 'Nova conta fixa'); await p.fill('#f-nome', 'Luz'); await p.locator('#f-valor').pressSequentially('120'); await p.press('#f-valor', 'Enter'); await p.press('#f-valor', 'Enter').catch(() => {}); await p.waitForTimeout(500); a.equal((await estado(p)).fixos.length, 3);
    const s1 = await saldo(p);
    // corrigir saldo: vazio nao vale, negativo vale
    await p.click('[data-aba=conta]'); await T(p, 'Corrigir saldo'); await p.fill('#a-valor', ''); await p.click('dialog form .grande'); a.match(await p.textContent('dialog .erro'), /Digite o saldo/); await p.locator('#a-valor').pressSequentially('200'); await p.click('#a-neg'); await p.click('dialog form .grande'); await p.waitForTimeout(500);
    await p.click('[data-aba=inicio]'); a.equal(await saldo(p), 'R$−200,00'); await foto(p, 'negativo', 900); await p.click('#aviso button'); a.equal(await saldo(p), s1);
    // duas abas
    const q = await p.context().newPage(); await q.goto(U); await q.waitForTimeout(1300); await p.click('.atalhos .forte'); await digita(p, '1'); await q.click('.atalhos .forte'); await digita(q, '2'); await q.click('#l-ok'); await q.waitForTimeout(400); await p.click('#l-ok'); await p.waitForTimeout(500); a.equal((await estado(p)).tx.filter(t => [100, 200].includes(t.valor)).length, 2); await q.close();
    // meia-noite com a folha do salario aberta: um salario so
    await p.click('[data-aba=conta]'); await p.click('[data-a=salario]'); await p.clock.setSystemTime(new Date('2027-01-05T00:05:00-03:00')); await p.fill('#s-valor', '3200'); await p.click('dialog form .grande'); await p.waitForTimeout(500); a.deepEqual((await estado(p)).tx.filter(t => t.base).map(t => t.valor), [300000, 320000]);
    // rascunho, valores escondidos e dado ilegivel
    await p.click('[data-aba=inicio]'); await p.click('.atalhos .forte'); await digita(p, '77'); await p.click('.fechar'); await p.waitForTimeout(500); a.match(await p.textContent('#aviso'), /não salvo/); await T(p, 'Continuar'); a.equal(await p.textContent('.visor'), 'R$ 77'); await p.click('.fechar'); await p.waitForTimeout(400);
    await p.click('[data-a=olho]'); await p.click('.atalhos .forte'); await digita(p, '33'); await p.click('#l-ok'); await p.waitForTimeout(500); a(!/33/.test(await p.textContent('#aviso'))); a(!/\d,\d\d/.test(await p.textContent('#app')));
    await p.evaluate(() => { localStorage['capi:v2'] = '{"v":2,"tx":5'; localStorage.removeItem('capi:v1'); }); await p.reload(); await p.waitForTimeout(1200); a.match(await p.textContent('#app'), /Não consegui ler/); a.equal(await p.evaluate(() => localStorage['capi:quebrado']), '{"v":2,"tx":5'); await foto(p, 'quebrado');
  };
  const muitos = async () => {
    const p = await novo('2026-12-28T12:00:00-03:00'), tx = Array.from({ length: 3000 }, (_, i) => ({ id: 't' + i, criado: i, tipo: 'gasto', valor: 100, cat: 'comida', desc: 'Item ' + i, data: `2026-12-${String(5 + i % 23).padStart(2, '0')}` }));
    await p.goto(U); await p.evaluate(s => { localStorage['capi:v2'] = JSON.stringify(s); }, { v: 2, salario: 0, dia: 5, fixos: [], tx, ultimoCiclo: '2026-12' }); await p.reload(); await p.waitForTimeout(1300);
    const ms = await p.evaluate(async () => { const t = performance.now(); document.querySelector('[data-aba=historico]').click(); document.body.offsetHeight; return performance.now() - t; }); console.log('historico com 3000 lancamentos:', Math.round(ms), 'ms'); a(ms < 400); a.equal(await p.locator('#lista .linha').count(), 8); a.equal(await p.textContent('.mais-l'), 'Mostrar mais (2992)'); a(!/\$\{/.test(await p.textContent('#app')));
  };
  const r = await Promise.allSettled([jornada(), deslizes(), muitos()]); r.forEach((x, i) => console.log(x.status === 'fulfilled' ? 'ok   ' : 'FALHA', ['jornada', 'deslizes', 'muitos'][i], x.reason ? String(x.reason.stack).slice(0, 900) : ''));
  console.log('erros no console:', er); await b.close(); srv.close(); process.exit(r.some(x => x.reason) || er.length ? 1 : 0);
})();
