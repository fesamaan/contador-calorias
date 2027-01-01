"use client";
import { useState } from "react";

export default function Entrar() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main className="narrow">
      <h1>Calorias</h1>
      <form className="stack" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true); setError("");
        const senha = new FormData(e.currentTarget).get("senha");
        const res = await fetch("/api/entrar", { method: "POST", body: JSON.stringify({ senha }) }).catch(() => null);
        if (res?.ok) { location.replace(location.search.includes("falar=1") ? "/?falar=1" : "/"); return; }
        setError(res?.status === 401 ? "Senha incorreta." : res?.status === 429 ? "Muitas tentativas. Espere 10 minutos." : "Sem conexão. Tente de novo.");
        setBusy(false);
      }}>
        <label>Senha<input name="senha" type="password" autoComplete="current-password" required autoFocus /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>Entrar</button>
      </form>
    </main>
  );
}
