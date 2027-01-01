import type { Food, MealOption, Template } from "./types";

const TACO = "TACO 4ª ed. (NEPA/UNICAMP)";
const f = (
  id: string, name: string, unit: Food["unit"], base: number,
  kcal: number, protein: number, carbs: number, fat: number, source = TACO, approx = false,
): Food => ({ id, name, unit, base, kcal, protein, carbs, fat, source, approx });

export const FOODS: Food[] = [
  f("cafe-preto", "Café preto sem açúcar", "ml", 100, 9, 0.7, 1.5, 0.1),
  f("pao-frances", "Pão francês (50 g)", "un", 1, 150, 4, 29.3, 1.6),
  f("pao-integral", "Pão de forma integral (fatia 25 g)", "un", 1, 63, 2.4, 12.5, 0.9, `${TACO}; conferir rótulo`, true),
  f("ovo-mexido", "Ovo mexido sem óleo", "un", 1, 73, 6.7, 0.3, 4.8, `${TACO}, ovo cozido de 50 g`),
  f("queijo", "Queijo muçarela (fatia 20 g)", "un", 1, 66, 4.5, 0.6, 5),
  f("mamao", "Mamão papaia", "g", 100, 40, 0.5, 10.4, 0.1),
  f("maca", "Maçã (130 g)", "un", 1, 73, 0.4, 19.8, 0),
  f("pera", "Pera (130 g)", "un", 1, 69, 0.8, 18.2, 0.1),
  f("melao", "Melão", "g", 100, 29, 0.7, 7.5, 0),
  f("aveia", "Aveia em flocos", "g", 100, 394, 13.9, 66.6, 8.5),
  f("mel", "Mel", "g", 100, 309, 0, 84, 0),
  f("iogurte-proteico", "Iogurte com 10 g de proteína", "un", 1, 98, 10, 10, 2, "Estimativa; conferir rótulo", true),
  f("barra-bold", "Barrinha Bold 40 g (14 g proteína)", "un", 1, 155, 14, 12, 6.5, "Média de sabores; conferir rótulo", true),
  f("arroz", "Arroz branco cozido", "g", 100, 128, 2.5, 28.1, 0.2),
  f("feijao", "Feijão carioca cozido", "g", 100, 76, 4.8, 13.6, 0.5),
  f("frango", "Filé de frango grelhado", "g", 100, 159, 32, 0, 2.5),
  f("legumes", "Legumes cozidos", "g", 100, 23, 1.3, 4.7, 0.3, "Média TACO de cenoura, brócolis e abobrinha", true),
  f("alface", "Alface", "g", 100, 11, 1.3, 1.7, 0.2),
  f("rucula", "Rúcula", "g", 100, 13, 1.8, 2.2, 0.1),
  f("pure-batata", "Purê de batatas", "g", 100, 113, 1.9, 16.9, 4.2, "Estimativa com leite e manteiga", true),
  f("oleo", "Óleo do preparo", "g", 100, 884, 0, 0, 100),
];

const plus = (label: string, food_id: string, amount: number): MealOption => ({ label, remove: [], add: [{ food_id, amount }] });
const swap = (label: string, from: string, food_id: string, amount: number): MealOption => ({ label, remove: [from], add: [{ food_id, amount }] });

const main = {
  items: [
    { food_id: "arroz", amount: 100 }, { food_id: "feijao", amount: 80 }, { food_id: "frango", amount: 150 },
    { food_id: "legumes", amount: 100 }, { food_id: "alface", amount: 30 }, { food_id: "rucula", amount: 20 },
    { food_id: "oleo", amount: 4.5 },
  ],
  options: [
    swap("Purê no lugar do arroz", "arroz", "pure-batata", 100),
    plus("Com purê", "pure-batata", 100),
    { label: "Sem arroz", remove: ["arroz"], add: [] },
    { label: "Sem feijão", remove: ["feijao"], add: [] },
  ],
};

export const TEMPLATES: Template[] = [
  {
    slot: "cafe",
    items: [
      { food_id: "cafe-preto", amount: 200 }, { food_id: "pao-integral", amount: 2 },
      { food_id: "ovo-mexido", amount: 2 }, { food_id: "mamao", amount: 100 },
    ],
    options: [
      swap("Pão francês", "pao-integral", "pao-frances", 1), plus("+ Queijo", "queijo", 1),
      swap("Melão no lugar do mamão", "mamao", "melao", 100), plus("+ Maçã", "maca", 1), plus("+ Pera", "pera", 1),
      plus("+ Aveia", "aveia", 20), plus("+ Mel", "mel", 10), plus("+ Iogurte", "iogurte-proteico", 1),
    ],
  },
  { slot: "almoco", ...main },
  {
    slot: "tarde",
    items: [
      { food_id: "iogurte-proteico", amount: 1 }, { food_id: "maca", amount: 1 },
      { food_id: "aveia", amount: 20 }, { food_id: "mel", amount: 10 },
    ],
    options: [
      plus("+ Barrinha Bold", "barra-bold", 1), swap("Pera no lugar da maçã", "maca", "pera", 1),
      plus("+ Café preto", "cafe-preto", 200), plus("+ Mamão", "mamao", 100), plus("+ Pão francês", "pao-frances", 1),
      plus("+ 2 ovos", "ovo-mexido", 2), plus("+ Queijo", "queijo", 1),
    ],
  },
  { slot: "jantar", ...main },
];
