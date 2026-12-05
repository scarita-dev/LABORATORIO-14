// Server-side order creation (the simulated Django REST Framework view).
// It re-validates the whole order and recalculates the total from the catalog:
// the browser-provided `total` and line `price` are never trusted.
import { validateOrder } from "./validateOrder.js";
import { orderTotal } from "./orderTotal.js";

let nextOrderNumber = 1;

export async function createOrder(payload, catalog) {
  const errors = validateOrder(payload, catalog);
  if (errors.length > 0) {
    throw Object.assign(new Error("Pedido inválido"), { errors });
  }

  const { subtotal, shipping, total } = orderTotal(payload.lines, catalog);

  const lines = payload.lines.map((line) => {
    const product = catalog.find((item) => item.id === line.productId);
    return { productId: line.productId, name: product.name, qty: line.qty, unitPrice: product.price };
  });

  const id = `PED-${String(nextOrderNumber).padStart(4, "0")}`;
  nextOrderNumber += 1;

  return {
    id,
    status: "creado",
    customer: { ...payload.customer },
    payment: { ...payload.payment },
    lines,
    subtotal,
    shipping,
    total,
  };
}
