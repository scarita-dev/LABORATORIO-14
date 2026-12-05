// @vitest-environment node
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

// El validador de pedidos (scripts/validar-pedido.mjs) es una herramienta SIN pantalla: la usa una persona, un
// script o un agente. Estas pruebas la ejecutan como proceso y miran su código de salida y su texto.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const source = import.meta.env.VITE_SOURCE ?? "team";

function run(args) {
  const out = spawnSync(process.execPath, ["scripts/validar-pedido.mjs", ...args], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, SHOP_SOURCE: source },
  });
  return { code: out.status, stdout: out.stdout, stderr: out.stderr };
}

describe("validar-pedido · el validador de pedidos sin pantalla", () => {
  it("un pedido correcto sale con código 0 y dice su total", () => {
    const r = run(["pedidos/ok.json"]);
    expect(r.code).toBe(0);
    expect(r.stdout).toMatch(/válido/);
    expect(r.stdout).toMatch(/S\/ 128\.00/);
  });

  it("un pedido con el correo mal sale con código 1 y nombra el campo", () => {
    const r = run(["pedidos/email-malo.json"]);
    expect(r.code).toBe(1);
    expect(r.stdout).toMatch(/email/);
  });

  it("una cantidad sobre el stock y un producto inventado salen con código 1", () => {
    const r = run(["pedidos/cantidad-mal.json"]);
    expect(r.code).toBe(1);
    expect(r.stdout).toMatch(/lines\[0\].*stock/);
    expect(r.stdout).toMatch(/lines\[1\].*producto/);
  });

  it("--json imprime el resultado en JSON para que lo lea otro programa", () => {
    const r = run(["pedidos/email-malo.json", "--json"]);
    const data = JSON.parse(r.stdout);
    expect(data.valid).toBe(false);
    expect(data.errors).toEqual([{ field: "email", code: "email" }]);
  });

  it("el total sale del catálogo aunque el pedido traiga otro precio", () => {
    const r = run(["pedidos/precio-alterado.json", "--json"]);
    const data = JSON.parse(r.stdout);
    expect(data.valid).toBe(true);
    expect(data.totals.total).toBe(59900);
  });

  it("un archivo que no existe sale con código 2", () => {
    const r = run(["pedidos/no-existe.json"]);
    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/no se pudo leer/i);
  });
});
