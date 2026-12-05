import { FREE_SHIPPING_FROM, SHIPPING_COST, orderTotal } from "@shop/orderTotal.js";
import { CATALOG } from "./fixtures";

describe("orderTotal · el total lo calcula el servidor con el catálogo", () => {
  it("las constantes son las del negocio", () => {
    expect(SHIPPING_COST).toBe(1000);
    expect(FREE_SHIPPING_FROM).toBe(20000);
  });

  it("subtotal = precio del catálogo x cantidad, y suma el envío", () => {
    expect(orderTotal([{ productId: 3, qty: 2 }], CATALOG)).toEqual({ subtotal: 11800, shipping: 1000, total: 12800 });
  });

  it("suma varias líneas", () => {
    expect(
      orderTotal(
        [
          { productId: 3, qty: 1 },
          { productId: 7, qty: 2 },
        ],
        CATALOG
      )
    ).toEqual({ subtotal: 20900, shipping: 0, total: 20900 });
  });

  it("el envío es gratis justo en S/ 200.00 (el límite es inclusive)", () => {
    expect(orderTotal([{ productId: 4, qty: 2 }], CATALOG)).toEqual({ subtotal: 20000, shipping: 0, total: 20000 });
  });

  it("un céntimo por debajo del límite todavía paga envío", () => {
    const catalog = [{ id: 99, name: "Prueba", price: 19999, stock: 5 }];
    expect(orderTotal([{ productId: 99, qty: 1 }], catalog)).toEqual({ subtotal: 19999, shipping: 1000, total: 20999 });
  });

  it("un carrito vacío no paga envío", () => {
    expect(orderTotal([], CATALOG)).toEqual({ subtotal: 0, shipping: 0, total: 0 });
  });

  it("ignora el precio que manda el navegador", () => {
    expect(orderTotal([{ productId: 5, qty: 1, price: 1 }], CATALOG)).toEqual({
      subtotal: 59900,
      shipping: 0,
      total: 59900,
    });
  });

  it("un producto que no existe lanza un error", () => {
    expect(() => orderTotal([{ productId: 42, qty: 1 }], CATALOG)).toThrow(/Producto desconocido: 42/);
  });

  it("todo es entero: no hay céntimos torcidos", () => {
    const { subtotal, total } = orderTotal([{ productId: 7, qty: 3 }], CATALOG);
    expect(Number.isInteger(subtotal)).toBe(true);
    expect(total).toBe(22500);
  });
});
