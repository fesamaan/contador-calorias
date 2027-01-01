"use client";
import { useState } from "react";
import type { Entry } from "@/lib/types";
import { api } from "./api";
import { describe } from "./describe";
import Sheet from "./Sheet";

export default function ConfirmDelete({ entry, onClose, onDeleted }: { entry: Entry; onClose: () => void; onDeleted: (message: string) => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const d = describe(entry);
  return (
    <Sheet title="Apagar este registro?" onClose={onClose}>
      <div className="card"><div className="row between"><strong>{d.title}</strong><span>{d.value}</span></div>{d.detail && <small>{d.detail}</small>}</div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="two">
        <button onClick={onClose}>Cancelar</button>
        <button className="danger" disabled={busy} onClick={async () => {
          setBusy(true); setError("");
          try { await api(`/api/registros/${entry.id}`, "DELETE"); onDeleted(entry.kind === "refeicao" ? "Refeição apagada" : "Registro apagado"); }
          catch (e) { setError((e as Error).message); setBusy(false); }
        }}>Apagar</button>
      </div>
    </Sheet>
  );
}
