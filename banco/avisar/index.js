// Funcao "avisar". Quem chama: o app (com o login da pessoa) ou o relogio do banco (com o segredo do cofre).
import { enviar, gerarChaves } from './push.js';
const URL_ = Deno.env.get('SUPABASE_URL'), CHAVE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), SITE = 'https://brunoeler.github.io';
const cors = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'apikey,authorization,content-type,prefer', 'Access-Control-Allow-Methods': 'POST' };
const diz = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
async function bd(cam, method = 'GET', body, prefer = 'return=representation') {
  const r = await fetch(`${URL_}/rest/v1/${cam}`, { method, headers: { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, 'Content-Type': 'application/json', Prefer: prefer }, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error(`banco ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}
async function chaves() {
  const le = async () => (await bd('cofre?nome=eq.vapid&select=valor'))[0];
  let c = await le();
  if (!c) { await bd('cofre', 'POST', { nome: 'vapid', valor: JSON.stringify(await gerarChaves()) }, 'resolution=ignore-duplicates,return=representation'); c = await le(); }
  return JSON.parse(c.valor);
}
async function mandar(user, aviso, k) {
  const aps = await bd(`aparelhos?user_id=eq.${user}&select=id,endpoint,p256dh,auth`), res = [];
  for (const a of aps) {
    let r; try { r = await enviar(a, JSON.stringify(aviso), k, SITE + '/Capi/'); } catch (e) { r = { status: 0, motivo: String(e).slice(0, 200) }; }
    if (r.status === 404 || r.status === 410) await bd(`aparelhos?id=eq.${a.id}`, 'DELETE');
    if (r.motivo) console.error('push', r.status, r.motivo);
    res.push(r.status);
  }
  return res;
}
const igual = (a, b) => { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

Deno.serve(async q => {
  if (q.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (q.method !== 'POST') return diz({ erro: 'metodo' }, 405);
  try {
    const { acao } = await q.json().catch(() => ({}));
    if (acao === 'rodar') {
      const [s] = await bd('cofre?nome=eq.relogio&select=valor');
      if (!igual(q.headers.get('x-relogio'), s?.valor)) return diz({ erro: 'acesso' }, 401);
      const agora = new Date(), velho = new Date(agora - 12 * 36e5).toISOString();
      // Marca antes de enviar: se duas rodadas baterem, ninguem recebe em dobro.
      const l = await bd(`avisos?enviado=is.null&quando=lte.${agora.toISOString()}`, 'PATCH', { enviado: agora.toISOString() }), k = l.length && await chaves();
      let ok = 0;
      for (const a of l.filter(x => new Date(x.quando).toISOString() > velho)) {
        const r = await mandar(a.user_id, { titulo: a.titulo, corpo: a.corpo, chave: a.chave }, k);
        if (r.some(x => x >= 200 && x < 300)) ok++;
        else if (r.some(x => x === 0 || x === 429 || x >= 500)) await bd(`avisos?user_id=eq.${a.user_id}&chave=eq.${encodeURIComponent(a.chave)}`, 'PATCH', { enviado: null });
      }
      return diz({ vencidos: l.length, enviados: ok });
    }
    const u = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: CHAVE, Authorization: q.headers.get('authorization') || '' } }), eu = u.ok && await u.json();
    if (!eu?.id) return diz({ erro: 'acesso' }, 401);
    const k = await chaves();
    if (acao === 'chave') return diz({ publica: k.publica });
    if (acao === 'teste') return diz({ aparelhos: await mandar(eu.id, { titulo: 'Capi', corpo: 'Os avisos estão funcionando.', chave: 'teste' }, k) });
    return diz({ erro: 'acao' }, 400);
  } catch (e) { console.error(e); return diz({ erro: 'interno' }, 500); }
});
