import { createDb } from "@kcal/db";
import { createApp } from "../src/app";
import { ANA, postJson, TEST_SECRET } from "./helpers";

describe("log de requisição (desenvolvimento)", () => {
  function comLog() {
    const linhas: string[] = [];
    const handle = createDb({ path: ":memory:" });
    const app = createApp({
      db: handle.db,
      jwtSecret: TEST_SECRET,
      requestLog: (l) => linhas.push(l),
    });
    return { app, linhas, handle };
  }

  it("uma linha por requisição: método, caminho, status e tempo", async () => {
    const { app, linhas, handle } = comLog();
    await app.request("/health");
    await app.request("/goals?data=2026-12-10");
    expect(linhas).toHaveLength(2);
    expect(linhas[0]).toMatch(/^GET \/health 200 \d+ms$/);
    expect(linhas[1]).toMatch(/^GET \/goals 401 \d+ms$/);
    handle.close();
  });

  it("não vaza corpo, query nem token", async () => {
    const { app, linhas, handle } = comLog();
    await postJson(app, "/auth/register", ANA);
    await app.request("/goals?data=2026-12-10", {
      headers: { Authorization: "Bearer segredo-xyz" },
    });
    const tudo = linhas.join("\n");
    expect(tudo).not.toContain(ANA.senha);
    expect(tudo).not.toContain(ANA.email);
    expect(tudo).not.toContain("segredo-xyz");
    expect(tudo).not.toContain("2026-12-10");
    handle.close();
  });

  it("sem a opção, não loga nada", async () => {
    const spy = jest.spyOn(console, "log").mockImplementation(() => {});
    const handle = createDb({ path: ":memory:" });
    await createApp({ db: handle.db, jwtSecret: TEST_SECRET }).request("/health");
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    handle.close();
  });
});
