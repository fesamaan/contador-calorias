import { z } from "zod";
import { HttpError, Items, SlotSchema, Uuid, withProfile } from "@/lib/http";
import { resolveItems } from "@/lib/items";
import { deleteEntry, getEntry, listFoods, updateEntry } from "@/lib/repo";

type Ctx = { params: Promise<{ id: string }> };
const Body = z.object({ slot: SlotSchema, items: Items });

export const PUT = (req: Request, { params }: Ctx) => withProfile(async (q, p) => {
  const id = Uuid.parse((await params).id);
  const body = Body.parse(await req.json());
  const entry = await getEntry(q, p.id, id);
  if (entry?.kind !== "refeicao") throw new HttpError(404, "Refeição não encontrada.");
  await updateEntry(q, p.id, id, { slot: body.slot, items: resolveItems(body.items, await listFoods(q)) });
});

export const DELETE = (_: Request, { params }: Ctx) => withProfile(async (q, p) => {
  await deleteEntry(q, p.id, Uuid.parse((await params).id));
});
