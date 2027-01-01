"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { NewEntry } from "@/lib/types";
import { api } from "./api";
import { describe } from "./describe";
import Sheet from "./Sheet";

// O reconhecimento de voz do Chrome não faz parte dos tipos padrão do TypeScript.
type Recognition = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
};
type Result = { batch: string | null; entries: NewEntry[]; skipped: string[]; question: string | null };
type Phase = "parado" | "ouvindo" | "confirmando" | "enviando" | "pronto";

const SEND_DELAY = 1500;
const join = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(" ");

export default function VoiceSheet({ today, onClose, onChanged }: { today: string; onClose: () => void; onChanged: () => void }) {
  const [phase, setPhase] = useState<Phase>("parado");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const pending = useRef<{ text: string; question: string } | null>(null);
  const rec = useRef<Recognition | null>(null);

  const listen = useCallback((base: string) => {
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) { setError("Este navegador não reconhece voz. Use o Chrome ou digite abaixo."); return; }
    rec.current?.abort();
    const r = new Ctor();
    let heard = "";
    let failed = false;
    r.lang = "pt-BR"; r.interimResults = true; r.continuous = false;
    r.onresult = (e) => {
      if (rec.current !== r) return;
      heard = Array.from(e.results, (x) => x[0].transcript).join(" ");
      setText(join(base, heard));
    };
    r.onerror = (e) => {
      if (rec.current !== r || e.error === "aborted") return;
      failed = true;
      setError(e.error === "not-allowed" || e.error === "service-not-allowed"
        ? "O microfone está bloqueado. Libere nas permissões do site ou digite abaixo."
        : e.error === "no-speech" ? "Não ouvi nada. Toque no microfone e fale." : "O microfone falhou. Tente de novo ou digite abaixo.");
    };
    r.onend = () => {
      if (rec.current !== r) return;
      rec.current = null;
      setPhase(heard && !failed ? "confirmando" : "parado");
    };
    rec.current = r;
    setError(""); setPhase("ouvindo"); setText(base);
    try { r.start(); } catch { rec.current = null; setPhase("parado"); setError("Toque no microfone para começar."); }
  }, []);

  const send = useCallback(async (said: string) => {
    if (!said.trim()) return;
    setPhase("enviando"); setError("");
    try {
      const r = await api<Result>("/api/voz", "POST", { text: said, pending: pending.current });
      pending.current = r.question ? { text: join(pending.current?.text ?? "", said), question: r.question } : null;
      setResult(r); setText(""); setPhase("pronto");
      if (r.batch) onChanged();
    } catch (e) { setError((e as Error).message); setPhase("parado"); }
  }, [onChanged]);

  useEffect(() => {
    listen("");
    return () => { const r = rec.current; rec.current = null; r?.abort(); };
  }, [listen]);

  // Ao terminar de falar, envia sozinho depois de um instante para corrigir ou completar.
  useEffect(() => {
    if (phase !== "confirmando") return;
    const t = setTimeout(() => void send(text), SEND_DELAY);
    return () => clearTimeout(t);
  }, [phase, text, send]);

  const undo = async () => {
    if (!result?.batch) return;
    try { await api(`/api/registros?lote=${result.batch}`, "DELETE"); onChanged(); onClose(); } catch (e) { setError((e as Error).message); }
  };

  const question = phase === "pronto" ? result?.question : pending.current?.question;
  return (
    <Sheet title="Falar registro" onClose={onClose}>
      {phase === "pronto" && result && (
        <div className="stack" role="status">
          {result.entries.length > 0 && <p className="ok">✓ Registrado</p>}
          <ul className="list">
            {result.entries.map((e, i) => {
              const d = describe(e);
              return <li key={i}><div className="row between"><strong>{d.title}</strong><span>{d.value}</span></div>
                <small>{[e.day !== today ? e.day.split("-").reverse().join("/") : "", d.detail].filter(Boolean).join(" · ")}</small></li>;
            })}
          </ul>
          {result.skipped.length > 0 && <p className="error">Não registrei: {result.skipped.join(", ")}.</p>}
        </div>
      )}
      {question && <p className="question">{question}</p>}
      {phase !== "pronto" && !question && !text && (
        <p className="muted">Ex.: “café de sempre com queijo”, “dormi sete horas e peso 90 quilos”, “40 minutos de esteira e meio litro de água”.</p>
      )}
      {(phase !== "pronto" || question) && (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
          <textarea aria-label="O que registrar" rows={3} value={text} disabled={phase === "enviando"}
            placeholder={phase === "ouvindo" ? "Ouvindo…" : "Fale ou digite aqui"}
            onFocus={() => { if (phase === "confirmando") setPhase("parado"); }}
            onChange={(e) => { const r = rec.current; rec.current = null; r?.abort(); setPhase("parado"); setText(e.target.value); }} />
          <div className="row">
            {phase === "ouvindo"
              ? <button type="button" className="mic on" onClick={() => rec.current?.stop()}>Parar</button>
              : <button type="button" className="mic" disabled={phase === "enviando"} onClick={() => listen(text)}>{text ? "Falar mais" : "Falar"}</button>}
            <button className="primary grow" disabled={!text.trim() || phase === "enviando" || phase === "ouvindo"}>
              {phase === "enviando" ? "Registrando…" : phase === "confirmando" ? "Enviando já…" : "Registrar"}
            </button>
          </div>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {phase === "pronto" && (
        <div className="row">
          {result?.batch && <button onClick={undo}>Desfazer</button>}
          {!question && <button onClick={() => { setResult(null); listen(""); }}>Falar outro</button>}
          <button className="primary grow" onClick={onClose}>Pronto</button>
        </div>
      )}
    </Sheet>
  );
}
