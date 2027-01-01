import { expect, it } from "vitest";
import { toEntries } from "@/lib/convert";
import type { Interpretation } from "@/lib/interpret";
import { FOODS } from "@/lib/seed";

const empty: Interpretation = { meals: [], water: [], measures: [], workouts: [], question: null };
const run = (r: Partial<Interpretation>, kg: number | null = 80) => toEntries({ ...empty, ...r }, FOODS, "2026-03-10", kg);

it("macros do catálogo são calculados pelo app, não pela IA", () => {
  const { entries } = run({ meals: [{ day_offset: -1, slot: "almoco", items: [{ food_id: "arroz", name: "arroz", amount: 200, unit: "g", estimate: { kcal: 9, protein: 9, carbs: 9, fat: 9 } }] }] });
  expect(entries).toMatchObject([{ kind: "refeicao", day: "2026-03-09", data: { items: [{ kcal: 256, estimated: false }] } }]);
});
it("item desconhecido sem estimativa, ou com a unidade errada, é avisado", () => {
  const { entries, skipped } = run({ meals: [{ day_offset: 0, slot: "extra", items: [
    { food_id: "nao-existe", name: "Mistério", amount: 1, unit: "un", estimate: null },
    { food_id: "arroz", name: "Arroz", amount: 2, unit: "un", estimate: null },
    { food_id: null, name: "Brigadeiro", amount: 1, unit: "un", estimate: { kcal: 90, protein: 1, carbs: 13, fat: 4 } },
  ] }] });
  expect(skipped).toEqual(["Mistério", "Arroz"]);
  expect(entries).toMatchObject([{ data: { items: [{ name: "Brigadeiro", estimated: true }] } }]);
});
it("medidas implausíveis ficam de fora", () => {
  const { entries, skipped } = run({ measures: [
    { day_offset: 0, kind: "peso_kg", value: 985 }, { day_offset: 0, kind: "gordura_pct", value: 25 }, { day_offset: 1, kind: "sono_horas", value: 8 },
    { day_offset: 0, kind: "gordura_visceral", value: 9 }, { day_offset: 0, kind: "musculo_esqueletico_pct", value: 69.1 },
  ] });
  expect(entries).toMatchObject([{ kind: "gordura", data: { measure: "gordura", value: 25 } }, { kind: "gordura", data: { measure: "visceral", value: 9 } }]);
  expect(skipped).toEqual(["peso 985", "sono 8", "músculo esquelético 69.1"]);
});
it("treino: caloria dita vale; senão estima com o peso dito na mesma frase", () => {
  const w = { day_offset: 0, activity: "caminhada", label: "Esteira", intensity: "moderada" as const, exercises: [] };
  const { entries } = run({
    measures: [{ day_offset: 0, kind: "peso_kg", value: 100 }],
    workouts: [{ ...w, minutes: 60, kcal: null }, { ...w, minutes: 60, kcal: 321 }, { ...w, minutes: null, kcal: null }],
  }, 50);
  expect(entries.slice(1).map((e) => e.kind === "treino" && [e.data.kcal, e.data.kcal_source])).toEqual([[260, "estimado"], [321, "informado"], [null, null]]);
});
