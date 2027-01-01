import "server-only";
import { NextResponse } from "next/server";
import { ZodError, z } from "zod";
import { type Query, db } from "./db";
import { getProfile } from "./repo";
import { BODY, type Profile } from "./types";

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function handle(fn: () => Promise<unknown>): Promise<Response> {
  try {
    return NextResponse.json((await fn()) ?? { ok: true });
  } catch (e) {
    if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
    if (e instanceof ZodError || e instanceof SyntaxError) return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
    console.error(e);
    return NextResponse.json({ error: "Algo deu errado no servidor." }, { status: 500 });
  }
}

export async function withProfile(fn: (q: Query, p: Profile) => Promise<unknown>): Promise<Response> {
  return handle(async () => {
    const q = await db();
    const p = await getProfile(q);
    if (!p) throw new HttpError(409, "Perfil ainda não criado.");
    return fn(q, p);
  });
}

const num = (min: number, max: number) => z.number().min(min).max(max);
export const Day = z.iso.date();
export const Uuid = z.uuid();
export const ItemRefs = z.array(z.object({ food_id: z.string(), amount: num(0.1, 5000) })).min(1).max(40);

export const Items = z.array(z.union([
  z.object({ food_id: z.string(), amount: num(0.1, 5000) }),
  z.object({
    food_id: z.null(), name: z.string().min(1).max(120), amount: num(0.1, 5000), unit: z.enum(["g", "ml", "un"]),
    kcal: num(0, 10_000), protein: num(0, 2000), carbs: num(0, 2000), fat: num(0, 2000),
  }),
])).min(1).max(40);

export const SlotSchema = z.enum(["cafe", "almoco", "tarde", "jantar", "extra"]);

export const ProfileInput = z.object({
  name: z.string().trim().min(1).max(60), sex: z.enum(["m", "f"]), birth_date: Day, height_cm: num(100, 250),
  goal_kcal: num(500, 10_000), goal_protein: num(1, 1000), goal_carbs: num(1, 1500), goal_fat: num(1, 500), goal_water_ml: num(250, 15_000),
});

export const FoodInput = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,80}$/).nullable(), name: z.string().trim().min(1).max(120), unit: z.enum(["g", "ml", "un"]),
  base: num(0.1, 1000), kcal: num(0, 5000), protein: num(0, 1000), carbs: num(0, 1000), fat: num(0, 1000),
});

const body = (k: keyof typeof BODY) => num(BODY[k].min, BODY[k].max).nullable();

export const ManualEntry = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("refeicao"), day: Day, slot: SlotSchema, items: Items }),
  z.object({ kind: z.literal("agua"), day: Day, ml: num(1, 10_000) }),
  z.object({ kind: z.literal("sono"), day: Day, hours: num(0, 24) }),
  z.object({ kind: z.literal("peso"), day: Day, kg: num(30, 300).nullable(),
    body: z.object({ gordura: body("gordura"), musculo: body("musculo"), visceral: body("visceral"), cintura: body("cintura") }) }),
  z.object({
    kind: z.literal("treino"), day: Day, activity: z.string(), intensity: z.enum(["leve", "moderada", "intensa"]),
    minutes: num(1, 600), kcal: num(1, 5000).nullable(),
  }),
]);
