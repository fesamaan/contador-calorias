import { z } from "zod";
import { toEntries } from "@/lib/convert";
import { clock, today } from "@/lib/dates";
import { HttpError, withProfile } from "@/lib/http";
import { interpret, InterpretError } from "@/lib/interpret";
import { addEntries, listFoods, listTemplates, weightOn } from "@/lib/repo";

export const maxDuration = 60;

const Body = z.object({
  text: z.string().trim().min(1).max(2000),
  pending: z.object({ text: z.string().max(6000), question: z.string().max(1000) }).nullable(),
});

export const POST = (req: Request) => withProfile(async (q, p) => {
  const { text, pending } = Body.parse(await req.json());
  if (!process.env.ANTHROPIC_API_KEY) throw new HttpError(503, "A voz precisa da chave da API do Claude (ANTHROPIC_API_KEY).");
  const day = today();
  const [foods, templates, weight] = await Promise.all([listFoods(q), listTemplates(q, p.id), weightOn(q, p.id, day)]);
  try {
    const result = await interpret({ text, pending, foods, templates, clock: clock() });
    const { entries, skipped } = toEntries(result, foods, day, weight?.kg ?? null);
    const batch = entries.length ? await addEntries(q, p.id, entries, text) : null;
    return { batch, entries, skipped, question: result.question };
  } catch (e) {
    if (e instanceof InterpretError) throw new HttpError(502, e.message);
    throw e;
  }
});
