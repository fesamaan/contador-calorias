"use client";
import { useEffect, useState } from "react";
import { goalResult, monthGrid } from "@/lib/calc";
import { addDays } from "@/lib/dates";
import { api, int } from "./api";
import Sheet from "./Sheet";

const TEXT = { ok: "na meta", acima: "acima da meta", abaixo: "abaixo da meta" };
const MARK = { ok: "✓", acima: "▲", abaixo: "▼" };

export default function Calendar({ today, shown, goal, onPick, onClose }: { today: string; shown: string; goal: number; onPick: (day: string) => void; onClose: () => void }) {
  const [month, setMonth] = useState(shown.slice(0, 7));
  const [data, setData] = useState<{ month: string; kcal: Record<string, number> } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    api<{ day: string; kcal: number }[]>(`/api/mes?m=${month}`).then(
      (r) => { if (live) { setData({ month, kcal: Object.fromEntries(r.map((d) => [d.day, d.kcal])) }); setError(""); } },
      (e) => { if (live) setError((e as Error).message); });
    return () => { live = false; };
  }, [month]);

  const ready = data?.month === month;
  const kcal = ready ? data.kcal : {};
  const days = monthGrid(month);
  const results = days.map((d) => (d ? goalResult(d, today, kcal[d], goal) : null));
  const closed = results.filter(Boolean).length, ok = results.filter((r) => r === "ok").length;
  return (
    <Sheet title="Calendário" onClose={onClose}>
      <div className="row between">
        <button className="ghost" aria-label="Mês anterior" onClick={() => setMonth(addDays(`${month}-01`, -1).slice(0, 7))}>‹</button>
        <strong className="month">{new Date(`${month}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</strong>
        <button className="ghost" aria-label="Próximo mês" disabled={month >= today.slice(0, 7)} onClick={() => setMonth(addDays(`${month}-28`, 7).slice(0, 7))}>›</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="calendar">
        {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <small key={i} aria-hidden="true">{d}</small>)}
        {days.map((d, i) => {
          if (!d) return <span key={i} />;
          const r = results[i];
          return <button key={d} className={`cal-day ${r === "ok" ? "hit" : r ? "miss" : ""}`} disabled={d > today} aria-current={d === today ? "date" : undefined}
            aria-label={`Dia ${Number(d.slice(8))}${kcal[d] == null ? "" : `, ${int(kcal[d])} kcal`}${r ? `, ${TEXT[r]}` : ""}`} onClick={() => onPick(d)}>
            <strong>{Number(d.slice(8))}{r && <span className="mark">{MARK[r]}</span>}</strong><span>{kcal[d] == null ? "" : int(kcal[d])}</span>
          </button>;
        })}
      </div>
      <p>{!ready ? "Carregando…" : closed ? <><strong>{ok} de {closed}</strong> {closed === 1 ? "dia" : "dias"} na meta</> : "Nenhum dia fechado neste mês ainda."}</p>
      <small>Verde ✓: de {int(goal * 0.8)} a {int(goal * 1.05)} kcal. Vermelho: ▲ acima ou ▼ abaixo disso. Sem cor: dia em aberto ou sem refeições. Toque em um dia para abrir.</small>
    </Sheet>
  );
}
