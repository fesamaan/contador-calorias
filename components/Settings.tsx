"use client";
import { useState } from "react";
import { suggestGoals } from "@/lib/calc";
import type { DayState, Food, Profile } from "@/lib/types";
import { readTheme, saveTheme, THEMES } from "@/lib/theme";
import { api, dec, parseNum } from "./api";
import { removePhoto, usePhoto } from "./Avatar";
import Sheet from "./Sheet";

const Num = ({ label, name, value, required = true }: { label: string; name: string; value?: number | null; required?: boolean }) =>
  <label>{label}<input name={name} inputMode="decimal" defaultValue={value == null ? "" : String(value).replace(".", ",")} required={required} /></label>;

export function ProfileForm({ profile, weight, onSaved }: { profile: Profile | null; weight: number | null; onSaved: () => void }) {
  const [error, setError] = useState("");
  const [kg, setKg] = useState(weight == null ? "" : String(weight).replace(".", ","));
  const [goals, setGoals] = useState<ReturnType<typeof suggestGoals> | null>(profile);
  const [version, setVersion] = useState(0);
  const n = parseNum(kg);
  const validKg = n != null && n >= 30 && n <= 300;
  const shown = goals ?? (validKg ? suggestGoals(n) : null);
  return (
    <form className="stack" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const num = (k: string) => parseNum(f.get(k));
      try {
        await api("/api/perfil", "PUT", {
          name: f.get("name"), sex: f.get("sex"), birth_date: f.get("birth_date"), height_cm: num("height_cm"),
          goal_kcal: num("goal_kcal"), goal_protein: num("goal_protein"), goal_carbs: num("goal_carbs"), goal_fat: num("goal_fat"),
          goal_water_ml: num("goal_water_ml"), weight_kg: n !== weight ? n : null, body_fat_pct: null,
        });
        onSaved();
      } catch (x) { setError((x as Error).message); }
    }}>
      <label>Nome<input name="name" defaultValue={profile?.name} required /></label>
      <label>Sexo<select name="sex" defaultValue={profile?.sex ?? "m"}><option value="m">Masculino</option><option value="f">Feminino</option></select></label>
      <label>Nascimento<input name="birth_date" type="date" defaultValue={profile?.birth_date} required /></label>
      <div className="two">
        <Num label="Altura (cm)" name="height_cm" value={profile?.height_cm} />
        <label>Peso (kg)<input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} required /></label>
      </div>
      {shown && (
        <fieldset key={goals ? `v${version}` : `kg${n}`} className="stack"><legend>Metas por dia</legend>
          <div className="two">
            <Num label="Calorias (kcal)" name="goal_kcal" value={shown.goal_kcal} /><Num label="Proteína (g)" name="goal_protein" value={shown.goal_protein} />
            <Num label="Carboidrato (g)" name="goal_carbs" value={shown.goal_carbs} /><Num label="Gordura (g)" name="goal_fat" value={shown.goal_fat} />
            <Num label="Água (ml)" name="goal_water_ml" value={shown.goal_water_ml} />
          </div>
          {profile
            ? <button type="button" disabled={!validKg} onClick={() => { if (validKg) { setGoals(suggestGoals(n)); setVersion(version + 1); } }}>Recalcular metas por este peso</button>
            : <small>Sugestão para cutting: 1,6 g de proteína, 1,8 g de carboidrato e 0,5 g de gordura por kg. Pode editar.</small>}
        </fieldset>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={!shown}>Salvar</button>
    </form>
  );
}

function FoodForm({ food, onSaved }: { food: Food | null; onSaved: () => void }) {
  const [error, setError] = useState("");
  const [unit, setUnit] = useState<Food["unit"]>(food?.unit ?? "un");
  const per = (b: number, u: string) => (u === "un" ? `${dec(b)} unidade` : `${dec(b)} ${u}`);
  const base = food?.base ?? (unit === "un" ? 1 : 100);
  return (
    <form className="stack" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const num = (k: string) => parseNum(f.get(k));
      try {
        await api("/api/alimentos", "PUT", { id: food?.id ?? null, name: f.get("name"), unit, base, kcal: num("kcal"), protein: num("protein"), carbs: num("carbs"), fat: num("fat") });
        onSaved();
      } catch (x) { setError((x as Error).message); }
    }}>
      <label>Nome<input name="name" defaultValue={food?.name} required /></label>
      {!food && <label>Medida<select value={unit} onChange={(e) => setUnit(e.target.value as Food["unit"])}><option value="un">Unidade</option><option value="g">Gramas</option><option value="ml">Mililitros</option></select></label>}
      <p className="muted">Valores para {per(base, unit)}{food?.source ? `. Fonte: ${food.source}` : ""}</p>
      <div className="two">
        <Num label="Calorias (kcal)" name="kcal" value={food?.kcal} /><Num label="Proteína (g)" name="protein" value={food?.protein} />
        <Num label="Carboidrato (g)" name="carbs" value={food?.carbs} /><Num label="Gordura (g)" name="fat" value={food?.fat} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary">Salvar alimento</button>
    </form>
  );
}

export default function Settings({ state, onClose, onChanged }: { state: DayState; onClose: () => void; onChanged: (message: string) => void }) {
  const [tab, setTab] = useState<"perfil" | "alimentos">("perfil");
  const [food, setFood] = useState<Food | "novo" | null>(null);
  const [theme, setTheme] = useState(readTheme);
  const photo = usePhoto();
  return (
    <Sheet title={food ? (food === "novo" ? "Novo alimento" : "Editar alimento") : "Ajustes"} onClose={food ? () => setFood(null) : onClose}>
      {food ? <FoodForm food={food === "novo" ? null : food} onSaved={() => { setFood(null); onChanged("Alimento salvo"); }} /> : <>
        <div className="chips">
          <button aria-pressed={tab === "perfil"} onClick={() => setTab("perfil")}>Perfil e metas</button>
          <button aria-pressed={tab === "alimentos"} onClick={() => setTab("alimentos")}>Meus alimentos</button>
        </div>
        {tab === "perfil"
          ? <><div className="stack" role="group" aria-label="Tema"><strong>Tema</strong><div className="chips">
            {THEMES.map(([t, label]) => <button key={t} aria-pressed={theme === t} onClick={() => { saveTheme(t); setTheme(t); }}>{label}</button>)}
          </div></div>
          {photo && <button onClick={removePhoto}>Remover foto de perfil</button>}
          <ProfileForm profile={state.profile} weight={state.summary.weightKg} onSaved={() => { onChanged("Perfil salvo"); onClose(); }} /></>
          : <>
            <button onClick={() => setFood("novo")}>+ Novo alimento</button>
            <ul className="list">{state.foods.map((f) => (
              <li key={f.id}><button className="line" onClick={() => setFood(f)}><strong>{f.name}</strong>
                <small>{dec(f.kcal)} kcal · P {dec(f.protein)} · C {dec(f.carbs)} · G {dec(f.fat)} por {f.unit === "un" ? "unidade" : `${dec(f.base)} ${f.unit}`}{f.approx ? " · conferir rótulo" : ""}</small></button></li>
            ))}</ul>
          </>}
      </>}
    </Sheet>
  );
}
