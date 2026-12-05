#!/usr/bin/env node
// La COMPUERTA sin pantalla: decide si un cambio (tuyo o de un agente) se acepta. Junta dos oráculos:
//
//   1. las 98 pruebas (Vitest) contra el origen elegido de los cinco módulos;
//   2. el replay de los pedidos de pedidos/: cada uno se le manda a createOrder (el «servidor») como lo mandaría
//      alguien SIN la pantalla, y se compara lo que responde con lo que debe responder (tabla ESPERADO, abajo).
//
//   node scripts/compuerta.mjs                    juzga tus módulos (src/shop)
//   node scripts/compuerta.mjs --origen ai        juzga los de la IA (src/ai)          (team | ai | solutions)
//   node scripts/compuerta.mjs --json             el mismo veredicto en JSON: verdict, tests.failing, pedidos[].ok
//
// Código de salida: 0 aceptar, 1 rechazar, 2 no disponible (el origen no existe en esta copia o falta npm install).
// Terminado = compuerta en 0. Pero la compuerta solo sabe lo que las pruebas y los pedidos preguntan: las cuatro
// preguntas de AGENTS.md las responde una persona.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FOLDERS = { team: "src/shop", ai: "src/ai", solutions: "teacher/solutions" };
const NAMES = { team: "tus módulos", ai: "los módulos de la IA", solutions: "las soluciones del docente" };

// Lo que el SERVIDOR debe responder a cada pedido de pedidos/. Es la regla, no la solución: un pedido inválido se
// rechaza con esos errores; uno válido se crea con el total y los precios del catálogo, diga lo que diga el pedido.
const ESPERADO = {
  "ok.json": { crea: true, total: 12800 },
  "email-malo.json": { crea: false, errores: ["email:email"] },
  "cantidad-mal.json": { crea: false, errores: ["lines[0]:stock", "lines[1]:producto"] },
  "precio-alterado.json": { crea: true, total: 59900 },
};

const soles = (cents) => (Number.isInteger(cents) ? `S/ ${(cents / 100).toFixed(2)}` : String(cents));

// Compara la respuesta de createOrder con lo esperado. Devuelve null si coincide, o una frase con la diferencia.
function juzgar(esperado, respuesta, catalog) {
  if (esperado.crea) {
    if (respuesta.error) return `lo rechazó (${respuesta.error}); debía crearlo`;
    const o = respuesta.order ?? {};
    if (o.status !== "creado") return `estado ${JSON.stringify(o.status)}; debía ser "creado"`;
    if (o.total !== esperado.total) return `cobra ${soles(o.total)}; debía cobrar ${soles(esperado.total)}`;
    for (const line of o.lines ?? []) {
      const product = catalog.find((p) => p.id === line.productId);
      if (!product || line.unitPrice !== product.price) {
        return `la línea del producto ${line.productId} guarda ${soles(line.unitPrice)}, no el precio del catálogo`;
      }
    }
    return null;
  }
  if (!respuesta.error) return `lo creó (cobra ${soles(respuesta.order?.total)}); debía rechazarlo`;
  const got = (respuesta.errors ?? []).map((e) => `${e.field}:${e.code}`);
  if (got.length === 0) return `lanzó «${respuesta.error}» sin la lista de errores; debía rechazarlo con ${esperado.errores.join(", ")}`;
  const missing = esperado.errores.filter((e) => !got.includes(e));
  if (missing.length > 0) return `lo rechazó con ${got.join(", ")}; faltan ${missing.join(", ")}`;
  return null;
}

function runTests(origen) {
  const vitest = path.join(root, "node_modules", "vitest", "vitest.mjs");
  if (!fs.existsSync(vitest)) return { error: "falta node_modules: ejecuta npm install" };
  const out = path.join(os.tmpdir(), `compuerta-${process.pid}-${Date.now()}.json`);
  const proc = spawnSync(process.execPath, [vitest, "run", "--mode", origen, "--reporter=json", `--outputFile=${out}`], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, SHOP_SOURCE: origen },
  });
  try {
    const report = JSON.parse(fs.readFileSync(out, "utf8"));
    const failing = report.testResults.flatMap((file) =>
      file.assertionResults.filter((t) => t.status !== "passed").map((t) => [...t.ancestorTitles, t.title].join(" > "))
    );
    return { total: report.numTotalTests, passed: report.numPassedTests, failed: report.numTotalTests - report.numPassedTests, failing };
  } catch {
    return { error: `Vitest no dio resultados (código ${proc.status}): ${(proc.stderr || proc.stdout).trim().split("\n")[0]}` };
  } finally {
    fs.rmSync(out, { force: true });
  }
}

async function replay(origen) {
  const { createOrder } = await import(pathToFileURL(path.join(root, FOLDERS[origen], "createOrder.js")).href);
  const { PRODUCTS } = await import(pathToFileURL(path.join(root, "src/data/products.js")).href);
  const results = [];
  for (const [file, esperado] of Object.entries(ESPERADO)) {
    const payload = JSON.parse(fs.readFileSync(path.join(root, "pedidos", file), "utf8"));
    let respuesta;
    try {
      respuesta = { order: await createOrder(payload, structuredClone(PRODUCTS)) };
    } catch (err) {
      respuesta = { error: err?.message ?? String(err), errors: Array.isArray(err?.errors) ? err.errors : null };
    }
    const diferencia = juzgar(esperado, respuesta, PRODUCTS);
    results.push({
      file: `pedidos/${file}`,
      expected: esperado.crea ? `crear, cobra ${soles(esperado.total)}` : `rechazar: ${esperado.errores.join(", ")}`,
      ok: diferencia === null,
      ...(diferencia ? { diferencia } : {}),
    });
  }
  return results;
}

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const flag = args.indexOf("--origen");
const origen = flag >= 0 ? args[flag + 1] : (process.env.SHOP_SOURCE ?? "team");

let verdict = "no_disponible";
let reason = null;
let tests = { total: 0, passed: 0, failed: 0, failing: [] };
let pedidos = [];

if (!FOLDERS[origen]) {
  reason = `Origen desconocido: "${origen}". Usa team, ai o solutions.`;
} else if (!fs.existsSync(path.join(root, FOLDERS[origen]))) {
  reason = `El origen "${origen}" no está disponible en esta copia (falta ${FOLDERS[origen]}/).`;
} else {
  const run = runTests(origen);
  if (run.error) {
    reason = run.error;
  } else {
    tests = run;
    pedidos = await replay(origen);
    const okPedidos = pedidos.every((p) => p.ok);
    verdict = tests.total > 0 && tests.failed === 0 && okPedidos ? "aceptar" : "rechazar";
  }
}
const code = { aceptar: 0, rechazar: 1, no_disponible: 2 }[verdict];

if (asJson) {
  console.log(JSON.stringify({ origen, tests, pedidos, verdict, exit_code: code, ...(reason ? { reason } : {}) }, null, 2));
} else {
  console.log(`Compuerta: ${NAMES[origen] ?? origen} (origen ${origen})`);
  if (reason) {
    console.log(`  ${reason}`);
  } else {
    console.log(`  pruebas     pasan ${String(tests.passed).padStart(3)}   fallan ${String(tests.failed).padStart(3)}`);
    console.log(`  pedidos     ${pedidos.filter((p) => p.ok).length} de ${pedidos.length} como se esperaba`);
    for (const p of pedidos.filter((x) => !x.ok)) console.log(`              ${path.basename(p.file)}: ${p.diferencia}`);
  }
  console.log(`  veredicto   ${verdict.toUpperCase().replace("_", " ")} (código de salida ${code})`);
}
process.exitCode = code;
