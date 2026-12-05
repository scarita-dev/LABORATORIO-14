import { act, renderHook } from "@testing-library/react";
import { useCheckout } from "@shop/useCheckout.js";
import { CART_LINES, CATALOG, CREATED, CUSTOMER, deferred } from "./fixtures";

function setup(createOrder = vi.fn(async () => CREATED)) {
  const hook = renderHook(() => useCheckout({ lines: CART_LINES, catalog: CATALOG, createOrder }));
  return { ...hook, createOrder };
}

const fill = (result, customer = CUSTOMER) =>
  act(() => {
    for (const [name, value] of Object.entries(customer)) result.current.setField(name, value);
  });
const next = (result) => act(() => void result.current.next());
const back = (result) => act(() => void result.current.back());

// Llena los datos y avanza hasta el resumen.
function toSummary(result) {
  fill(result);
  next(result);
  next(result);
}

describe("useCheckout · los pasos y lo que se escribe en ellos", () => {
  it("empieza en datos, con el formulario vacío y sin errores", () => {
    const { result } = setup();
    expect(result.current.step).toBe("datos");
    expect(result.current.form).toEqual({ name: "", email: "", phone: "", address: "", method: "card" });
    expect(result.current.errors).toEqual({});
    expect(result.current.submitting).toBe(false);
    expect(result.current.order).toBeNull();
  });

  it("setField cambia un campo y deja los demás", () => {
    const { result } = setup();
    act(() => result.current.setField("name", "Ana Torres"));
    act(() => result.current.setField("email", "ana@example.com"));
    expect(result.current.form).toMatchObject({ name: "Ana Torres", email: "ana@example.com", phone: "" });
  });

  it("next con datos inválidos no avanza y marca cada campo", () => {
    const { result } = setup();
    fill(result, { ...CUSTOMER, email: "ana", phone: "12" });
    next(result);
    expect(result.current.step).toBe("datos");
    expect(result.current.errors).toEqual({ email: "email", phone: "telefono" });
  });

  it("next devuelve false si hay errores y true si avanza", () => {
    const { result } = setup();
    let ok;
    act(() => {
      ok = result.current.next();
    });
    expect(ok).toBe(false);
    fill(result);
    act(() => {
      ok = result.current.next();
    });
    expect(ok).toBe(true);
  });

  it("con los datos bien, pasa a pago y borra los errores", () => {
    const { result } = setup();
    fill(result, { ...CUSTOMER, email: "ana" });
    next(result);
    fill(result, CUSTOMER);
    next(result);
    expect(result.current.step).toBe("pago");
    expect(result.current.errors).toEqual({});
  });

  it("en pago, un medio inexistente no avanza", () => {
    const { result } = setup();
    fill(result);
    next(result);
    act(() => result.current.setField("method", "efectivo"));
    next(result);
    expect(result.current.step).toBe("pago");
    expect(result.current.errors).toEqual({ payment: "pago" });
  });

  it("de pago pasa al resumen", () => {
    const { result } = setup();
    toSummary(result);
    expect(result.current.step).toBe("resumen");
  });

  it("back conserva todo lo que la persona escribió", () => {
    const { result } = setup();
    fill(result);
    next(result);
    back(result);
    expect(result.current.step).toBe("datos");
    expect(result.current.form).toMatchObject(CUSTOMER);
  });

  it("al llegar al resumen, los datos del primer paso siguen ahí", () => {
    const { result } = setup();
    toSummary(result);
    expect(result.current.form).toMatchObject(CUSTOMER);
  });

  it("back desde datos se queda en datos", () => {
    const { result } = setup();
    back(result);
    expect(result.current.step).toBe("datos");
  });

  it("submit antes del resumen no llama al servidor", async () => {
    const { result, createOrder } = setup();
    fill(result);
    await act(async () => void (await result.current.submit()));
    expect(createOrder).not.toHaveBeenCalled();
    expect(result.current.step).toBe("datos");
  });

  it("submit envía al servidor lo escrito en todos los pasos", async () => {
    const { result, createOrder } = setup();
    toSummary(result);
    await act(async () => void (await result.current.submit()));
    expect(createOrder).toHaveBeenCalledTimes(1);
    expect(createOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        customer: CUSTOMER,
        lines: [{ productId: 3, qty: 2, price: 5900 }],
        payment: { method: "card" },
      })
    );
  });

  it("submitting es true mientras el servidor responde y false al terminar", async () => {
    const pending = deferred();
    const { result } = setup(vi.fn(() => pending.promise));
    toSummary(result);
    let running;
    act(() => {
      running = result.current.submit();
    });
    expect(result.current.submitting).toBe(true);
    await act(async () => {
      pending.resolve(CREATED);
      await running;
    });
    expect(result.current.submitting).toBe(false);
  });

  it("si el servidor responde, guarda el pedido y pasa a confirmado", async () => {
    const { result } = setup();
    toSummary(result);
    await act(async () => void (await result.current.submit()));
    expect(result.current.step).toBe("confirmado");
    expect(result.current.order).toEqual(CREATED);
  });

  it("si el servidor rechaza, guarda el error y se queda en el resumen", async () => {
    const failure = Object.assign(new Error("Pedido inválido"), { errors: [{ field: "email", code: "email" }] });
    const { result } = setup(vi.fn(async () => Promise.reject(failure)));
    toSummary(result);
    await act(async () => void (await result.current.submit()));
    expect(result.current.step).toBe("resumen");
    expect(result.current.error).toBe(failure);
    expect(result.current.submitting).toBe(false);
    expect(result.current.order).toBeNull();
  });

  it("dos submit en el mismo instante envían un solo pedido", async () => {
    const pending = deferred();
    const { result, createOrder } = setup(vi.fn(() => pending.promise));
    toSummary(result);
    await act(async () => {
      // Dos clics antes de que React dibuje de nuevo: ambos ven el mismo estado.
      const first = result.current.submit();
      const second = result.current.submit();
      pending.resolve(CREATED);
      await Promise.all([first, second]);
    });
    expect(createOrder).toHaveBeenCalledTimes(1);
  });

  it("después de un fallo se puede reintentar", async () => {
    const createOrder = vi.fn().mockRejectedValueOnce(new Error("sin red")).mockResolvedValueOnce(CREATED);
    const { result } = setup(createOrder);
    toSummary(result);
    await act(async () => void (await result.current.submit()));
    await act(async () => void (await result.current.submit()));
    expect(createOrder).toHaveBeenCalledTimes(2);
    expect(result.current.step).toBe("confirmado");
    expect(result.current.error).toBeNull();
  });

  it("reset vuelve al principio con el formulario vacío", async () => {
    const { result } = setup();
    toSummary(result);
    await act(async () => void (await result.current.submit()));
    act(() => result.current.reset());
    expect(result.current.step).toBe("datos");
    expect(result.current.form.name).toBe("");
    expect(result.current.order).toBeNull();
  });
});
