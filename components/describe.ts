import { sumMacros } from "@/lib/calc";
import { BODY, type NewEntry, SLOT_LABEL } from "@/lib/types";
import { amountText, dec, hours, int, liters } from "./api";

export function describe(e: NewEntry): { title: string; value: string; detail: string } {
  switch (e.kind) {
    case "refeicao": {
      const t = sumMacros(e.data.items);
      return {
        title: SLOT_LABEL[e.data.slot], value: `${e.data.items.some((i) => i.estimated) ? "≈ " : ""}${int(t.kcal)} kcal`,
        detail: e.data.items.map((i) => `${amountText(i.amount, i.unit)} ${i.name}`).join(" · "),
      };
    }
    case "agua": return { title: "Água", value: liters(e.data.ml), detail: e.data.mode === "total" ? "total do dia" : "" };
    case "peso": return { title: "Peso", value: `${dec(e.data.kg)} kg`, detail: "" };
    case "gordura": return { title: BODY[e.data.measure].label, value: `${dec(e.data.value)}${BODY[e.data.measure].unit}`, detail: "" };
    case "sono": return { title: "Sono", value: hours(e.data.hours), detail: "" };
    case "treino": {
      const d = e.data;
      const ex = d.exercises.map((x) =>
        [x.name, x.sets && x.reps ? `${x.sets}×${x.reps}` : x.sets ? `${x.sets} séries` : x.reps ? `${x.reps} rep.` : "", x.load_kg ? `${dec(x.load_kg)} kg` : ""].filter(Boolean).join(" "));
      return {
        title: d.label, value: d.kcal == null ? "sem kcal" : `${d.kcal_source === "estimado" ? "≈ " : ""}${int(d.kcal)} kcal`,
        detail: [d.minutes ? `${int(d.minutes)} min` : "", ...ex].filter(Boolean).join(" · "),
      };
    }
  }
}
