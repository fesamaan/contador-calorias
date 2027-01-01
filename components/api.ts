export async function api<T = { ok: true }>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method, cache: "no-store", signal: AbortSignal.timeout(path === "/api/voz" ? 65_000 : 25_000),
    ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { "content-type": "application/json" } }),
  }).catch(() => { throw new Error("Sem conexão. Tente de novo."); });
  if (res.status === 401) location.href = "/entrar";
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "Algo deu errado.");
  return data as T;
}

const nf = (d: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: d });
export const int = (n: number) => nf(0).format(n);
export const dec = (n: number) => nf(1).format(n);
export const liters = (ml: number) => `${nf(2).format(ml / 1000)} L`;
export const hours = (h: number) => {
  const m = Math.round(h * 60);
  return m % 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m / 60}h`;
};
export const amountText = (a: number, unit: string) => (unit === "un" ? `${dec(a)}×` : `${dec(a)} ${unit}`);
/** Aceita vírgula ou ponto. */
export const parseNum = (s: FormDataEntryValue | string | null) => {
  const t = String(s ?? "").trim().replace(",", ".");
  return t === "" ? null : Number(t);
};
