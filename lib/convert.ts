import { itemFromFood, workoutKcal } from "./calc";
import { addDays } from "./dates";
import type { Interpretation } from "./interpret";
import { BODY, type BodyMeasure, type Food, type MealItem, type NewEntry } from "./types";

const MEASURES: Record<string, BodyMeasure> = {
  gordura_pct: "gordura", musculo_esqueletico_pct: "musculo", gordura_visceral: "visceral", cintura_cm: "cintura",
};
const within = (n: number, min: number, max: number) => Number.isFinite(n) && n >= min && n <= max;

/** Confere o que a IA devolveu e calcula os macros pelo catálogo. O que for implausível fica de fora e é avisado. */
export function toEntries(r: Interpretation, foods: Food[], today: string, weightKg: number | null) {
  const byId = new Map(foods.map((f) => [f.id, f]));
  const entries: NewEntry[] = [];
  const skipped: string[] = [];
  const dayOf = (offset: number) => (Number.isInteger(offset) && within(offset, -30, 0) ? addDays(today, offset) : null);

  for (const m of r.measures) {
    const day = dayOf(m.day_offset);
    const body = MEASURES[m.kind];
    const [label, min, max] = body ? [BODY[body].label.toLowerCase(), BODY[body].min, BODY[body].max] : m.kind === "peso_kg" ? ["peso", 30, 300] : ["sono", 0, 24];
    if (!day || !within(m.value, min, max)) { skipped.push(`${label} ${m.value}`); continue; }
    if (m.kind === "peso_kg") {
      entries.push({ kind: "peso", day, data: { kg: m.value } });
      if (day === today) weightKg = m.value;
    } else if (body) entries.push({ kind: "gordura", day, data: { measure: body, value: m.value } });
    else entries.push({ kind: "sono", day, data: { hours: m.value } });
  }

  for (const w of r.water) {
    const day = dayOf(w.day_offset);
    if (!day || !within(w.ml, 1, 10_000)) { skipped.push(`água ${w.ml} ml`); continue; }
    entries.push({ kind: "agua", day, data: { ml: w.ml, mode: w.mode } });
  }

  for (const meal of r.meals) {
    const day = dayOf(meal.day_offset);
    const items: MealItem[] = [];
    for (const i of meal.items) {
      const food = i.food_id ? byId.get(i.food_id) : undefined;
      const ok = day && within(i.amount, 0.1, 5000);
      if (ok && food && food.unit === i.unit) items.push(itemFromFood(food, i.amount));
      else if (ok && i.estimate && within(i.estimate.kcal, 0, 5000) &&
        [i.estimate.protein, i.estimate.carbs, i.estimate.fat].every((n) => within(n, 0, 1000))) {
        items.push({ food_id: null, name: i.name, amount: i.amount, unit: i.unit, estimated: true, ...i.estimate });
      } else skipped.push(i.name);
    }
    if (day && items.length) entries.push({ kind: "refeicao", day, data: { slot: meal.slot, items } });
  }

  for (const t of r.workouts) {
    const day = dayOf(t.day_offset);
    const minutes = t.minutes != null && within(t.minutes, 1, 600) ? t.minutes : null;
    const told = t.kcal != null && within(t.kcal, 1, 5000) ? Math.round(t.kcal) : null;
    if (!day) { skipped.push(t.label); continue; }
    const estimated = told == null && minutes != null && weightKg != null ? workoutKcal(t.activity, t.intensity, minutes, weightKg) : null;
    entries.push({
      kind: "treino", day,
      data: {
        activity: t.activity, label: t.label, intensity: t.intensity, minutes, kcal: told ?? estimated,
        kcal_source: told != null ? "informado" : estimated != null ? "estimado" : null, exercises: t.exercises,
      },
    });
  }
  return { entries, skipped };
}
