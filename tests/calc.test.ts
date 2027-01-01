import { describe, expect, it } from "vitest";
import { ageOn, applyOptions, bmr, itemFromFood, scaleItem, suggestGoals, summarize, sumMacros, workoutKcal } from "@/lib/calc";
import { addDays, today } from "@/lib/dates";
import { FOODS, TEMPLATES } from "@/lib/seed";
import type { Entry, Profile } from "@/lib/types";

const profile: Profile = {
  id: "p", name: "Teste", sex: "m", birth_date: "1990-06-15", height_cm: 175,
  goal_kcal: 1, goal_protein: 1, goal_carbs: 1, goal_fat: 1, goal_water_ml: 1,
};
const entry = (e: Pick<Entry, "kind" | "data">) => ({ id: "x", batch_id: "b", day: "2026-03-10", ...e }) as Entry;

describe("contas", () => {
  it("idade muda no aniversário", () => {
    expect(ageOn("1990-06-15", "2026-06-14")).toBe(35);
    expect(ageOn("1990-06-15", "2026-06-15")).toBe(36);
  });
  it("taxa basal por Mifflin-St Jeor", () => {
    expect(bmr(profile, 80, "2026-06-15")).toBe(1719); // 800 + 1093,75 - 180 + 5
    expect(bmr({ ...profile, sex: "f" }, 80, "2026-06-15")).toBe(1553);
  });
  it("calorias sugeridas fecham com os macros", () => {
    const g = suggestGoals(80);
    expect(g).toMatchObject({ goal_protein: 130, goal_carbs: 145, goal_fat: 40, goal_kcal: 1460 });
  });
  it("treino desconta o que a rotina já conta", () => {
    expect(workoutKcal("musculacao", "moderada", 60, 80)).toBe(304);
  });
  it("trocas removem e somam", () => {
    const items = [{ food_id: "a", amount: 1 }, { food_id: "b", amount: 2 }];
    expect(applyOptions(items, [{ label: "", remove: ["a"], add: [{ food_id: "b", amount: 1 }] }])).toEqual([{ food_id: "b", amount: 3 }]);
    expect(items).toEqual([{ food_id: "a", amount: 1 }, { food_id: "b", amount: 2 }]);
  });
  it("mudar a quantidade mantém a proporção", () => {
    const rice = itemFromFood(FOODS.find((f) => f.id === "arroz")!, 100);
    expect(scaleItem(rice, 150).kcal).toBe(192);
  });
  it("resumo do dia", () => {
    const s = summarize(profile, "2026-06-15", [
      entry({ kind: "agua", data: { ml: 500, mode: "soma" } }),
      entry({ kind: "agua", data: { ml: 2000, mode: "total" } }),
      entry({ kind: "agua", data: { ml: 250, mode: "soma" } }),
      entry({ kind: "sono", data: { hours: 6 } }), entry({ kind: "sono", data: { hours: 7.5 } }),
      entry({ kind: "refeicao", data: { slot: "almoco", items: [itemFromFood(FOODS.find((f) => f.id === "frango")!, 100)] } }),
      entry({ kind: "treino", data: { activity: "corrida", label: "Corrida", intensity: "leve", minutes: 30, kcal: 300, kcal_source: "informado", exercises: [] } }),
    ], { kg: 80, day: "2026-06-15" });
    expect(s).toMatchObject({ waterMl: 2250, sleepHours: 7.5, workoutKcal: 300, bmr: 1719, restBurn: 2063, deficit: 2063 + 300 - 159 });
  });
});

describe("cadastro inicial", () => {
  const ids = new Set(FOODS.map((f) => f.id));
  it("refeições só usam alimentos que existem", () => {
    for (const t of TEMPLATES) {
      for (const i of [...t.items, ...t.options.flatMap((o) => o.add)]) expect(ids).toContain(i.food_id);
      for (const r of t.options.flatMap((o) => o.remove)) expect(t.items.map((i) => i.food_id)).toContain(r);
    }
  });
  it("calorias batem com os macros, com folga para fibras", () => {
    for (const f of FOODS) expect(Math.abs(f.kcal - (f.protein * 4 + f.carbs * 4 + f.fat * 9)), f.name).toBeLessThan(Math.max(8, f.kcal * 0.12));
  });
  it("um dia típico", () => {
    const day = TEMPLATES.flatMap((t) => t.items.map((i) => itemFromFood(FOODS.find((f) => f.id === i.food_id)!, i.amount)));
    console.log("dia típico", sumMacros(day));
    expect(sumMacros(day).protein).toBeGreaterThan(130);
  });
});

it("o dia vira no fuso do Brasil", () => {
  expect(today(new Date("2026-03-02T02:30:00Z"))).toBe("2026-03-01");
  expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
});
