"use client";
import { useState } from "react";
import { applyOptions, itemFromFood, sumMacros } from "@/lib/calc";
import { type DayState, type ItemRef, SLOT_LABEL, type Template } from "@/lib/types";
import { amountText, int } from "./api";

function Card({ t, state, big, done, onSave }: { t: Template; state: DayState; big: boolean; done: boolean; onSave: (t: Template, items: ItemRef[]) => Promise<void> }) {
  const [on, setOn] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const refs = applyOptions(t.items, t.options.filter((_, i) => on.includes(i)));
  const items = refs.flatMap((r) => { const f = state.foods.find((x) => x.id === r.food_id); return f ? [itemFromFood(f, r.amount)] : []; });
  const total = sumMacros(items);
  const save = async () => { setBusy(true); await onSave(t, refs); setBusy(false); setOn([]); };

  if (!big) return (
    <button className="meal-small" disabled={busy || !refs.length} onClick={save}>
      <span>{done ? "✓ " : "+ "}{SLOT_LABEL[t.slot]}</span><span className="muted">{int(total.kcal)} kcal</span>
    </button>
  );
  // Duas trocas que mexem no mesmo alimento não combinam: a última escolhida vale.
  const toggle = (i: number) => setOn(on.includes(i) ? on.filter((x) => x !== i) : [
    ...on.filter((x) => !t.options[x].remove.some((r) => t.options[i].remove.includes(r)) &&
      !t.options[x].add.some((a) => t.options[i].add.some((b) => b.food_id === a.food_id))), i]);
  return (
    <section className="card stack">
      <div className="row between"><h2>{SLOT_LABEL[t.slot]}</h2><span>{int(total.kcal)} kcal · {int(total.protein)} g prot.</span></div>
      <p className="muted">{items.map((i) => `${amountText(i.amount, i.unit)} ${i.name}`).join(" · ")}</p>
      <div className="chips">{t.options.map((o, i) => <button key={o.label} aria-pressed={on.includes(i)} onClick={() => toggle(i)}>{o.label}</button>)}</div>
      <button className="primary" disabled={busy || !refs.length} onClick={save}>{done ? "Registrar de novo" : on.length ? "Comi assim" : "Comi o de sempre"}</button>
    </section>
  );
}

export default function Meals({ state, current, onSave }: { state: DayState; current: string; onSave: (t: Template, items: ItemRef[]) => Promise<void> }) {
  const done = new Set(state.entries.flatMap((e) => (e.kind === "refeicao" ? [e.data.slot] : [])));
  const [picked, setPicked] = useState<string | null>(null);
  const big = picked ?? current;
  const card = (t: Template, isBig: boolean) => <Card key={`${t.slot}-${isBig}`} t={t} state={state} big={isBig} done={done.has(t.slot)} onSave={onSave} />;
  return (
    <>
      {state.templates.filter((t) => t.slot === big).map((t) => card(t, true))}
      <div className="others">
        {state.templates.filter((t) => t.slot !== big).map((t) => (
          <div key={t.slot} className="row">{card(t, false)}
            <button className="ghost" aria-label={`Ver opções de ${SLOT_LABEL[t.slot]}`} onClick={() => setPicked(t.slot)}>Trocas</button></div>
        ))}
      </div>
    </>
  );
}
