import { randomUUID } from "expo-crypto";

/**
 * uuid v4 para ids de linha. `expo-crypto` (módulo nativo, já no build) em vez de
 * `crypto.randomUUID` global, que o Hermes não garante. O T2 troca o `node:crypto` do schema do
 * `@kcal/db` por algo injetável; este é o candidato.
 */
export function newId(): string {
  return randomUUID();
}

export const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
