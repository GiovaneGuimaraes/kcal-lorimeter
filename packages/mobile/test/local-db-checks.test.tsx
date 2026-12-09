import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { render, screen, userEvent, waitFor } from "@testing-library/react-native";
import DiagnosticoDbScreen from "../src/app/diagnostico-db";
import { type CheckDeps, runChecks } from "../src/local-db/checks";
import { createShimDb } from "./expo-sqlite-shim";

jest.mock("expo-crypto", () => ({ randomUUID: () => require("node:crypto").randomUUID() }));

let mockPasta: string;
jest.mock("expo-sqlite", () => ({
  openDatabaseSync: (nome: string) =>
    require("./expo-sqlite-shim").createShimDb(require("node:path").join(mockPasta, nome)),
  deleteDatabaseSync: (nome: string) =>
    require("node:fs").rmSync(require("node:path").join(mockPasta, nome), { force: true }),
}));
const deps = (): CheckDeps => ({
  open: (nome) => createShimDb(path.join(mockPasta, nome)),
  remove: (nome) => rmSync(path.join(mockPasta, nome), { force: true }),
});

beforeEach(() => {
  mockPasta = mkdtempSync(path.join(tmpdir(), "kcal-localdb-"));
});
afterEach(() => rmSync(mockPasta, { recursive: true, force: true }));

describe("runChecks (Drizzle síncrono + SQLite real via dublê do expo-sqlite)", () => {
  it("todas as verificações passam, com SQL e migrações reais do @kcal/db", async () => {
    const r = await runChecks(deps());
    const falhas = r.filter((c) => !c.ok);
    expect(falhas).toEqual([]);
    expect(r.length).toBe(15);
  });

  it("uma falha não impede as demais (isolamento) e vira FALHOU com a mensagem", async () => {
    const r = await runChecks({
      open: () => {
        throw new Error("módulo nativo ausente");
      },
      remove: () => {},
    });
    expect(r[0]).toMatchObject({ ok: false, detalhe: "Error: módulo nativo ausente" });
    // Verificações que não dependem do banco continuam rodando e passam.
    expect(r.find((c) => c.nome.startsWith("String.normalize"))?.ok).toBe(true);
    expect(r.find((c) => c.nome.startsWith("uuid"))?.ok).toBe(true);
    expect(r.find((c) => c.nome.startsWith("createEntry"))?.ok).toBe(false);
  });
});

describe("tela de diagnóstico", () => {
  it("roda as verificações e mostra OK por linha", async () => {
    await render(<DiagnosticoDbScreen />);
    await userEvent.press(screen.getByText("Rodar verificações"));
    await waitFor(() => expect(screen.getByText(/TUDO OK/)).toBeTruthy());
    expect(screen.queryByText("FALHOU")).toBeNull();
    expect(screen.getAllByText("OK").length).toBe(15);
  });
});
