import { describe, expect, it } from "vitest";
import { ageOn, applyOptions, average7, bodyTrend, goalResult, groupMeals, monthGrid, bmr, itemFromFood, scaleItem, suggestGoals, summarize, sumMacros, workoutKcal } from "@/lib/calc";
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

describe("média de 7 dias", () => {
  const on = (d: number, value: number) => ({ day: `2026-03-${String(d).padStart(2, "0")}`, value });
  it("usa a última medição do dia e ignora dias sem medição e fora da janela", () => {
    expect(average7([on(3, 200), on(4, 82), on(10, 90), on(10, 80)], "2026-03-10")).toEqual({ value: 81, days: 2, change: null });
  });
  it("compara com a semana anterior só com 3 medições em cada", () => {
    const now = [on(8, 80), on(9, 81), on(10, 79)];
    expect(average7([...now, on(1, 82), on(2, 81)], "2026-03-10")?.change).toBeNull();
    expect(average7([...now, on(1, 82), on(2, 81), on(3, 80)], "2026-03-10")?.change).toBe(-1);
    expect(average7([], "2026-03-10")).toBeNull();
  });
  it("separa massa gorda e massa magra", () => {
    const e = [entry({ kind: "peso", data: { kg: 80 } }), entry({ kind: "gordura", data: { measure: "gordura", value: 25 } }), entry({ kind: "gordura", data: { measure: "visceral", value: 9 } })];
    expect(bodyTrend("2026-03-10", e, {})).toMatchObject({ fatKg: 20, leanKg: 60, fat: { value: 25 } });
  });
});

describe("refeições do dia", () => {
  const egg = FOODS.find((f) => f.id === "ovo-mexido")!, coffee = FOODS.find((f) => f.id === "cafe-preto")!;
  const meal = (slot: "cafe" | "jantar" | "extra", ...items: ReturnType<typeof itemFromFood>[]) => entry({ kind: "refeicao", data: { slot, items } });
  it("agrupa por refeição e marca só o que se repete em registros da mesma refeição", () => {
    const g = groupMeals([meal("cafe", itemFromFood(egg, 2), itemFromFood(coffee, 200)), meal("cafe", itemFromFood(egg, 1)), meal("jantar", itemFromFood(egg, 1))]);
    expect(g.map((x) => x.slot)).toEqual(["cafe", "almoco", "tarde", "jantar"]);
    expect(g[0].items.map((x) => x.records)).toEqual([2, 1, 2]);
    expect(g[0].total.kcal).toBe(sumMacros([itemFromFood(egg, 3), itemFromFood(coffee, 200)]).kcal);
    expect(g[3].items[0].records).toBe(1);
  });
  it("mostra Extra só quando há algo", () => expect(groupMeals([meal("extra", itemFromFood(egg, 1))])).toHaveLength(5));
});

describe("calendário", () => {
  const r = (kcal: number | undefined, day = "2026-03-09") => goalResult(day, "2026-03-10", kcal, 1000);
  it("verde de 80% a 105% da meta; hoje e dia vazio ficam sem cor", () => {
    expect([799, 800, 1050, 1051].map((k) => r(k))).toEqual(["abaixo", "ok", "ok", "acima"]);
    expect([r(undefined), r(1000, "2026-03-10"), r(1000, "2026-03-11")]).toEqual([null, null, null]);
  });
  it("monta o mês começando no domingo", () => {
    const g = monthGrid("2028-02"); // 1º de fevereiro de 2028 é terça
    expect(g.slice(0, 3)).toEqual([null, null, "2028-02-01"]);
    expect(g.at(-1)).toBe("2028-02-29");
  });
});
