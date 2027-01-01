import { groupMeals, type MealEntry } from "@/lib/calc";
import { type Entry, SLOT_LABEL } from "@/lib/types";
import { amountText, int } from "./api";

const ICON = { cafe: "☕", almoco: "🍽️", tarde: "🥪", jantar: "🌙", extra: "➕" } as const;

export default function DayMeals({ entries, onOpen }: { entries: Entry[]; onOpen: (e: MealEntry) => void }) {
  return (
    <section className="card day-meals" aria-label="Refeições do dia">
      <h2>Refeições do dia</h2>
      {groupMeals(entries).map((g) => (
        <div key={g.slot} className={`day-meal ${g.slot}`}>
          <div className="row between day-meal-head">
            <h3><span aria-hidden="true">{ICON[g.slot]}</span> {SLOT_LABEL[g.slot]}</h3>
            {g.items.length ? <span>{int(g.total.kcal)} kcal · {int(g.total.protein)} g prot.</span> : <small>nada registrado</small>}
          </div>
          {g.items.map(({ entry, item, records }, i) => (
            <button key={i} className="line meal-item" onClick={() => onOpen(entry)}>
              <span className="grow">{amountText(item.amount, item.unit)} {item.name} {records > 1 && <span className="repeat">⚠ {records} registros</span>}</span>
              <span>{item.estimated ? "≈ " : ""}{int(item.kcal)} kcal</span>
            </button>
          ))}
        </div>
      ))}
    </section>
  );
}
