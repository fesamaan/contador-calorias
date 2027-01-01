import { BODY, type Average, type BodyMeasure, type BodyTrend } from "@/lib/types";
import { dec } from "./api";

const signed = (n: number) => (n > 0 ? `+${dec(n)}` : n < 0 ? `−${dec(-n)}` : "0");
const shortDay = (d: string) => d.split("-").reverse().slice(0, 2).join("/");

function Mean({ label, unit, changeUnit, a }: { label: string; unit: string; changeUnit: string; a: Average | null }) {
  return (
    <div>
      <small>{label}</small>
      <strong className="figure">{a ? `${dec(a.value)}${unit}` : "—"}</strong>
      <small>{!a ? "sem medições" : a.change != null ? `${signed(a.change)}${changeUnit} vs. semana anterior` : `${a.days} de 7 dias medidos`}</small>
    </div>
  );
}

export default function Body({ body }: { body: BodyTrend }) {
  const weekly = (["musculo", "visceral", "cintura"] as BodyMeasure[]).flatMap((k) => (body.latest[k] ? [{ k, ...body.latest[k] }] : []));
  if (!body.weight && !body.fat && !weekly.length) return null;
  return (
    <section className="card stack" aria-label="Corpo">
      <h2>Corpo · média de 7 dias</h2>
      <div className="two">
        <Mean label="Peso" unit=" kg" changeUnit=" kg" a={body.weight} />
        <Mean label="Gordura" unit="%" changeUnit=" p.p." a={body.fat} />
      </div>
      {body.fatKg != null && <p>Massa gorda <strong>{dec(body.fatKg)} kg</strong> · Massa magra <strong>{dec(body.leanKg!)} kg</strong></p>}
      {weekly.length > 0 && <ul className="list">{weekly.map((m) => (
        <li key={m.k} className="row between"><span>{BODY[m.k].label} <small>medido em {shortDay(m.day)}</small></span><strong>{dec(m.value)}{BODY[m.k].unit}</strong></li>
      ))}</ul>}
    </section>
  );
}
