# Contador de calorias

App web pessoal, instalável no Android, para registrar refeições, água, treino, peso, gordura corporal e sono com um toque ou por voz.

## Rodar

```bash
npm install
```

```bash
npm run dev
```

Sem `DATABASE_URL`, o desenvolvimento usa um Postgres embutido em `.data/`. A voz precisa de `ANTHROPIC_API_KEY`. Veja `.env.example`.

## Como funciona

- **Voz:** o Chrome transcreve, a API do Claude separa os registros (`lib/interpret.ts`) e o app confere limites e calcula os macros pelo catálogo (`lib/convert.ts`). A IA só estima macros de alimentos fora do catálogo.
- **Registros:** tudo fica em `entries`, em lotes. Desfazer apaga o lote.
- **Déficit:** basal (Mifflin-St Jeor) × 1,2 + treino − ingerido. O treino estimado desconta o que o fator 1,2 já conta.
- **Acesso:** uma senha única (`APP_PASSWORD`). Depois de 5 erros do mesmo IP, o login bloqueia por 10 minutos (contagem na memória do servidor). A API também aceita `Authorization: Bearer <APP_PASSWORD>`, com o mesmo limite. O banco só é acessado pelo servidor, com um usuário restrito ao esquema `calorias`.

## Publicar

O banco é um projeto Supabase compartilhado com outros apps. Este usa só o esquema `calorias` e o usuário `calorias_app`, que não acessa os demais. Não é preciso expor o esquema na Data API.

1. No SQL Editor do Supabase, rodar os arquivos de `supabase/migrations/` e depois `supabase/senha.sql`, que gera e mostra a senha do usuário.
2. Na Vercel, definir `APP_PASSWORD`, `DATABASE_URL`, `DATABASE_PASSWORD` e `ANTHROPIC_API_KEY`.

## Testes

```bash
npm test
```

Com `TEST_DATABASE_URL`, os testes de banco rodam em um Postgres externo vazio, já com a migração aplicada.

## Fonte dos dados

TACO — Tabela Brasileira de Composição de Alimentos, 4ª ed. NEPA/UNICAMP, 2011. Itens marcados "conferir rótulo" são estimativas.
