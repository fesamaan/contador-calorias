import { addDays } from "./dates";
import type { Average, BodyTrend, DaySummary, Entry, Food, Intensity, ItemRef, Macros, MealItem, MealOption, Profile } from "./types";

const round1 = (n: number) => Math.round(n * 10) / 10;
export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

export function sumMacros(list: Macros[]): Macros {
  const t = list.reduce<Macros>((a, b) => ({
    kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat,
  }), ZERO);
  return { kcal: Math.round(t.kcal), protein: round1(t.protein), carbs: round1(t.carbs), fat: round1(t.fat) };
}

export function itemFromFood(food: Food, amount: number): MealItem {
  const k = amount / food.base;
  return {
    food_id: food.id, name: food.name, amount, unit: food.unit, estimated: false,
    kcal: round1(food.kcal * k), protein: round1(food.protein * k), carbs: round1(food.carbs * k), fat: round1(food.fat * k),
  };
}

/** Muda a quantidade de um item mantendo a proporção dos macros. */
export function scaleItem(item: MealItem, amount: number): MealItem {
  const k = amount / item.amount;
  return { ...item, amount, kcal: round1(item.kcal * k), protein: round1(item.protein * k), carbs: round1(item.carbs * k), fat: round1(item.fat * k) };
}

export function applyOptions(items: ItemRef[], options: MealOption[]): ItemRef[] {
  let out = items.map((i) => ({ ...i }));
  for (const o of options) {
    out = out.filter((i) => !o.remove.includes(i.food_id));
    for (const a of o.add) {
      const same = out.find((i) => i.food_id === a.food_id);
      if (same) same.amount += a.amount; else out.push({ ...a });
    }
  }
  return out;
}

export function ageOn(birth: string, day: string): number {
  const [by, bm, bd] = birth.split("-").map(Number);
  const [y, m, d] = day.split("-").map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/** Taxa basal por Mifflin-St Jeor. */
export function bmr(p: Pick<Profile, "sex" | "birth_date" | "height_cm">, kg: number, day: string): number {
  return Math.round(10 * kg + 6.25 * p.height_cm - 5 * ageOn(p.birth_date, day) + (p.sex === "m" ? 5 : -161));
}

/** Rotina sem treino. O treino entra à parte, para não contar duas vezes. */
export const REST_FACTOR = 1.2;

export const GOAL_PER_KG = { protein: 1.6, carbs: 1.8, fat: 0.5, water_ml: 35 };
export function suggestGoals(kg: number) {
  const protein = Math.round((kg * GOAL_PER_KG.protein) / 5) * 5;
  const carbs = Math.round((kg * GOAL_PER_KG.carbs) / 5) * 5;
  const fat = Math.round((kg * GOAL_PER_KG.fat) / 5) * 5;
  return {
    goal_protein: protein, goal_carbs: carbs, goal_fat: fat,
    goal_kcal: protein * 4 + carbs * 4 + fat * 9,
    goal_water_ml: Math.round((kg * GOAL_PER_KG.water_ml) / 250) * 250,
  };
}

/** METs aproximados por intensidade (leve, moderada, intensa). */
export const ACTIVITIES: Record<string, { label: string; met: [number, number, number] }> = {
  musculacao: { label: "Musculação", met: [3.5, 5, 6] },
  caminhada: { label: "Caminhada", met: [3, 3.8, 5] },
  corrida: { label: "Corrida", met: [7, 9, 11] },
  bicicleta: { label: "Bicicleta", met: [4, 6.8, 8.8] },
  eliptico: { label: "Elíptico", met: [4, 5, 7] },
  escada: { label: "Escada", met: [6, 9, 10] },
  remo: { label: "Remo", met: [4, 7, 8.5] },
  natacao: { label: "Natação", met: [5, 6, 9] },
  hiit: { label: "HIIT / funcional", met: [5, 7, 8.5] },
  futebol: { label: "Futebol", met: [6, 7, 9] },
  outro: { label: "Outro exercício", met: [3, 5, 7] },
};

/** Gasto além do que a rotina sem treino já conta naquele período. */
export function workoutKcal(activity: string, intensity: Intensity, minutes: number, kg: number): number {
  const met = (ACTIVITIES[activity] ?? ACTIVITIES.outro).met[{ leve: 0, moderada: 1, intensa: 2 }[intensity]];
  return Math.round((met - REST_FACTOR) * kg * (minutes / 60));
}

export function summarize(
  profile: Profile, day: string, entries: Entry[], lastWeight: { kg: number; day: string } | null,
): DaySummary {
  const s: DaySummary = {
    eaten: ZERO, waterMl: 0, sleepHours: null, weightKg: lastWeight?.kg ?? null, weightIsToday: lastWeight?.day === day,
    bodyFatPct: null, workoutKcal: 0, workoutMissingKcal: false, bmr: null, restBurn: null, deficit: null,
  };
  const eaten: Macros[] = [];
  for (const e of entries) {
    if (e.kind === "refeicao") eaten.push(...e.data.items);
    else if (e.kind === "agua") s.waterMl = e.data.mode === "total" ? e.data.ml : s.waterMl + e.data.ml;
    else if (e.kind === "sono") s.sleepHours = e.data.hours;
    else if (e.kind === "gordura") { if (e.data.measure === "gordura") s.bodyFatPct = e.data.value; }
    else if (e.kind === "treino") {
      if (e.data.kcal == null) s.workoutMissingKcal = true; else s.workoutKcal += e.data.kcal;
    }
  }
  s.eaten = sumMacros(eaten);
  if (s.weightKg != null) {
    s.bmr = bmr(profile, s.weightKg, day);
    s.restBurn = Math.round(s.bmr * REST_FACTOR);
    s.deficit = s.restBurn + s.workoutKcal - s.eaten.kcal;
  }
  return s;
}

const MIN_DAYS = 3;

/** Média dos 7 dias até "day", usando a última medição de cada dia. A variação exige 3 medições em cada semana. */
export function average7(points: { day: string; value: number }[], day: string): Average | null {
  const byDay = new Map(points.map((p) => [p.day, p.value]));
  const week = (end: string) => Array.from({ length: 7 }, (_, i) => byDay.get(addDays(end, -i))).filter((v) => v !== undefined);
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const now = week(day), before = week(addDays(day, -7));
  if (!now.length) return null;
  return {
    value: round1(mean(now)), days: now.length,
    change: now.length >= MIN_DAYS && before.length >= MIN_DAYS ? round1(mean(now) - mean(before)) : null,
  };
}

/** "recent" traz peso e gordura dos últimos 14 dias, em ordem de registro. */
export function bodyTrend(day: string, recent: Entry[], latest: BodyTrend["latest"]): BodyTrend {
  const weight = average7(recent.flatMap((e) => (e.kind === "peso" ? [{ day: e.day, value: e.data.kg }] : [])), day);
  const fat = average7(recent.flatMap((e) => (e.kind === "gordura" && e.data.measure === "gordura" ? [{ day: e.day, value: e.data.value }] : [])), day);
  const fatKg = weight && fat ? round1((weight.value * fat.value) / 100) : null;
  return { weight, fat, fatKg, leanKg: weight && fatKg != null ? round1(weight.value - fatKg) : null, latest };
}

export type MealEntry = Extract<Entry, { kind: "refeicao" }>;
const SLOTS = ["cafe", "almoco", "tarde", "jantar", "extra"] as const;

/** Tudo que entrou em cada refeição. "records" diz em quantos registros da mesma refeição o alimento aparece. */
export function groupMeals(entries: Entry[]) {
  const key = (i: MealItem) => i.food_id ?? i.name.trim().toLowerCase();
  return SLOTS.map((slot) => {
    const meals = entries.filter((e): e is MealEntry => e.kind === "refeicao" && e.data.slot === slot);
    const items = meals.flatMap((entry) => entry.data.items.map((item) => ({
      entry, item, records: meals.filter((m) => m.data.items.some((x) => key(x) === key(item))).length,
    })));
    return { slot, items, total: sumMacros(items.map((x) => x.item)) };
  }).filter((g) => g.slot !== "extra" || g.items.length);
}

/**
 * Meta de calorias do dia: vale de 80% a 105% da meta. Abaixo disso, o mais provável é faltar registro.
 * O dia de hoje ainda está aberto e fica sem resultado, assim como dia sem refeição.
 */
export function goalResult(day: string, today: string, kcal: number | undefined, goal: number): "ok" | "acima" | "abaixo" | null {
  if (day >= today || kcal == null) return null;
  return kcal > goal * 1.05 ? "acima" : kcal < goal * 0.8 ? "abaixo" : "ok";
}

/** Dias do mês em semanas de domingo a sábado; null completa o começo. */
export function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split("-").map(Number);
  const blanks = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [...Array<null>(blanks).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
}
