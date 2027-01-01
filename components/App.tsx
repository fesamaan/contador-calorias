"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { addDays } from "@/lib/dates";
import type { DayState, Entry, ItemRef, Template } from "@/lib/types";
import { SLOT_LABEL } from "@/lib/types";
import { api, dec, hours, int, liters } from "./api";
import Avatar from "./Avatar";
import Body from "./Body";
import Calendar from "./Calendar";
import ConfirmDelete from "./ConfirmDelete";
import DayMeals from "./DayMeals";
import { describe } from "./describe";
import MealEditor from "./MealEditor";
import Meals from "./Meals";
import QuickForm, { type QuickKind } from "./QuickForm";
import Settings, { ProfileForm } from "./Settings";
import VoiceSheet from "./VoiceSheet";

type Loaded = DayState | { today: string; profile: null };
type Toast = { message: string; batch?: string };

function Meter({ label, value, goal, unit, color }: { color?: string; label: string; value: number; goal: number; unit: string }) {
  const over = value > goal;
  return (
    <div>
      <div className="row between"><span>{label}</span><span>{int(value)} / {int(goal)} {unit}</span></div>
      <div className="track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(value, goal)}>
        <div style={{ width: `${Math.min(100, (value / goal) * 100)}%`, background: color }} />
      </div>
      <small>{over ? `▲ ${int(value - goal)} ${unit} acima` : `faltam ${int(goal - value)} ${unit}`}</small>
    </div>
  );
}

const dayLabel = (day: string, today: string) =>
  day === today ? "Hoje" : day === addDays(today, -1) ? "Ontem"
    : new Date(`${day}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" });

export default function App({ startListening }: { startListening: boolean }) {
  const [state, setState] = useState<Loaded | null>(null);
  const [error, setError] = useState("");
  const [voice, setVoice] = useState(startListening);
  const [settings, setSettings] = useState(false);
  const [calendar, setCalendar] = useState(false);
  const [quick, setQuick] = useState<QuickKind | null>(null);
  const [editing, setEditing] = useState<Extract<Entry, { kind: "refeicao" }> | null>(null);
  const [deleting, setDeleting] = useState<Entry | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  // null acompanha o dia de hoje, inclusive depois da meia-noite com o app aberto.
  const [day, setDay] = useState<string | null>(null);
  const request = useRef(0);

  const load = useCallback(async () => {
    const mine = ++request.current;
    try {
      const s = await api<Loaded>(day ? `/api/dia?d=${day}` : "/api/dia");
      if (mine === request.current) { setState(s); setError(""); }
    } catch (e) { if (mine === request.current) setError((e as Error).message); }
  }, [day]);

  useEffect(() => {
    void load();
    const back = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [load]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);

  const closeVoice = useCallback(() => { setVoice(false); history.replaceState(null, "", "/"); }, []);
  if (!state) return <main className="narrow">{error ? <><p className="error" role="alert">{error}</p><button onClick={() => void load()}>Tentar de novo</button></> : <p className="muted">Carregando…</p>}</main>;
  if (!state.profile) return <main className="narrow"><h1>Vamos começar</h1><ProfileForm profile={null} weight={null} onSaved={load} /></main>;

  const { profile: p, summary: s, today } = state;
  const shown = state.day;
  const saved = (message: string, batch?: string) => { setToast({ message, batch }); void load(); };
  const act = async (fn: () => Promise<unknown>) => { try { await fn(); } catch (e) { setToast({ message: (e as Error).message }); } };
  const post = (body: object, message: string) => act(async () => {
    const r = await api<{ batch: string }>("/api/registros", "POST", { day: shown, ...body });
    saved(message, r.batch);
  });
  const go = (n: number) => { const d = addDays(shown, n); setDay(d >= today ? null : d); };
  const others = state.entries.filter((e) => e.kind !== "refeicao");
  const left = p.goal_kcal - s.eaten.kcal;

  return (
    <main>
      <header className="row between top">
        <div className="row who"><Avatar name={p.name} onError={(message) => setToast({ message })} /><strong>{p.name}</strong></div>
        <button className="ghost" onClick={() => setSettings(true)}>Ajustes</button>
      </header>
      <div className="row between">
        <div className="row"><button className="ghost" aria-label="Dia anterior" onClick={() => go(-1)}>‹</button>
          <h1>{dayLabel(shown, today)}</h1>
          <button className="ghost" aria-label="Próximo dia" disabled={shown >= today} onClick={() => go(1)}>›</button></div>
        <button onClick={() => setCalendar(true)}><span aria-hidden="true">📅</span> Calendário</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      <section className="card stack main-card">
        <div><div className="hero">{int(Math.abs(left))}<span> kcal {left >= 0 ? "restantes" : "acima da meta"}</span></div></div>
        <Meter label="Calorias" value={s.eaten.kcal} goal={p.goal_kcal} unit="kcal" />
        <div className="three">
          <Meter color="#ffb9ad" label="Prot." value={s.eaten.protein} goal={p.goal_protein} unit="g" />
          <Meter color="#ffd76e" label="Carb." value={s.eaten.carbs} goal={p.goal_carbs} unit="g" />
          <Meter color="#8ee6bd" label="Gord." value={s.eaten.fat} goal={p.goal_fat} unit="g" />
        </div>
      </section>

      <DayMeals entries={state.entries} onOpen={setEditing} />

      <section className="tiles">
        <div className="card tile water"><button className="line" onClick={() => setQuick("agua")}><small><span aria-hidden="true">💧</span> Água</small><strong>{liters(s.waterMl)}</strong><small>meta {liters(p.goal_water_ml)}</small></button>
          <button onClick={() => post({ kind: "agua", ml: 250 }, "+250 ml de água")}>+250 ml</button></div>
        <button className="card tile workout" onClick={() => setQuick("treino")}><small><span aria-hidden="true">🏋️</span> Treino</small><strong>{int(s.workoutKcal)} kcal</strong><small>{s.workoutMissingKcal ? "há treino sem kcal" : "toque para registrar"}</small></button>
        <button className="card tile sleep" onClick={() => setQuick("sono")}><small><span aria-hidden="true">😴</span> Sono</small><strong>{s.sleepHours == null ? "—" : hours(s.sleepHours)}</strong><small>noite anterior</small></button>
        <button className="card tile weight" onClick={() => setQuick("peso")}><small><span aria-hidden="true">⚖️</span> Peso</small><strong>{s.weightKg == null ? "—" : `${dec(s.weightKg)} kg`}</strong>
          <small>{[s.weightIsToday ? "medido no dia" : "último registro", s.bodyFatPct != null ? `${dec(s.bodyFatPct)}% gordura` : ""].filter(Boolean).join(" · ")}</small></button>
      </section>

      <Meals key={shown} state={state} onSave={(t: Template, items: ItemRef[]) => post({ kind: "refeicao", slot: t.slot, items }, `${SLOT_LABEL[t.slot]} registrado`)} />

      <Body body={state.body} />

      {s.deficit != null && (
        <section className="card stack">
          <div className="row between"><h2>{s.deficit >= 0 ? "Déficit" : "Superávit"} do dia</h2><strong>{int(Math.abs(s.deficit))} kcal</strong></div>
          <small>{shown === today ? "Se você não comer mais nada hoje. " : ""}Basal {int(s.bmr!)} × 1,2 = {int(s.restBurn!)} + treino {int(s.workoutKcal)} − ingerido {int(s.eaten.kcal)}</small>
        </section>
      )}

      <section>
        <h2>Outros registros</h2>
        {others.length === 0 && <p className="muted">Água, treino, sono e medidas aparecem aqui.</p>}
        <ul className="list">
          {others.map((e) => {
            const d = describe(e);
            return <li key={e.id} className="row">
              <div className="grow"><div className="row between"><strong>{d.title}</strong><span>{d.value}</span></div>{d.detail && <small>{d.detail}</small>}</div>
              <button className="ghost" aria-label={`Apagar ${d.title}`} onClick={() => setDeleting(e)}>✕</button>
            </li>;
          })}
        </ul>
      </section>

      {toast && <div className="toast" role="status"><span>{toast.message}</span>
        {toast.batch && <button onClick={() => act(async () => { await api(`/api/registros?lote=${toast.batch}`, "DELETE"); saved("Desfeito"); })}>Desfazer</button>}</div>}
      <button className="talk" onClick={() => setVoice(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm6-3a6 6 0 0 1-12 0M12 18v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>Falar</button>

      {voice && <VoiceSheet today={today} onClose={closeVoice} onChanged={load} />}
      {calendar && <Calendar today={today} shown={shown} goal={p.goal_kcal} onClose={() => setCalendar(false)} onPick={(d) => { setDay(d >= today ? null : d); setCalendar(false); }} />}
      {settings && <Settings state={state} onClose={() => setSettings(false)} onChanged={saved} />}
      {quick && <QuickForm kind={quick} day={shown} onClose={() => setQuick(null)} onSaved={(b, m) => { setQuick(null); saved(m, b); }} />}
      {editing && <MealEditor entry={editing} foods={state.foods} onClose={() => setEditing(null)} onDelete={() => setDeleting(editing)} onSaved={(m) => { setEditing(null); saved(m); }} />}
      {deleting && <ConfirmDelete entry={deleting} onClose={() => setDeleting(null)} onDeleted={(m) => { setDeleting(null); setEditing(null); saved(m); }} />}
    </main>
  );
}
