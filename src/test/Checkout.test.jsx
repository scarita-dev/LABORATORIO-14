import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Checkout from "../components/Checkout";
import { CART_LINES, CATALOG, CUSTOMER, deferred } from "./fixtures";

// Checkout YA está escrito: estas pruebas comprueban que funciona cuando tu useCheckout funciona.
const CREATED = {
  id: "PED-0007",
  status: "creado",
  total: 12800,
  lines: [{ productId: 3, name: "Mouse inalámbrico M3", qty: 2, unitPrice: 5900 }],
};

function renderCheckout(placeOrder = vi.fn(async () => CREATED), lines = CART_LINES) {
  const onPlaced = vi.fn();
  render(<Checkout lines={lines} catalog={CATALOG} placeOrder={placeOrder} onPlaced={onPlaced} />);
  return { placeOrder, onPlaced };
}

async function fillDatos(user, customer = CUSTOMER) {
  await user.type(screen.getByLabelText("Nombre"), customer.name);
  await user.type(screen.getByLabelText("Correo"), customer.email);
  await user.type(screen.getByLabelText("Teléfono"), customer.phone);
  await user.type(screen.getByLabelText("Dirección"), customer.address);
}
const cont = (user) => user.click(screen.getByRole("button", { name: "Continuar" }));

describe("Checkout · el recorrido de la persona", () => {
  it("con el carrito vacío avisa y no muestra el formulario", () => {
    renderCheckout(undefined, []);
    expect(screen.getByText("Tu carrito está vacío.")).toBeInTheDocument();
  });

  it("muestra los errores del paso y no avanza", async () => {
    const user = userEvent.setup();
    renderCheckout();
    await user.type(screen.getByLabelText("Correo"), "ana");
    await cont(user);
    expect(screen.getByText("El correo no es válido.")).toBeInTheDocument();
    expect(screen.getByLabelText("Nombre")).toBeInTheDocument();
  });

  it("Atrás conserva lo que se escribió", async () => {
    const user = userEvent.setup();
    renderCheckout();
    await fillDatos(user);
    await cont(user);
    await user.click(screen.getByRole("button", { name: "Atrás" }));
    expect(screen.getByLabelText("Nombre")).toHaveValue("Ana Torres");
    expect(screen.getByLabelText("Correo")).toHaveValue("ana@example.com");
  });

  it("recorre los tres pasos, paga y muestra el pedido creado", async () => {
    const user = userEvent.setup();
    const { placeOrder, onPlaced } = renderCheckout();
    await fillDatos(user);
    await cont(user);
    await user.selectOptions(screen.getByLabelText("Medio de pago"), "yape");
    await cont(user);
    expect(screen.getByText(/Ana Torres/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pagar" }));
    expect(await screen.findByText("Pedido PED-0007 creado")).toBeInTheDocument();
    expect(placeOrder).toHaveBeenCalledWith(
      expect.objectContaining({ customer: CUSTOMER, payment: { method: "yape" } })
    );
    expect(onPlaced).toHaveBeenCalledWith(CREATED);
  });

  it("mientras paga, el botón queda deshabilitado", async () => {
    const user = userEvent.setup();
    const pending = deferred();
    renderCheckout(vi.fn(() => pending.promise));
    await fillDatos(user);
    await cont(user);
    await cont(user);
    await user.click(screen.getByRole("button", { name: "Pagar" }));
    expect(screen.getByRole("button", { name: "Pagando..." })).toBeDisabled();
    await act(async () => pending.resolve(CREATED));
  });

  it("un doble clic en Pagar envía un solo pedido", async () => {
    const user = userEvent.setup();
    const pending = deferred();
    const { placeOrder } = renderCheckout(vi.fn(() => pending.promise));
    await fillDatos(user);
    await cont(user);
    await cont(user);
    await user.dblClick(screen.getByRole("button", { name: "Pagar" }));
    expect(placeOrder).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve(CREATED));
  });

  it("si el servidor rechaza el pedido, lo dice y deja reintentar", async () => {
    const user = userEvent.setup();
    const failure = Object.assign(new Error("Pedido inválido"), { errors: [{ field: "lines[0]", code: "stock" }] });
    renderCheckout(vi.fn(async () => Promise.reject(failure)));
    await fillDatos(user);
    await cont(user);
    await cont(user);
    await user.click(screen.getByRole("button", { name: "Pagar" }));
    expect(await screen.findByText(/No se pudo crear el pedido: Pedido inválido \(stock\)/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pagar" })).toBeEnabled();
  });
});
