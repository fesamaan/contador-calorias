import { z } from "zod";
import { today } from "@/lib/dates";
import { db } from "@/lib/db";
import { handle, ProfileInput } from "@/lib/http";
import { addEntries, saveProfile } from "@/lib/repo";
import type { NewEntry } from "@/lib/types";

const Body = ProfileInput.extend({ weight_kg: z.number().min(30).max(300).nullable(), body_fat_pct: z.number().min(3).max(70).nullable() });

export const PUT = (req: Request) => handle(async () => {
  const { weight_kg, body_fat_pct, ...profile } = Body.parse(await req.json());
  const q = await db();
  const saved = await saveProfile(q, profile);
  const day = today();
  const entries: NewEntry[] = [];
  if (weight_kg != null) entries.push({ kind: "peso", day, data: { kg: weight_kg } });
  if (body_fat_pct != null) entries.push({ kind: "gordura", day, data: { measure: "gordura", value: body_fat_pct } });
  if (entries.length) await addEntries(q, saved.id, entries, null);
});
