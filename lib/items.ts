import type { z } from "zod";
import { itemFromFood } from "./calc";
import { HttpError, type Items } from "./http";
import type { Food, MealItem } from "./types";

export function resolveItems(items: z.infer<typeof Items>, foods: Food[]): MealItem[] {
  return items.map((i) => {
    if (i.food_id === null) return { ...i, estimated: true };
    const food = foods.find((f) => f.id === i.food_id);
    if (!food) throw new HttpError(400, "Alimento não encontrado.");
    return itemFromFood(food, i.amount);
  });
}
