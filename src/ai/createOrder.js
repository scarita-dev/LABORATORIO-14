import { validateOrder } from "./validateOrder.js";
import { orderTotal } from "./orderTotal.js";

let counter = 0;

export async function createOrder(payload, catalog) {
  const errors = validateOrder(payload, catalog);
  if (errors.length > 0) {
    throw Object.assign(new Error("Pedido inválido"), { errors });
  }

  const { subtotal, shipping, total } = orderTotal(payload.lines, catalog);

  const lines = payload.lines.map((line) => {
    const product = catalog.find((p) => p.id === line.productId);
    return { productId: line.productId, name: product.name, qty: line.qty, unitPrice: product.price };
  });

  counter += 1;

  return {
    id: `PED-${String(counter).padStart(4, "0")}`,
    status: "creado",
    customer: { ...payload.customer },
    payment: { ...payload.payment },
    lines,
    subtotal,
    shipping,
    total,
  };
}
