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
- **Acesso:** uma senha única (`APP_PASSWORD`). O banco só é acessado pelo servidor, e o RLS sem políticas fecha a API pública do Supabase.

## Publicar

1. Aplicar `supabase/migrations/` no projeto do Supabase.
2. Na Vercel, definir `APP_PASSWORD`, `DATABASE_URL` (Transaction pooler) e `ANTHROPIC_API_KEY`.

## Testes

```bash
npm test
```

Com `TEST_DATABASE_URL`, os testes de banco rodam em um Postgres externo vazio, já com a migração aplicada.

## Fonte dos dados

TACO — Tabela Brasileira de Composição de Alimentos, 4ª ed. NEPA/UNICAMP, 2011. Itens marcados "conferir rótulo" são estimativas.
