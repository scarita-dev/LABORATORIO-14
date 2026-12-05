import { createOrder } from "@shop/createOrder.js";
import { CATALOG, CUSTOMER, makeOrder } from "./fixtures";

// El servidor no se fía del navegador. Estas pruebas le mandan lo que mandaría alguien que NO usa la interfaz.
describe("createOrder · lo que hace el servidor al recibir un pedido", () => {
  it("devuelve una promesa", () => {
    expect(createOrder(makeOrder(), CATALOG)).toBeInstanceOf(Promise);
  });

  it("crea el pedido con id, estado y los datos del cliente", async () => {
    const order = await createOrder(makeOrder(), CATALOG);
    expect(order.id).toMatch(/^PED-\d{4}$/);
    expect(order.status).toBe("creado");
    expect(order.customer).toEqual(CUSTOMER);
    expect(order.payment).toEqual({ method: "yape" });
  });

  it("cada pedido recibe un id distinto", async () => {
    const a = await createOrder(makeOrder(), CATALOG);
    const b = await createOrder(makeOrder(), CATALOG);
    expect(a.id).not.toBe(b.id);
  });

  it("guarda el nombre y el precio del catálogo en cada línea", async () => {
    const order = await createOrder(makeOrder(), CATALOG);
    expect(order.lines).toEqual([{ productId: 3, name: "Mouse inalámbrico M3", qty: 2, unitPrice: 5900 }]);
  });

  it("calcula subtotal, envío y total con el catálogo", async () => {
    const order = await createOrder(makeOrder(), CATALOG);
    expect([order.subtotal, order.shipping, order.total]).toEqual([11800, 1000, 12800]);
  });

  it("ignora el total que manda el navegador", async () => {
    const order = await createOrder({ ...makeOrder(), total: 1 }, CATALOG);
    expect(order.total).toBe(12800);
  });

  it("ignora el precio que manda el navegador en la línea", async () => {
    const order = await createOrder(makeOrder({ lines: [{ productId: 5, qty: 1, price: 1 }] }), CATALOG);
    expect(order.lines[0].unitPrice).toBe(59900);
    expect(order.total).toBe(59900);
  });

  it("rechaza un correo inválido aunque el formulario no lo haya notado", async () => {
    const bad = makeOrder({ customer: { ...CUSTOMER, email: "no-es-correo" } });
    await expect(createOrder(bad, CATALOG)).rejects.toThrow("Pedido inválido");
  });

  it("el error trae la lista de errores de validación", async () => {
    const bad = makeOrder({ customer: { ...CUSTOMER, phone: "123" } });
    await expect(createOrder(bad, CATALOG)).rejects.toMatchObject({ errors: [{ field: "phone", code: "telefono" }] });
  });

  it("rechaza una cantidad mayor que las existencias", async () => {
    const bad = makeOrder({ lines: [{ productId: 8, qty: 5, price: 11000 }] });
    await expect(createOrder(bad, CATALOG)).rejects.toMatchObject({ errors: [{ field: "lines[0]", code: "stock" }] });
  });

  it("rechaza un pedido vacío y un producto inventado", async () => {
    await expect(createOrder(makeOrder({ lines: [] }), CATALOG)).rejects.toThrow("Pedido inválido");
    await expect(createOrder(makeOrder({ lines: [{ productId: 42, qty: 1 }] }), CATALOG)).rejects.toThrow(
      "Pedido inválido"
    );
  });

  it("no modifica el payload recibido", async () => {
    const payload = makeOrder();
    const copy = JSON.parse(JSON.stringify(payload));
    await createOrder(payload, CATALOG);
    expect(payload).toEqual(copy);
  });
});
