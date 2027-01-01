import { ACTIVITIES, workoutKcal } from "@/lib/calc";
import { HttpError, ManualEntry, Uuid, withProfile } from "@/lib/http";
import { resolveItems } from "@/lib/items";
import { addEntries, deleteBatch, listFoods, weightOn } from "@/lib/repo";
import { BODY, type BodyMeasure, type NewEntry } from "@/lib/types";

export const POST = (req: Request) => withProfile(async (q, p) => {
  const b = ManualEntry.parse(await req.json());
  const day = b.day;
  const entries: NewEntry[] = [];
  if (b.kind === "refeicao") entries.push({ kind: b.kind, day, data: { slot: b.slot, items: resolveItems(b.items, await listFoods(q)) } });
  else if (b.kind === "agua") entries.push({ kind: b.kind, day, data: { ml: b.ml, mode: "soma" } });
  else if (b.kind === "sono") entries.push({ kind: b.kind, day, data: { hours: b.hours } });
  else if (b.kind === "peso") {
    if (b.kg != null) entries.push({ kind: b.kind, day, data: { kg: b.kg } });
    for (const measure of Object.keys(BODY) as BodyMeasure[]) {
      const value = b.body[measure];
      if (value != null) entries.push({ kind: "gordura", day, data: { measure, value } });
    }
    if (!entries.length) throw new HttpError(400, "Preencha ao menos uma medida.");
  } else {
    const activity = ACTIVITIES[b.activity];
    if (!activity) throw new HttpError(400, "Atividade inválida.");
    const weight = await weightOn(q, p.id, day);
    const kcal = b.kcal ?? (weight ? workoutKcal(b.activity, b.intensity, b.minutes, weight.kg) : null);
    entries.push({
      kind: b.kind, day,
      data: {
        activity: b.activity, label: activity.label, intensity: b.intensity, minutes: b.minutes, kcal,
        kcal_source: b.kcal != null ? "informado" : kcal != null ? "estimado" : null, exercises: [],
      },
    });
  }
  return { batch: await addEntries(q, p.id, entries, null) };
});

export const DELETE = (req: Request) => withProfile(async (q, p) => {
  await deleteBatch(q, p.id, Uuid.parse(new URL(req.url).searchParams.get("lote")));
});
