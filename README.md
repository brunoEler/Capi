# Capi

App de finanças que funciona como site instalável (PWA). Sem servidor e sem etapa de build: são só arquivos.

- `index.html`, `app.css`, `app.js`: telas
- `dados.js`: regras do dinheiro (salário, contas fixas, saldo, ciclo do mês)
- `capi.js`: a mascote e as expressões dela
- `sw.js`: faz abrir sem internet. **Mudou algum arquivo? Suba o número em `VERSAO`**, senão o celular continua com a versão antiga.

Precisa ser servido por HTTPS (GitHub Pages, Netlify, Cloudflare Pages). Os lançamentos ficam só no aparelho de quem usa.

Ícones: Lucide (ISC). Fonte: Instrument Sans (OFL).
