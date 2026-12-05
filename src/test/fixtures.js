import { PRODUCTS } from "../data/products.js";

export const CATALOG = PRODUCTS;

// Datos de una persona que escribe bien todo el formulario.
export const CUSTOMER = {
  name: "Ana Torres",
  email: "ana@example.com",
  phone: "987654321",
  address: "Av. Cayma 123, Arequipa",
};

// Un pedido válido: 2 x Mouse inalámbrico M3 (id 3, S/ 59.00): subtotal 11800, envío 1000, total 12800.
export function makeOrder(overrides = {}) {
  return {
    customer: { ...CUSTOMER },
    lines: [{ productId: 3, qty: 2, price: 5900 }],
    payment: { method: "yape" },
    ...overrides,
  };
}

// Las líneas del carrito (con el precio que vio el navegador).
export const CART_LINES = [{ productId: 3, qty: 2, price: 5900 }];

// Una promesa que la prueba resuelve o rechaza cuando quiere.
export function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

export const CREATED = { id: "PED-0001", status: "creado", total: 12800, lines: [] };
