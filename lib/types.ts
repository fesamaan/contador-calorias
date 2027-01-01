export type Unit = "g" | "ml" | "un";
export type Slot = "cafe" | "almoco" | "tarde" | "jantar" | "extra";
export type Macros = { kcal: number; protein: number; carbs: number; fat: number };

export type Food = Macros & {
  id: string; name: string; unit: Unit; base: number; approx: boolean; source: string;
};
export type ItemRef = { food_id: string; amount: number };
export type MealItem = Macros & {
  food_id: string | null; name: string; amount: number; unit: Unit; estimated: boolean;
};
export type MealOption = { label: string; remove: string[]; add: ItemRef[] };
export type Template = { slot: Exclude<Slot, "extra">; items: ItemRef[]; options: MealOption[] };

export type Profile = {
  id: string; name: string; sex: "m" | "f"; birth_date: string; height_cm: number;
  goal_kcal: number; goal_protein: number; goal_carbs: number; goal_fat: number; goal_water_ml: number;
};

export type Exercise = { name: string; sets: number | null; reps: number | null; load_kg: number | null };
export type EntryData = {
  refeicao: { slot: Slot; items: MealItem[] };
  agua: { ml: number; mode: "soma" | "total" };
  treino: {
    activity: string; label: string; intensity: Intensity; minutes: number | null;
    kcal: number | null; kcal_source: "informado" | "estimado" | null; exercises: Exercise[];
  };
  peso: { kg: number };
  gordura: { pct: number };
  sono: { hours: number };
};
export type Intensity = "leve" | "moderada" | "intensa";
export type Kind = keyof EntryData;
export type NewEntry = { [K in Kind]: { kind: K; day: string; data: EntryData[K] } }[Kind];
export type Entry = NewEntry & { id: string; batch_id: string };

export type DaySummary = {
  eaten: Macros; waterMl: number; sleepHours: number | null;
  weightKg: number | null; weightIsToday: boolean; bodyFatPct: number | null;
  workoutKcal: number; workoutMissingKcal: boolean;
  bmr: number | null; restBurn: number | null; deficit: number | null;
};
export type DayState = {
  today: string; day: string; profile: Profile; foods: Food[]; templates: Template[];
  entries: Entry[]; summary: DaySummary;
};

export const SLOT_LABEL: Record<Slot, string> = {
  cafe: "Café da manhã", almoco: "Almoço", tarde: "Café da tarde", jantar: "Jantar", extra: "Extra",
};
