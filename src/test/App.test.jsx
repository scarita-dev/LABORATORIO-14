import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import { CUSTOMER } from "./fixtures";

// App YA está escrita. Es la prueba de humo de toda la tienda: catálogo, detalle, carrito y checkout juntos.
describe("App · la tienda de punta a punta", () => {
  it("el carrito cuenta lo que se agrega, desde el catálogo y desde el detalle", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole("button", { name: "Carrito (0)" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Agregar Mouse inalámbrico M3" }));
    await user.click(screen.getByRole("button", { name: "Ver detalle de Parlante portátil" }));
    await user.click(screen.getByRole("button", { name: "Agregar al carrito" }));
    expect(screen.getByRole("button", { name: "Carrito (2)" })).toBeInTheDocument();
  });

  it("el carrito muestra el total provisional con el envío", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Agregar Mouse inalámbrico M3" }));
    await user.click(screen.getByRole("button", { name: "Carrito (1)" }));
    expect(screen.getByText("S/ 59.00")).toBeInTheDocument();
    expect(screen.getByText("S/ 10.00")).toBeInTheDocument();
    expect(screen.getByText("S/ 69.00")).toBeInTheDocument();
  });

  it("el envío es gratis al pasar de S/ 200", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Agregar Monitor 24 pulgadas" }));
    await user.click(screen.getByRole("button", { name: "Carrito (1)" }));
    expect(screen.getByText("Gratis")).toBeInTheDocument();
  });

  it("compra completa: el servidor crea el pedido y el carrito queda vacío", async () => {
    const user = userEvent.setup();
    const placeOrder = vi.fn(async (payload) => ({
      id: "PED-0001",
      total: 12800,
      lines: [{ productId: 3, name: "Mouse inalámbrico M3", qty: 2, unitPrice: 5900 }],
      payload,
    }));
    render(<App placeOrder={placeOrder} />);
    await user.click(screen.getByRole("button", { name: "Agregar Mouse inalámbrico M3" }));
    await user.click(screen.getByRole("button", { name: "Agregar Mouse inalámbrico M3" }));
    await user.click(screen.getByRole("button", { name: "Carrito (2)" }));
    await user.click(screen.getByRole("button", { name: "Ir al pago" }));
    await user.type(screen.getByLabelText("Nombre"), CUSTOMER.name);
    await user.type(screen.getByLabelText("Correo"), CUSTOMER.email);
    await user.type(screen.getByLabelText("Teléfono"), CUSTOMER.phone);
    await user.type(screen.getByLabelText("Dirección"), CUSTOMER.address);
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    await user.click(screen.getByRole("button", { name: "Pagar" }));
    expect(await screen.findByText("Pedido PED-0001 creado")).toBeInTheDocument();
    expect(placeOrder.mock.calls[0][0].lines).toEqual([{ productId: 3, qty: 2, price: 5900 }]);
    expect(screen.getByRole("button", { name: "Carrito (0)" })).toBeInTheDocument();
  });
});
