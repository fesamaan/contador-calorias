import { FoodInput, HttpError, withProfile } from "@/lib/http";
import { listFoods, saveFood } from "@/lib/repo";

const slug = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "alimento";

export const PUT = (req: Request) => withProfile(async (q) => {
  const input = FoodInput.parse(await req.json());
  const foods = await listFoods(q);
  let id = input.id;
  if (id) {
    const old = foods.find((f) => f.id === id);
    if (!old) throw new HttpError(404, "Alimento não encontrado.");
    // Trocar a unidade mudaria o sentido das quantidades já usadas nas refeições.
    if (old.unit !== input.unit) throw new HttpError(400, "A unidade não pode mudar. Crie outro alimento.");
  } else {
    id = slug(input.name);
    while (foods.some((f) => f.id === id)) id = `${slug(input.name)}-${crypto.randomUUID().slice(0, 4)}`;
  }
  await saveFood(q, { ...input, id, approx: false, source: "Informado por você" });
  return { id };
});
