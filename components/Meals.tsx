"use client";
import { useState } from "react";
import { applyOptions, itemFromFood, sumMacros } from "@/lib/calc";
import { type DayState, type ItemRef, SLOT_LABEL, type Template } from "@/lib/types";
import { amountText, int } from "./api";

function Suggestion({ t, state, open, done, onToggle, onSave }: {
  t: Template; state: DayState; open: boolean; done: boolean; onToggle: () => void; onSave: (t: Template, items: ItemRef[]) => Promise<void>;
}) {
  const [on, setOn] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const refs = applyOptions(t.items, t.options.filter((_, i) => on.includes(i)));
  const items = refs.flatMap((r) => { const f = state.foods.find((x) => x.id === r.food_id); return f ? [itemFromFood(f, r.amount)] : []; });
  const total = sumMacros(items);
  // Duas trocas que mexem no mesmo alimento não combinam: a última escolhida vale.
  const toggle = (i: number) => setOn(on.includes(i) ? on.filter((x) => x !== i) : [
    ...on.filter((x) => !t.options[x].remove.some((r) => t.options[i].remove.includes(r)) &&
      !t.options[x].add.some((a) => t.options[i].add.some((b) => b.food_id === a.food_id))), i]);
  return (
    <div className="meal">
      <button className="line row between" aria-expanded={open} onClick={onToggle}>
        <span>{done && "✓ "}<strong>{SLOT_LABEL[t.slot]}</strong></span>
        <span className="muted">{int(total.kcal)} kcal <span className="arrow" aria-hidden="true">›</span></span>
      </button>
      {open && (
        <div className="stack">
          <p className="muted">{items.map((i) => `${amountText(i.amount, i.unit)} ${i.name}`).join(" · ")}</p>
          <div className="chips">{t.options.map((o, i) => <button key={o.label} aria-pressed={on.includes(i)} onClick={() => toggle(i)}>{o.label}</button>)}</div>
          <button className="primary" disabled={busy || !refs.length} onClick={async () => { setBusy(true); await onSave(t, refs); setBusy(false); setOn([]); }}>
            {done ? "Registrar de novo" : on.length ? "Comi assim" : "Comi o de sempre"} · {int(total.kcal)} kcal</button>
        </div>
      )}
    </div>
  );
}

export default function Meals({ state, onSave }: { state: DayState; onSave: (t: Template, items: ItemRef[]) => Promise<void> }) {
  const done = new Set(state.entries.flatMap((e) => (e.kind === "refeicao" ? [e.data.slot] : [])));
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section className="card" aria-label="Sugestões">
      <h2>Sugestões</h2>
      {state.templates.map((t) => (
        <Suggestion key={t.slot} t={t} state={state} open={open === t.slot} done={done.has(t.slot)}
          onToggle={() => setOpen(open === t.slot ? null : t.slot)} onSave={async (x, items) => { await onSave(x, items); setOpen(null); }} />
      ))}
    </section>
  );
}
