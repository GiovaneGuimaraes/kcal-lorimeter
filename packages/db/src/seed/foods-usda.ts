// USDA FoodData Central (SR Legacy) — domínio público, CC0 1.0 (ver packages/db/FONTES.md).
// Usado só onde a TACO 4ª ed. não tem a preparação. Valores por 100 g, copiados do FDC.
import type { DefaultFood } from "./types";

export const USDA_FOODS: readonly DefaultFood[] = [
  {
    nome: "Macarrão cozido",
    apelidos: [
      "macarrão",
      "massa",
      "espaguete",
      "espaguete cozido",
      "talharim",
      "macarrão de trigo",
    ],
    kcal100g: 158,
    proteina100g: 5.8,
    carbo100g: 30.9,
    gordura100g: 0.9,
    fonte:
      "USDA FoodData Central nº 169737 — Pasta, cooked, enriched, without added salt (SR Legacy, domínio público)",
  },
];
