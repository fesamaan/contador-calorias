import type { Query } from "./db";
import { bodyTrend, summarize } from "./calc";
import { addDays } from "./dates";
import { FOODS, TEMPLATES } from "./seed";
import type { BodyMeasure, DayState, Entry, Food, NewEntry, Profile, Template } from "./types";

// JSON entra sempre como texto e é convertido no banco, para os dois drivers agirem igual.
const PROFILE_COLS = `id, name, sex, birth_date::text as birth_date, height_cm,
  goal_kcal, goal_protein, goal_carbs, goal_fat, goal_water_ml`;
const ENTRY_COLS = "id, batch_id, day::text as day, kind, data";

/** Hoje há um perfil só. O segundo perfil entra aqui, sem mudar o resto. */
export async function getProfile(q: Query): Promise<Profile | null> {
  return (await q<Profile>(`select ${PROFILE_COLS} from profiles order by created_at limit 1`))[0] ?? null;
}

export async function saveProfile(q: Query, p: Omit<Profile, "id">): Promise<Profile> {
  const values = [p.name, p.sex, p.birth_date, p.height_cm, p.goal_kcal, p.goal_protein, p.goal_carbs, p.goal_fat, p.goal_water_ml];
  const current = await getProfile(q);
  if (current) {
    return (await q<Profile>(
      `update profiles set name=$1, sex=$2, birth_date=$3::text::date, height_cm=$4, goal_kcal=$5, goal_protein=$6,
       goal_carbs=$7, goal_fat=$8, goal_water_ml=$9 where id=$10::text::uuid returning ${PROFILE_COLS}`, [...values, current.id]))[0];
  }
  await q(
    `insert into foods (id, name, unit, base, kcal, protein, carbs, fat, approx, source)
     select id, name, unit, base, kcal, protein, carbs, fat, approx, source
     from jsonb_populate_recordset(null::foods, $1::text::jsonb) on conflict (id) do nothing`, [JSON.stringify(FOODS)]);
  // Perfil e refeições padrão nascem juntos, em um comando só.
  return (await q<Profile>(
    `with p as (
       insert into profiles (name, sex, birth_date, height_cm, goal_kcal, goal_protein, goal_carbs, goal_fat, goal_water_ml)
       values ($1, $2, $3::text::date, $4, $5, $6, $7, $8, $9) returning *
     ), t as (
       insert into meal_templates (profile_id, slot, items, options)
       select p.id, x.slot, x.items, x.options from p, jsonb_populate_recordset(null::meal_templates, $10::text::jsonb) x
     )
     select ${PROFILE_COLS} from p`, [...values, JSON.stringify(TEMPLATES)]))[0];
}

export const listFoods = (q: Query) =>
  q<Food>("select id, name, unit, base, kcal, protein, carbs, fat, approx, source from foods order by name");

export async function saveFood(q: Query, food: Food): Promise<void> {
  await q(
    `insert into foods (id, name, unit, base, kcal, protein, carbs, fat, approx, source)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     on conflict (id) do update set name=excluded.name, unit=excluded.unit, base=excluded.base, kcal=excluded.kcal,
       protein=excluded.protein, carbs=excluded.carbs, fat=excluded.fat, approx=excluded.approx, source=excluded.source`,
    [food.id, food.name, food.unit, food.base, food.kcal, food.protein, food.carbs, food.fat, food.approx, food.source]);
}

export const listTemplates = (q: Query, profileId: string) =>
  q<Template>(
    `select slot, items, options from meal_templates where profile_id=$1::text::uuid
     order by array_position(array['cafe','almoco','tarde','jantar'], slot)`, [profileId]);

export async function saveTemplateItems(q: Query, profileId: string, slot: string, items: Template["items"]) {
  await q("update meal_templates set items=$3::text::jsonb where profile_id=$1::text::uuid and slot=$2", [profileId, slot, JSON.stringify(items)]);
}

/** Grava tudo de uma vez: ou entra o lote inteiro, ou nada. */
export async function addEntries(q: Query, profileId: string, entries: NewEntry[], rawText: string | null): Promise<string> {
  const batch = crypto.randomUUID();
  await q(
    `insert into entries (profile_id, batch_id, day, kind, data, raw_text)
     select $1::text::uuid, $2::text::uuid, (x->>'day')::date, x->>'kind', x->'data', $4::text
     from jsonb_array_elements($3::text::jsonb) with ordinality as t(x, n) order by n`,
    [profileId, batch, JSON.stringify(entries), rawText]);
  return batch;
}

export async function getEntry(q: Query, profileId: string, id: string): Promise<Entry | null> {
  return (await q<Entry>(`select ${ENTRY_COLS} from entries where profile_id=$1::text::uuid and id=$2::text::uuid`, [profileId, id]))[0] ?? null;
}
export async function updateEntry(q: Query, profileId: string, id: string, data: unknown) {
  await q("update entries set data=$3::text::jsonb where profile_id=$1::text::uuid and id=$2::text::uuid", [profileId, id, JSON.stringify(data)]);
}
export async function deleteEntry(q: Query, profileId: string, id: string) {
  await q("delete from entries where profile_id=$1::text::uuid and id=$2::text::uuid", [profileId, id]);
}
export async function deleteBatch(q: Query, profileId: string, batch: string) {
  await q("delete from entries where profile_id=$1::text::uuid and batch_id=$2::text::uuid", [profileId, batch]);
}

/** Último peso até o dia; antes do primeiro registro, usa o primeiro que existir. */
export async function weightOn(q: Query, profileId: string, day: string): Promise<{ kg: number; day: string } | null> {
  const [row] = await q<{ kg: number; day: string }>(
    `select (data->>'kg')::double precision as kg, day::text as day from entries
     where profile_id=$1::text::uuid and kind='peso'
     order by (day <= $2::text::date) desc, abs(day - $2::text::date), seq desc limit 1`, [profileId, day]);
  return row ?? null;
}

export async function getDay(q: Query, profile: Profile, day: string, today: string): Promise<DayState> {
  const [foods, templates, entries, weight, recent, latest] = await Promise.all([
    listFoods(q), listTemplates(q, profile.id),
    q<Entry>(`select ${ENTRY_COLS} from entries where profile_id=$1::text::uuid and day=$2::text::date order by seq`, [profile.id, day]),
    weightOn(q, profile.id, day),
    q<Entry>(
      `select ${ENTRY_COLS} from entries where profile_id=$1::text::uuid and kind in ('peso', 'gordura')
       and day between $2::text::date and $3::text::date order by seq`, [profile.id, addDays(day, -13), day]),
    q<{ measure: BodyMeasure; value: number; day: string }>(
      `select distinct on (data->>'measure') data->>'measure' as measure, (data->>'value')::double precision as value, day::text as day
       from entries where profile_id=$1::text::uuid and kind='gordura' and day <= $2::text::date
       order by data->>'measure', entries.day desc, seq desc`, [profile.id, day]),
  ]);
  return {
    today, day, profile, foods, templates, entries, summary: summarize(profile, day, entries, weight),
    body: bodyTrend(day, recent, Object.fromEntries(latest.map((m) => [m.measure, { value: m.value, day: m.day }]))),
  };
}

/** Calorias de cada dia do mês ("2026-03") que tem alguma refeição. */
export const monthKcal = (q: Query, profileId: string, month: string) =>
  q<{ day: string; kcal: number }>(
    `select day::text as day, round(sum((i->>'kcal')::double precision))::int as kcal
     from entries, jsonb_array_elements(data->'items') i
     where profile_id=$1::text::uuid and kind='refeicao'
       and day >= $2::text::date and day < $2::text::date + interval '1 month'
     group by entries.day order by entries.day`, [profileId, `${month}-01`]);
