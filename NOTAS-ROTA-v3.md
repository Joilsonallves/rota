# ROTA v3 — notas
- Visual compacto (tokens --r/--gap/--pad/--bh/--nav), cabeçalho de 5 ícones em 1 linha, atalhos em grade, "Para hoje" compacto, nav de 57px com ícones e `main` com folga para a nav + safe area.
- Formulários viram painel inferior no celular.
- 👁 oculta/mostra valores (salvo no aparelho).
- Tutorial de 13 passos (Avançar/Voltar/Pular/Concluir); ❓ no topo e "Rever tutorial" em Ajustes. Abre sozinho após o onboarding.
- Restaurar backup pede confirmação.
- PWA: manifest com ícones any + maskable, sw.js v3 (casco do app em cache, nunca dados do Supabase, limpa caches antigos), `_headers` para o Netlify (sw/index sem cache).
- Nenhuma regra financeira, tabela ou SQL foi alterada.

## Dados do produto a partir de um link (novo)
- Metas > Nova meta: cole o link (https) e toque em "Buscar dados do link" para preencher nome, valor, descrição e foto. Só preenche campos vazios; você confere e salva.
- Roda numa Netlify Function (`netlify/functions/produto.js`): só para usuário logado (token do Supabase), só https público (bloqueia IPs internos/localhost), lê JSON-LD/OpenGraph, devolve a foto reduzida. Nenhum dado financeiro passa por ela.
- Para a função funcionar, o site precisa ser publicado no Netlify a partir do repositório do GitHub (ou pelo Netlify CLI). Arrastar só o zip de arquivos pode não publicar funções.
- Alguns sites (inclusive o Mercado Livre) podem bloquear leitura automática; nesse caso o app avisa e o cadastro manual segue normal.

## API oficial do Mercado Livre (opcional)
Defina no Netlify (Site configuration > Environment variables) `ML_APP_ID` e `ML_SECRET` e republique. Sem elas a busca continua funcionando só por leitura da página. As chaves nunca vão para o código nem para o GitHub.
