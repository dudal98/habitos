# Hábitos

**Abrir o app: https://dudal98.github.io/habitos/**

Rastreador de hábitos, tarefas e diário para celular e PC, inspirado no HelloHabit. Site estático, sem etapa de build.

- Rodar: `npm start` e abrir http://localhost:5173
- Testar: `npm test`

Login e banco de dados no Supabase. Para preparar o banco, rode `supabase/schema.sql` no SQL Editor do projeto. A chave em `js/config.js` é pública: quem protege os dados são o login e as regras por usuário (RLS). Cada aparelho mantém uma cópia local para funcionar sem internet.
