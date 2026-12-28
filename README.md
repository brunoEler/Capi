# Capi

App de finanças pessoais que funciona como site instalável (PWA). Só arquivos: sem servidor próprio e sem etapa de build.

| Arquivo | O que faz |
|---|---|
| `dados.js` | Regras do dinheiro: salário, contas, cartão, metas, junção entre aparelhos |
| `app.js`, `app.css` | Telas |
| `capi.js` | A capivara |
| `sync.js`, `config.js` | Login e sincronização com o Supabase (desligado enquanto `config.js` estiver vazio) |
| `banco/` | Tabelas, regras de acesso e a função que envia os avisos |
| `sw.js` | Faz abrir sem internet. **Mudou algum arquivo? Suba o número em `VERSAO`** |

## Testes
`node testes/regras.js` confere as contas. `node testes/telas.js` e `node testes/sync.js` usam o app num navegador (precisam do Playwright).

## Publicar
Settings > Pages > Deploy from a branch > `main` / root. O HTTPS já vem ligado.

## Instalar
- **iPhone:** abra no Safari, Compartilhar, Adicionar à Tela de Início.
- **Android:** abra no Chrome, menu, Instalar app.
- **Computador:** no Chrome ou Edge, ícone de instalar na barra de endereço.

Ícones: Lucide (ISC). Fonte: Instrument Sans (OFL).
