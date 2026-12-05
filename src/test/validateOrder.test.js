import { validateOrder } from "@shop/validateOrder.js";
import { CATALOG, CUSTOMER, makeOrder } from "./fixtures";

const withCustomer = (patch) => makeOrder({ customer: { ...CUSTOMER, ...patch } });
const withLine = (line) => makeOrder({ lines: [{ productId: 3, qty: 1, ...line }] });

describe("validateOrder · el servidor valida el pedido completo", () => {
  it("un pedido correcto no tiene errores", () => {
    expect(validateOrder(makeOrder(), CATALOG)).toEqual([]);
  });

  it("el nombre necesita al menos 3 letras", () => {
    expect(validateOrder(withCustomer({ name: " A " }), CATALOG)).toEqual([{ field: "name", code: "nombre" }]);
  });

  it.each(["ana", "ana@", "ana@correo", "ana torres@correo.com", "@correo.com"])("rechaza el correo %s", (email) => {
    expect(validateOrder(withCustomer({ email }), CATALOG)).toEqual([{ field: "email", code: "email" }]);
  });

  it.each(["87654321", "187654321", "9876543210", "98765432a", ""])("rechaza el teléfono %s", (phone) => {
    expect(validateOrder(withCustomer({ phone }), CATALOG)).toEqual([{ field: "phone", code: "telefono" }]);
  });

  it("la dirección necesita al menos 5 caracteres", () => {
    expect(validateOrder(withCustomer({ address: "Av." }), CATALOG)).toEqual([{ field: "address", code: "direccion" }]);
  });

  it("un dato que no es texto cuenta como inválido y no revienta", () => {
    const errors = validateOrder(withCustomer({ name: null, email: 5 }), CATALOG);
    expect(errors.map((e) => e.field)).toEqual(["name", "email"]);
  });

  it("un pedido sin líneas es inválido", () => {
    expect(validateOrder(makeOrder({ lines: [] }), CATALOG)).toEqual([{ field: "lines", code: "vacio" }]);
  });

  it("un producto que no existe en el catálogo es inválido", () => {
    expect(validateOrder(withLine({ productId: 42 }), CATALOG)).toEqual([{ field: "lines[0]", code: "producto" }]);
  });

  it.each([0, -2, 1.5, "2", null])("rechaza la cantidad %s", (qty) => {
    expect(validateOrder(withLine({ qty }), CATALOG)).toEqual([{ field: "lines[0]", code: "cantidad" }]);
  });

  it("rechaza una cantidad mayor que las existencias", () => {
    // El Parlante portátil (id 8) tiene 1 unidad.
    expect(validateOrder(withLine({ productId: 8, qty: 2 }), CATALOG)).toEqual([{ field: "lines[0]", code: "stock" }]);
    expect(validateOrder(withLine({ productId: 8, qty: 1 }), CATALOG)).toEqual([]);
  });

  it("indica en qué línea está el problema", () => {
    const order = makeOrder({
      lines: [
        { productId: 3, qty: 1 },
        { productId: 4, qty: 9 },
      ],
    });
    expect(validateOrder(order, CATALOG)).toEqual([{ field: "lines[1]", code: "stock" }]);
  });

  it("rechaza un medio de pago que no existe", () => {
    expect(validateOrder(makeOrder({ payment: { method: "efectivo" } }), CATALOG)).toEqual([
      { field: "payment", code: "pago" },
    ]);
    expect(validateOrder(makeOrder({ payment: undefined }), CATALOG)).toEqual([{ field: "payment", code: "pago" }]);
  });

  it("devuelve todos los errores a la vez, en el orden del formulario", () => {
    const order = makeOrder({
      customer: { name: "", email: "x", phone: "1", address: "" },
      lines: [],
      payment: { method: "cheque" },
    });
    expect(validateOrder(order, CATALOG).map((e) => e.field)).toEqual([
      "name",
      "email",
      "phone",
      "address",
      "lines",
      "payment",
    ]);
  });
});
