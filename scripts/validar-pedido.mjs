#!/usr/bin/env node
// Validador de pedidos SIN pantalla: lee un pedido en JSON y le aplica validateOrder y orderTotal, las mismas
// funciones que usa el servidor. Pensado para una persona, un script de CI o un agente de IA que revisa pedidos.
//
//   node scripts/validar-pedido.mjs pedidos/ok.json
//   node scripts/validar-pedido.mjs pedidos/email-malo.json --json
//   node scripts/validar-pedido.mjs pedidos/ok.json --origen ai      (team | ai | solutions)
//
// Código de salida: 0 pedido válido, 1 pedido inválido, 2 no se pudo decidir (uso incorrecto, archivo ilegible o error
// interno al calcular el total: por ejemplo, la validación dejó pasar un producto que no existe).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FOLDERS = { team: "src/shop", ai: "src/ai", solutions: "teacher/solutions" };

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const flag = args.indexOf("--origen");
const origen = flag >= 0 ? args[flag + 1] : (process.env.SHOP_SOURCE ?? "team");
const file = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--origen");

function fail(message, code = 2) {
  console.error(message);
  process.exit(code);
}

if (!file) fail("Uso: node scripts/validar-pedido.mjs <pedido.json> [--json] [--origen team|ai|solutions]");
if (!FOLDERS[origen]) fail(`Origen desconocido: "${origen}". Usa team, ai o solutions.`);

let order;
try {
  order = JSON.parse(fs.readFileSync(path.resolve(root, file), "utf8"));
} catch (err) {
  fail(`No se pudo leer ${file}: ${err.message}`);
}

const folder = path.join(root, FOLDERS[origen]);
if (!fs.existsSync(folder)) fail(`El origen "${origen}" no está disponible en esta copia (falta ${FOLDERS[origen]}/).`);
const { validateOrder } = await import(pathToFileURL(path.join(folder, "validateOrder.js")).href);
const { orderTotal } = await import(pathToFileURL(path.join(folder, "orderTotal.js")).href);
const { PRODUCTS } = await import(pathToFileURL(path.join(root, "src/data/products.js")).href);
const { formatPrice } = await import(pathToFileURL(path.join(root, "src/lib/money.js")).href);

const errors = validateOrder(order, PRODUCTS);
const valid = errors.length === 0;
let totals = null;
try {
  totals = valid ? orderTotal(order.lines, PRODUCTS) : null;
} catch (err) {
  // validateOrder dejó pasar algo que orderTotal no puede calcular: es un fallo del validador, no del pedido.
  fail(`Error interno al calcular el total: ${err.message}`);
}

if (asJson) {
  console.log(JSON.stringify({ valid, errors, totals }, null, 2));
} else if (valid) {
  console.log(`OK pedido válido: ${order.lines.length} línea(s), total ${formatPrice(totals.total)} (envío ${formatPrice(totals.shipping)})`);
} else {
  console.log(`ERROR pedido inválido: ${errors.length} problema(s)`);
  for (const e of errors) console.log(`  - ${e.field}: ${e.code}`);
}
process.exit(valid ? 0 : 1);
