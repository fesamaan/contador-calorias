-- Tudo deste app fica no esquema "calorias", separado dos outros apps do mesmo projeto.
-- Pode rodar de novo sem perder dados.
create schema if not exists calorias;

-- Usuário de banco só deste app. Ele não tem acesso aos outros esquemas.
do $$
begin
  if not exists (select from pg_roles where rolname = 'calorias_app') then
    create role calorias_app nologin;
  end if;
end $$;
alter role calorias_app set search_path = calorias;

create table if not exists calorias.profiles (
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
create table if not exists calorias.foods (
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

create table if not exists calorias.meal_templates (
  profile_id uuid not null references calorias.profiles (id) on delete cascade,
  slot text not null check (slot in ('cafe', 'almoco', 'tarde', 'jantar')),
  items jsonb not null,
  options jsonb not null default '[]',
  primary key (profile_id, slot)
);

-- Tudo que é registrado no dia é uma linha aqui. Desfazer é apagar o lote.
create table if not exists calorias.entries (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  profile_id uuid not null references calorias.profiles (id) on delete cascade,
  batch_id uuid not null,
  day date not null,
  kind text not null check (kind in ('refeicao', 'agua', 'treino', 'peso', 'gordura', 'sono')),
  data jsonb not null,
  raw_text text,
  created_at timestamptz not null default now()
);
create index if not exists entries_profile_day on calorias.entries (profile_id, day);
create index if not exists entries_batch on calorias.entries (batch_id);

-- Só o usuário do app entra. A API pública do Supabase não recebe permissão nenhuma.
grant usage on schema calorias to calorias_app;
grant select, insert, update, delete on all tables in schema calorias to calorias_app;
do $$
declare t text;
begin
  foreach t in array array['profiles', 'foods', 'meal_templates', 'entries'] loop
    execute format('alter table calorias.%I enable row level security', t);
    execute format('drop policy if exists app on calorias.%I', t);
    execute format('create policy app on calorias.%I to calorias_app using (true) with check (true)', t);
  end loop;
end $$;
