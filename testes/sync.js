// Dois aparelhos contra um Supabase de mentira.
const { chromium } = require('playwright'), a = require('assert'), http = require('http'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), TIPO = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', woff2: 'font/woff2' };
let agenda = null, ap = [], linha = null, tok = 0, validos = new Set(), senha = 'segredo123';
const banco = http.createServer((q, s) => {
  let c = ''; q.on('data', d => c += d).on('end', () => {
    const r = (n, o) => { s.writeHead(n, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }); s.end(JSON.stringify(o)); };
    if (q.method === 'OPTIONS') return r(200, {});
    const u = new URL(q.url, 'http://x'), b = c ? JSON.parse(c) : {}, t = (q.headers.authorization || '').slice(7);
    if (u.pathname === '/auth/v1/token') { if (u.searchParams.get('grant_type') === 'password' ? b.password !== senha : !validos.has(b.refresh_token)) return r(400, { error_code: 'invalid_credentials' }); const k = 't' + ++tok; validos.add(k); validos.add('r' + k); return r(200, { access_token: k, refresh_token: 'r' + k, expires_in: 3600, user: { id: 'u1', email: 'eu@x.com' } }); }
    if (u.pathname === '/auth/v1/user') { senha = b.password; return r(200, {}); }
    if (u.pathname.startsWith('/auth')) return r(200, {});
    if (!validos.has(t)) return r(401, {});
    if (u.pathname === '/functions/v1/avisar') return r(200, b.acao === 'chave' ? { publica: 'BAAA' } : { aparelhos: ap.map(() => 201) });
    if (u.pathname === '/rest/v1/aparelhos') { if (q.method === 'DELETE') { ap = []; return r(200, []); } ap = [b]; return r(201, ap); }
    if (u.pathname.endsWith('/guardar_avisos')) { agenda = b.lista; return r(200, agenda.length); }
    if (q.method === 'GET') return r(200, linha ? [linha] : []);
    if (q.method === 'POST') { if (linha) return r(409, {}); linha = b; return r(201, [linha]); }
    if (u.searchParams.get('rev') !== 'eq.' + linha.rev) return r(200, []); linha = { ...linha, ...b }; r(200, [linha]);
  });
});
(async () => {
  await new Promise(r => banco.listen(0, r)); const BU = 'http://localhost:' + banco.address().port;
  const srv = http.createServer((q, s) => { let p = q.url.split(/[?#]/)[0]; if (p === '/') p = '/index.html'; if (p === '/config.js') { s.writeHead(200, { 'Content-Type': 'text/javascript' }); return s.end(`const CAPI_BANCO={url:'${BU}',chave:'publica'}`); } fs.readFile(path.join(R, p), (e, d) => { if (p === '/index.html') d = String(d).replace('https://mzfsgrjesaitkmigkwqs.supabase.co', BU); s.writeHead(e ? 404 : 200, { 'Content-Type': TIPO[p.split('.').pop()] || 'text/plain' }); s.end(d); }); });
  await new Promise(r => srv.listen(0, r)); const U = `http://localhost:${srv.address().port}/`, b = await chromium.launch();
  const abre = async (s, u = U) => { const c = await b.newContext({ viewport: { width: 393, height: 780 }, serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => { console.log('ERRO', e.message); process.exitCode = 1; }); if (s) await p.addInitScript(x => { if (!localStorage['capi:v2'] && !localStorage.foi) { localStorage['capi:v2'] = x; localStorage.foi = 1; } }, JSON.stringify(s)); await p.goto(u); await p.waitForTimeout(1100); return p; };
  const est = p => p.evaluate(() => JSON.parse(localStorage['capi:v2'] || 'null')), junta = p => p.evaluate(() => capiSync.sincronizar());
  const entra = async (p, sn) => { await p.fill('#y-email', 'eu@x.com'); await p.fill('#y-senha', sn); await p.click('dialog form button:not([data-s])'); };
  const gasto = async (p, v) => { await p.click('[data-aba=inicio]'); await p.click('.atalhos .forte'); for (const k of v) await p.click(`.teclas [data-k="${k}"]`); await p.click('#l-ok'); await p.waitForTimeout(400); };
  const hj = new Date(), s0 = { v: 2, nome: 'Bruno', salario: 70100, dia: 1, sobra: true, tx: [], fixos: [] };
  const A = await abre(s0); await A.click('[data-aba=conta]'); await A.click('[data-a=sync]'); await entra(A, 'errada'); await A.waitForSelector('text=não conferem'); await entra(A, 'segredo123'); await A.waitForSelector('text=Conta conectada'); a.equal(JSON.parse(linha.dados).nome, 'Bruno');
  const B = await abre(null); await B.click('text=Já tenho conta'); await entra(B, 'segredo123'); await B.waitForSelector('#saldo'); a.equal((await est(B)).nome, 'Bruno');
  await B.waitForTimeout(500); await gasto(A, '10'); await A.waitForTimeout(1600); await junta(B); a.equal((await est(B)).tx.filter(t => t.valor === 1000).length, 1);
  // os dois mexem sem internet e depois se juntam
  await A.context().setOffline(true); await B.context().setOffline(true); await gasto(A, '20'); await gasto(B, '30'); await A.waitForTimeout(1500);
  await A.context().setOffline(false); await junta(A); await B.context().setOffline(false); await junta(B); await junta(A); const [x, y] = [await est(A), await est(B)], v = s => s.tx.map(t => t.valor).sort((m, n) => m - n); a.deepEqual(v(x), v(y)); a.deepEqual(v(x), [1000, 2000, 3000, 70100]);
  // avisos: ativar, agenda que acompanha as contas, teste e desligar
  await A.evaluate(() => { let i = null; const pm = { getSubscription: async () => i, subscribe: async () => i = { endpoint: 'https://web.push.apple.com/x', toJSON: () => ({ endpoint: 'https://web.push.apple.com/x', keys: { p256dh: 'p', auth: 'a' } }), unsubscribe: async () => { i = null; } } }; Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { ready: Promise.resolve({ pushManager: pm }) } }); window.PushManager ??= class {}; let pr = 'default'; window.Notification = class { static get permission() { return pr; } static async requestPermission() { return pr = 'granted'; } }; });
  await A.click('[data-aba=conta]'); await A.click('[data-a=avisos]'); await A.click('text=Ativar avisos'); await A.waitForSelector('text=Enviar um teste'); a.equal(ap.length, 1); a(agenda.some(x => /Salário/.test(x.titulo))); a(agenda.every(x => new Date(x.quando) > new Date()));
  await A.click('text=Enviar um teste'); await A.waitForSelector('text=Enviado, chega'); await A.click('#v-diario'); await A.click('dialog form button:text-is("Salvar")'); await A.waitForSelector('text=Avisos salvos'); await A.waitForTimeout(1800); a(agenda.some(x => /Gastou algo/.test(x.titulo)));
  await A.click('[data-a=avisos]'); await A.waitForTimeout(300); if (process.argv[2]) await A.screenshot({ path: process.argv[2] }); await A.click('text=Desligar avisos'); await A.waitForSelector('text=Avisos desligados'); a.equal(ap.length, 0);
  // sessao vencida renova; revogada pede para entrar e nao perde nada
  await A.evaluate(() => { const s = JSON.parse(localStorage['capi:sessao']); s.ate = 0; localStorage['capi:sessao'] = JSON.stringify(s); }); await A.reload(); await A.waitForTimeout(1600); a(await A.evaluate(() => JSON.parse(localStorage['capi:sessao']).ate > Date.now()));
  validos.clear(); await A.evaluate(() => { const s = JSON.parse(localStorage['capi:sessao']); s.ate = 0; localStorage['capi:sessao'] = JSON.stringify(s); }); await A.reload(); await A.waitForSelector('text=Sua sessão acabou'); a.deepEqual(v(await est(A)), v(x));
  // aparelho com dados proprios escolhe
  const C = await abre({ ...s0, nome: 'Outro' }); await C.click('[data-aba=conta]'); await C.click('[data-a=sync]'); await entra(C, 'segredo123'); await C.waitForSelector('text=Quais dados usar?'); await C.click('text=Usar os da conta'); await C.waitForSelector('text=Conta conectada'); a.equal((await est(C)).nome, 'Bruno');
  const E = await abre(s0, U + '#access_token=zz&type=recovery'); await E.fill('#y-senha', 'novasenha1'); await E.click('text=Salvar senha'); await E.waitForSelector('text=Senha trocada'); a.equal(senha, 'novasenha1'); a.equal(new URL(E.url()).hash, '');
  console.log('ok    login, dois aparelhos, sem internet, sessao vencida, escolha e senha nova'); await b.close(); srv.close(); banco.close(); process.exit();
})().catch(e => { console.log('FALHA', e.stack.slice(0, 900)); process.exit(1); });
