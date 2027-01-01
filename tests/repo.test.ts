import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, expect, it } from "vitest";
import { db, type Query } from "@/lib/db";
import * as repo from "@/lib/repo";
import { FOODS } from "@/lib/seed";
import type { Profile } from "@/lib/types";

// Usa o Postgres local embutido, ou TEST_DATABASE_URL (banco vazio, com a migração aplicada).
let q: Query;
let p: Profile;
const D = "2026-03-10";

beforeAll(async () => {
  delete process.env.DATABASE_URL;
  if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  else process.env.LOCAL_DB_DIR = path.join(mkdtempSync(path.join(tmpdir(), "contador-")), "pg");
  q = await db();
  const input = { name: "Teste", sex: "m" as const, birth_date: "1990-06-15", height_cm: 175, goal_kcal: 1800, goal_protein: 150, goal_carbs: 170, goal_fat: 50, goal_water_ml: 3000 };
  p = await repo.saveProfile(q, input);
}, 30_000);

it("cria perfil com alimentos e refeições padrão, e depois só atualiza", async () => {
  expect(p).toMatchObject({ birth_date: "1990-06-15", goal_kcal: 1800 });
  const { id, ...rest } = p;
  const again = await repo.saveProfile(q, { ...rest, goal_kcal: 1900 });
  expect(again).toMatchObject({ id, goal_kcal: 1900 });
  expect(await repo.listFoods(q)).toHaveLength(FOODS.length);
  const t = await repo.listTemplates(q, id);
  expect(t.map((x) => x.slot)).toEqual(["cafe", "almoco", "tarde", "jantar"]);
  expect(t[0].items[0]).toEqual({ food_id: "cafe-preto", amount: 200 });
});
it("grava lote, lê na ordem e desfaz", async () => {
  const batch = await repo.addEntries(q, p.id, [
    { kind: "peso", day: D, data: { kg: 80.5 } }, { kind: "agua", day: D, data: { ml: 500, mode: "soma" } }, { kind: "sono", day: D, data: { hours: 7.5 } },
  ], "fala com 'aspas' e acentuação");
  const day = await repo.getDay(q, p, D, D);
  expect(day.entries.map((e) => e.kind)).toEqual(["peso", "agua", "sono"]);
  expect(day.summary).toMatchObject({ weightKg: 80.5, weightIsToday: true, waterMl: 500, sleepHours: 7.5 });
  await repo.deleteBatch(q, p.id, batch);
  expect((await repo.getDay(q, p, D, D)).entries).toEqual([]);
});
it("peso: último até o dia, ou o primeiro que houver", async () => {
  await repo.addEntries(q, p.id, [{ kind: "peso", day: "2026-03-05", data: { kg: 82 } }, { kind: "peso", day: "2026-03-12", data: { kg: 80 } }], null);
  await repo.addEntries(q, p.id, [{ kind: "peso", day: "2026-03-12", data: { kg: 79 } }], null);
  expect((await repo.weightOn(q, p.id, D))?.kg).toBe(82);
  expect((await repo.weightOn(q, p.id, "2026-03-20"))?.kg).toBe(79);
  expect((await repo.weightOn(q, p.id, "2026-01-01"))?.kg).toBe(82);
});
it("lote inválido não grava nada", async () => {
  await expect(repo.addEntries(q, p.id, [{ kind: "sono", day: D, data: { hours: 7 } }, { kind: "x" as "sono", day: D, data: { hours: 7 } }], null)).rejects.toThrow();
  expect((await repo.getDay(q, p, D, D)).entries).toEqual([]);
});
it("medidas do corpo: média da janela e último valor de cada uma", async () => {
  const m = (day: string, measure: "gordura" | "visceral", value: number) => ({ kind: "gordura" as const, day, data: { measure, value } });
  await repo.addEntries(q, p.id, [m("2026-05-01", "visceral", 11), m("2026-05-20", "gordura", 24), m("2026-05-20", "visceral", 9), { kind: "peso", day: "2026-05-20", data: { kg: 80 } }, m("2026-05-25", "visceral", 8)], null);
  const { body } = await repo.getDay(q, p, "2026-05-21", "2026-05-25");
  expect(body).toMatchObject({ weight: { value: 80, days: 1 }, fat: { value: 24 }, leanKg: 60.8, latest: { visceral: { value: 9, day: "2026-05-20" } } });
});

it("calorias por dia do mês, sem vazar para os meses vizinhos", async () => {
  const meal = (day: string, kcal: number) => ({ kind: "refeicao" as const, day, data: { slot: "cafe" as const, items: [{ food_id: null, name: "x", amount: 1, unit: "un" as const, kcal, protein: 0, carbs: 0, fat: 0, estimated: true }] } });
  await repo.addEntries(q, p.id, [meal("2026-07-31", 9), meal("2026-08-01", 100.4), meal("2026-08-01", 200), meal("2026-08-31", 50), meal("2026-09-01", 9), { kind: "agua", day: "2026-08-02", data: { ml: 200, mode: "soma" } }], null);
  expect(await repo.monthKcal(q, p.id, "2026-08")).toEqual([{ day: "2026-08-01", kcal: 300 }, { day: "2026-08-31", kcal: 50 }]);
});
