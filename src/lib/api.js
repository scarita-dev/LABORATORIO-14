// El «servidor» de la tienda, simulado. En la vida real esto es una vista de Django REST Framework que recibe el
// pedido por POST: aquí se llama a createOrder (la lógica del servidor) tras una espera de 400 ms.
// Lo que importa: el servidor NO confía en lo que mande el navegador (la validación y el total se hacen aquí).
import { createOrder } from "@shop/createOrder.js";
import { PRODUCTS } from "../data/products.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function placeOrder(payload) {
  await wait(400);
  return createOrder(payload, PRODUCTS);
}
