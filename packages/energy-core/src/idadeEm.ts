import { EnergyInputError } from "./errors";
import type { DataIso } from "./tipos";

const FORMATO = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseData(data: DataIso, campo: string): { ano: number; mes: number; dia: number } {
  const m = typeof data === "string" ? FORMATO.exec(data) : null;
  if (!m) throw new EnergyInputError(`${campo} inválida: ${data}`);
  const ano = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  // Date.UTC normaliza estouros (31/02 → 03/03): a data é real só se voltar igual.
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) {
    throw new EnergyInputError(`${campo} inválida: ${data}`);
  }
  return { ano, mes, dia };
}

/**
 * Idade em anos completos em `hoje`, comparando (mês, dia). Quem nasceu em 29/02 completa anos,
 * em ano não bissexto, em 01/03. Data inválida ou nascimento depois de hoje → `EnergyInputError`.
 */
export function idadeEm(nascimento: DataIso, hoje: DataIso): number {
  const n = parseData(nascimento, "Data de nascimento");
  const h = parseData(hoje, "Data de hoje");
  if (nascimento > hoje) {
    throw new EnergyInputError(`Nascimento (${nascimento}) depois de hoje (${hoje})`);
  }
  const fezAniversario = h.mes > n.mes || (h.mes === n.mes && h.dia >= n.dia);
  return h.ano - n.ano - (fezAniversario ? 0 : 1);
}
