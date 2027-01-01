"use client";
import { useState } from "react";
import { itemFromFood, scaleItem, sumMacros } from "@/lib/calc";
import { type Entry, type Food, type MealItem, type Slot, SLOT_LABEL } from "@/lib/types";
import { amountText, api, dec, int } from "./api";
import Sheet from "./Sheet";

const STEP = { g: 10, ml: 50, un: 1 } as const;

export default function MealEditor({ entry, foods, onClose, onSaved }: {
  entry: Extract<Entry, { kind: "refeicao" }>; foods: Food[]; onClose: () => void; onSaved: (message: string) => void;
}) {
  const [items, setItems] = useState<MealItem[]>(entry.data.items);
  const [slot, setSlot] = useState<Slot>(entry.data.slot);
  const [error, setError] = useState("");
  const total = sumMacros(items);
  const set = (i: number, amount: number) => setItems(items.map((x, n) => (n === i ? scaleItem(x, amount) : x)));
  const run = (fn: () => Promise<unknown>, message: string) => async () => {
    try { await fn(); onSaved(message); } catch (e) { setError((e as Error).message); }
  };
  const save = () => items.length ? api(`/api/registros/${entry.id}`, "PUT", { slot, items }) : api(`/api/registros/${entry.id}`, "DELETE");

  return (
    <Sheet title="Ajustar refeição" onClose={onClose}>
      <label>Refeição
        <select value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>
          {Object.entries(SLOT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <ul className="list">
        {items.map((x, i) => (
          <li key={i} className="row between">
            <div className="grow"><strong>{x.name}</strong><small>{amountText(x.amount, x.unit)} · {int(x.kcal)} kcal · {dec(x.protein)} g prot.{x.estimated ? " · estimado" : ""}</small></div>
            <button className="step" aria-label={`Diminuir ${x.name}`}
              onClick={() => x.amount > STEP[x.unit] ? set(i, x.amount - STEP[x.unit]) : setItems(items.filter((_, n) => n !== i))}>−</button>
            <button className="step" aria-label={`Aumentar ${x.name}`} onClick={() => set(i, x.amount + STEP[x.unit])}>+</button>
          </li>
        ))}
      </ul>
      <select aria-label="Adicionar alimento" value="" onChange={(e) => {
        const f = foods.find((x) => x.id === e.target.value);
        if (f) setItems([...items, itemFromFood(f, f.unit === "un" ? 1 : f.base)]);
      }}>
        <option value="">+ Adicionar alimento</option>
        {foods.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
      </select>
      <p><strong>{int(total.kcal)} kcal</strong> · P {dec(total.protein)} g · C {dec(total.carbs)} g · G {dec(total.fat)} g</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button onClick={run(() => api(`/api/registros/${entry.id}`, "DELETE"), "Refeição apagada")}>Apagar</button>
        <button className="primary grow" onClick={run(save, items.length ? "Refeição atualizada" : "Refeição apagada")}>Salvar</button>
      </div>
      {slot !== "extra" && items.length > 0 && items.every((x) => x.food_id) && (
        <button onClick={run(async () => {
          await save();
          await api("/api/padrao", "PUT", { slot, items: items.map((x) => ({ food_id: x.food_id, amount: x.amount })) });
        }, `Novo padrão de ${SLOT_LABEL[slot].toLowerCase()} salvo`)}>Salvar e usar como meu padrão</button>
      )}
    </Sheet>
  );
}
