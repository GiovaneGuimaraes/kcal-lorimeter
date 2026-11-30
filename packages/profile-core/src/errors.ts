import type { CampoPerfil, ErroPerfil } from "@kcal/shared";

/**
 * O perfil mesclado ficou incoerente (ex.: peso-alvo × objetivo). Nada foi gravado.
 * As mensagens vêm de `validarCoerenciaPerfil` e não carregam valores (dado de saúde).
 */
export class ProfileValidationError extends Error {
  override readonly name = "ProfileValidationError";

  constructor(readonly erros: ErroPerfil[]) {
    super("Perfil inválido");
  }
}

/** `concluir` o onboarding sem os dados obrigatórios. `faltando` lista os campos, em ordem fixa. */
export class OnboardingIncompleteError extends Error {
  override readonly name = "OnboardingIncompleteError";

  constructor(readonly faltando: CampoPerfil[]) {
    super("Perfil incompleto");
  }
}

/** Intervalo de pesagens inválido (`de` > `ate`, data malformada ou mais de 366 dias). */
export class WeightRangeError extends Error {
  override readonly name = "WeightRangeError";
}
