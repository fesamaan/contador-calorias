"use client";
import { useState } from "react";
import { ACTIVITIES } from "@/lib/calc";
import { api, parseNum } from "./api";
import Sheet from "./Sheet";

export type QuickKind = "agua" | "sono" | "peso" | "treino";
const TITLE = { agua: "Água", sono: "Sono da noite anterior", peso: "Peso e medidas", treino: "Treino" };

export default function QuickForm({ kind, day, onClose, onSaved }: { kind: QuickKind; day: string; onClose: () => void; onSaved: (batch: string, message: string) => void }) {
  const [error, setError] = useState("");
  const field = (label: string, name: string, required = true) => <label>{label}<input name={name} inputMode="decimal" required={required} /></label>;
  return (
    <Sheet title={TITLE[kind]} onClose={onClose}>
      <form className="stack" onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const num = (k: string) => parseNum(f.get(k));
        const body = {
          agua: { ml: num("ml") }, sono: { hours: (num("h") ?? 0) + (num("m") ?? 0) / 60 },
          peso: { kg: num("kg"), body: { gordura: num("gordura"), musculo: num("musculo"), visceral: num("visceral"), cintura: num("cintura") } },
          treino: { activity: f.get("activity"), intensity: f.get("intensity"), minutes: num("minutes"), kcal: num("kcal") },
        }[kind];
        try { onSaved((await api<{ batch: string }>("/api/registros", "POST", { kind, day, ...body })).batch, `${TITLE[kind]}: registrado`); }
        catch (x) { setError((x as Error).message); }
      }}>
        {kind === "agua" && field("Quantidade (ml)", "ml")}
        {kind === "sono" && <div className="two">{field("Horas", "h")}{field("Minutos", "m", false)}</div>}
        {kind === "peso" && <>
          <div className="two">{field("Peso (kg)", "kg", false)}{field("Gordura (%)", "gordura", false)}</div>
          <p className="muted">Uma vez por semana:</p>
          <div className="two">{field("Músculo esquelético (%)", "musculo", false)}{field("Gordura visceral", "visceral", false)}{field("Cintura (cm)", "cintura", false)}</div>
        </>}
        {kind === "treino" && <>
          <label>Atividade<select name="activity">{Object.entries(ACTIVITIES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
          <label>Intensidade<select name="intensity" defaultValue="moderada"><option value="leve">Leve</option><option value="moderada">Moderada</option><option value="intensa">Intensa</option></select></label>
          <div className="two">{field("Minutos", "minutes")}{field("Calorias, se souber", "kcal", false)}</div>
        </>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary">Registrar</button>
      </form>
    </Sheet>
  );
}
