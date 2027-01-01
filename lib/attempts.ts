const WINDOW = 10 * 60_000;
const PER_IP = 5;
const TOTAL = 50;

/**
 * Erros de senha recentes, por IP e no total. Fica na memória do servidor: zera se ele
 * reiniciar e não é dividido entre instâncias, o que basta para frear tentativas em série.
 */
export function createAttempts(now = Date.now) {
  let fails: { ip: string; at: number }[] = [];
  return {
    blocked(ip: string) {
      fails = fails.filter((f) => now() - f.at < WINDOW);
      return fails.length >= TOTAL || fails.filter((f) => f.ip === ip).length >= PER_IP;
    },
    fail(ip: string) { fails.push({ ip, at: now() }); },
  };
}
