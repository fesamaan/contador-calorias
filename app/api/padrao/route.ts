import { z } from "zod";
import { HttpError, ItemRefs, withProfile } from "@/lib/http";
import { listFoods, saveTemplateItems } from "@/lib/repo";

const Body = z.object({ slot: z.enum(["cafe", "almoco", "tarde", "jantar"]), items: ItemRefs });

export const PUT = (req: Request) => withProfile(async (q, p) => {
  const { slot, items } = Body.parse(await req.json());
  const ids = new Set((await listFoods(q)).map((f) => f.id));
  if (items.some((i) => !ids.has(i.food_id))) throw new HttpError(400, "Alimento não encontrado.");
  await saveTemplateItems(q, p.id, slot, items);
});
