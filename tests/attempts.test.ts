import { expect, it } from "vitest";
import { createAttempts } from "../lib/attempts";

it("bloqueia o IP após 5 erros e libera depois de 10 minutos", () => {
  let t = 0;
  const a = createAttempts(() => t);
  for (let i = 0; i < 5; i++) { expect(a.blocked("a")).toBe(false); a.fail("a"); }
  expect(a.blocked("a")).toBe(true);
  expect(a.blocked("b")).toBe(false);
  t = 10 * 60_000;
  expect(a.blocked("a")).toBe(false);
});

it("bloqueia todos após 50 erros vindos de IPs diferentes", () => {
  const a = createAttempts(() => 0);
  for (let i = 0; i < 50; i++) a.fail(`ip${i}`);
  expect(a.blocked("novo")).toBe(true);
});
