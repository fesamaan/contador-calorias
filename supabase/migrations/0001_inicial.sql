create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sex text not null check (sex in ('m', 'f')),
  birth_date date not null,
  height_cm double precision not null,
  goal_kcal double precision not null,
  goal_protein double precision not null,
  goal_carbs double precision not null,
  goal_fat double precision not null,
  goal_water_ml double precision not null,
  created_at timestamptz not null default now()
);

-- Macros referentes a "base" unidades (100 g, 100 ml ou 1 unidade).
create table if not exists foods (
  id text primary key,
  name text not null,
  unit text not null check (unit in ('g', 'ml', 'un')),
  base double precision not null check (base > 0),
  kcal double precision not null,
  protein double precision not null,
  carbs double precision not null,
  fat double precision not null,
  approx boolean not null default false,
  source text not null default ''
);

create table if not exists meal_templates (
  profile_id uuid not null references profiles (id) on delete cascade,
  slot text not null check (slot in ('cafe', 'almoco', 'tarde', 'jantar')),
  items jsonb not null,
  options jsonb not null default '[]',
  primary key (profile_id, slot)
);

-- Tudo que é registrado no dia é uma linha aqui. Desfazer é apagar o lote.
create table if not exists entries (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  profile_id uuid not null references profiles (id) on delete cascade,
  batch_id uuid not null,
  day date not null,
  kind text not null check (kind in ('refeicao', 'agua', 'treino', 'peso', 'gordura', 'sono')),
  data jsonb not null,
  raw_text text,
  created_at timestamptz not null default now()
);
create index if not exists entries_profile_day on entries (profile_id, day);
create index if not exists entries_batch on entries (batch_id);

-- O app acessa o banco só pelo servidor. RLS sem políticas fecha a API pública do Supabase.
alter table profiles enable row level security;
alter table foods enable row level security;
alter table meal_templates enable row level security;
alter table entries enable row level security;
