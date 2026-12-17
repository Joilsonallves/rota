# ROTA v3 — notas
- Visual compacto (tokens --r/--gap/--pad/--bh/--nav), cabeçalho de 5 ícones em 1 linha, atalhos em grade, "Para hoje" compacto, nav de 57px com ícones e `main` com folga para a nav + safe area.
- Formulários viram painel inferior no celular.
- 👁 oculta/mostra valores (salvo no aparelho).
- Tutorial de 13 passos (Avançar/Voltar/Pular/Concluir); ❓ no topo e "Rever tutorial" em Ajustes. Abre sozinho após o onboarding.
- Restaurar backup pede confirmação.
- PWA: manifest com ícones any + maskable, sw.js v3 (casco do app em cache, nunca dados do Supabase, limpa caches antigos), `_headers` para o Netlify (sw/index sem cache).
- Nenhuma regra financeira, tabela ou SQL foi alterada.
