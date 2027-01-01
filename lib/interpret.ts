import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { ACTIVITIES } from "./calc";
import { type Food, SLOT_LABEL, type Template } from "./types";

const macros = z.object({ kcal: z.number(), protein: z.number(), carbs: z.number(), fat: z.number() });
const day_offset = z.number().int().describe("0 = hoje, -1 = ontem");

export const Interpretation = z.object({
  meals: z.array(z.object({
    day_offset,
    slot: z.enum(["cafe", "almoco", "tarde", "jantar", "extra"]),
    items: z.array(z.object({
      food_id: z.string().nullable().describe("id do catálogo, ou null se não existir lá"),
      name: z.string(),
      amount: z.number().describe("quantidade na unidade informada"),
      unit: z.enum(["g", "ml", "un"]).describe("para itens do catálogo, a unidade do catálogo"),
      estimate: macros.nullable().describe("macros da quantidade TOTAL, só quando food_id é null"),
    })),
  })),
  water: z.array(z.object({ day_offset, ml: z.number(), mode: z.enum(["soma", "total"]) })),
  measures: z.array(z.object({ day_offset, kind: z.enum(["peso_kg", "gordura_pct", "musculo_esqueletico_pct", "gordura_visceral", "cintura_cm", "sono_horas"]), value: z.number() })),
  workouts: z.array(z.object({
    day_offset,
    activity: z.enum(Object.keys(ACTIVITIES) as [string, ...string[]]),
    label: z.string().describe("nome curto, ex.: Esteira inclinada, Treino de peito"),
    intensity: z.enum(["leve", "moderada", "intensa"]),
    minutes: z.number().nullable(),
    kcal: z.number().nullable().describe("só se a pessoa disse quantas calorias gastou"),
    exercises: z.array(z.object({
      name: z.string(), sets: z.number().nullable(), reps: z.number().nullable(), load_kg: z.number().nullable(),
    })),
  })),
  question: z.string().nullable(),
});
export type Interpretation = z.infer<typeof Interpretation>;

const RULES = `Você transforma a fala de uma pessoa em registros de um diário de alimentação, treino e saúde.
O texto vem de reconhecimento de voz em português do Brasil e pode ter palavras trocadas ou sem pontuação: interprete pelo som e pelo contexto.
Uma frase pode trazer vários registros. Registre tudo que foi dito e nada que não foi dito.

Refeições
- "o de sempre", "meu café", "almoço normal" e semelhantes significam todos os itens da refeição padrão daquele horário, com as quantidades padrão.
- Se a pessoa citar mudanças sobre o padrão ("troquei o arroz por batata", "sem feijão", "com queijo"), parta do padrão e aplique só a mudança.
- Se ela listar o que comeu sem citar o padrão, registre só o que foi listado.
- Use itens do catálogo sempre que forem o mesmo alimento. Sem quantidade dita, use a da refeição padrão ou uma porção comum.
- Converta medidas caseiras (colher, concha, fatia, copo) para a unidade do catálogo.
- Alimento fora do catálogo: food_id null e estimate com os macros da quantidade total, incluindo o preparo usual.
- Sem horário dito, escolha slot pelo relógio; beliscos e itens avulsos fora das refeições são "extra".

Água: "soma" quando a pessoa bebeu mais um tanto; "total" quando informa o total do dia ("hoje tomei 3 litros no total"). Um copo = 250 ml, uma garrafinha = 500 ml. Café e outras bebidas não contam como água.

Medidas: peso em kg, gordura corporal em %, músculo esquelético em %, gordura visceral em nível (sem unidade), cintura em cm, sono em horas decimais ("sete e meia" = 7.5; das 23h às 6h30 = 7.5). O sono da noite anterior pertence ao dia em que a pessoa acordou: day_offset 0. "Gordura" sozinha é a corporal; "visceral" é a visceral. Outros números da balança (IMC, água, massa óssea, taxa muscular total) não são registrados.

Treinos: um registro por atividade. Exercícios de força do mesmo treino vão juntos em um registro "musculacao", listados em exercises. minutes e kcal ficam null se não foram ditos; não os invente.

question: null na maioria das vezes. Pergunte, em uma frase curta, apenas se faltar algo que mude muito o resultado: a duração de um treino sem calorias informadas, ou um alimento calórico de quantidade impossível de supor. Registre o restante normalmente e deixe de fora só o que depende da resposta. Se nada for aproveitável, devolva listas vazias e diga em question o que não entendeu.`;

export type Pending = { text: string; question: string };

export class InterpretError extends Error {}

export function buildPrompt(foods: Food[], templates: Template[]): string {
  const names = new Map(foods.map((f) => [f.id, f.name]));
  const catalog = foods.map((f) => `- ${f.id} | ${f.name} | unidade: ${f.unit}`).join("\n");
  const meals = templates.map((t) =>
    `- ${t.slot} (${SLOT_LABEL[t.slot]}): ${t.items.map((i) => `${i.amount} ${i.food_id} (${names.get(i.food_id)})`).join("; ")}`).join("\n");
  return `${RULES}\n\n<catalogo>\n${catalog}\n</catalogo>\n\n<refeicoes_padrao>\n${meals}\n</refeicoes_padrao>`;
}

export async function interpret(input: {
  text: string; pending: Pending | null; foods: Food[]; templates: Template[]; clock: string;
}): Promise<Interpretation> {
  const said = input.pending
    ? `Antes a pessoa disse: "${input.pending.text}". Você registrou o que dava e perguntou: "${input.pending.question}". Registre agora SOMENTE o que estava pendente, usando a resposta abaixo.\n\nResposta: ${input.text}`
    : input.text;
  const client = new Anthropic({ timeout: 25_000, maxRetries: 1 });
  let res;
  try {
    res = await client.messages.parse({
      model: process.env.CLAUDE_MODEL || "claude-haiku-5-5",
      max_tokens: 8000,
      system: buildPrompt(input.foods, input.templates),
      output_config: { effort: "low", format: zodOutputFormat(Interpretation) },
      messages: [{ role: "user", content: `Agora: ${input.clock}\n\n${said}` }],
    });
  } catch (e) {
    console.error("Falha ao interpretar", e);
    if (e instanceof Anthropic.AuthenticationError) throw new InterpretError("A chave da API do Claude é inválida.");
    if (e instanceof Anthropic.RateLimitError) throw new InterpretError("Limite de uso da IA atingido. Tente em instantes.");
    if (e instanceof Anthropic.APIConnectionError) throw new InterpretError("Não consegui falar com a IA. Tente de novo.");
    throw new InterpretError("A IA não conseguiu interpretar. Nada foi registrado.");
  }
  if (res.stop_reason !== "end_turn" || !res.parsed_output) {
    console.error("Resposta sem uso", res.stop_reason);
    throw new InterpretError("A IA não conseguiu interpretar. Nada foi registrado.");
  }
  return res.parsed_output;
}
