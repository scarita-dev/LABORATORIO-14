import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Catalog from "../components/Catalog";
import { CATALOG } from "./fixtures";

// Catalog YA está escrito: usa tu filterProducts.
function renderCatalog() {
  const onAdd = vi.fn();
  const onOpen = vi.fn();
  render(<Catalog products={CATALOG} onAdd={onAdd} onOpen={onOpen} />);
  return { onAdd, onOpen };
}
const cards = () => screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);

describe("Catalog · el catálogo con sus filtros", () => {
  it("muestra los ocho productos al empezar", () => {
    renderCatalog();
    expect(cards()).toHaveLength(8);
    expect(screen.getByText("8 productos")).toBeInTheDocument();
  });

  it("buscar por texto reduce la lista", async () => {
    const user = userEvent.setup();
    renderCatalog();
    await user.type(screen.getByLabelText("Buscar"), "monitor");
    expect(cards()).toEqual(["Monitor 24 pulgadas", "Monitor 27 pulgadas curvo"]);
  });

  it("elegir una categoría filtra", async () => {
    const user = userEvent.setup();
    renderCatalog();
    await user.selectOptions(screen.getByLabelText("Categoría"), "Audio");
    expect(cards()).toEqual(["Audífonos con micrófono", "Parlante portátil"]);
  });

  it("el texto y la categoría se combinan", async () => {
    const user = userEvent.setup();
    renderCatalog();
    await user.type(screen.getByLabelText("Buscar"), "mouse");
    await user.selectOptions(screen.getByLabelText("Categoría"), "Ratones");
    expect(cards()).toEqual(["Mouse inalámbrico M3", "Mouse gamer G502"]);
  });

  it("el precio máximo se escribe en soles", async () => {
    const user = userEvent.setup();
    renderCatalog();
    await user.type(screen.getByLabelText("Precio máximo (S/)"), "75");
    expect(cards()).toEqual(["Mouse inalámbrico M3", "Audífonos con micrófono"]);
  });

  it("sin coincidencias muestra el aviso", async () => {
    const user = userEvent.setup();
    renderCatalog();
    await user.type(screen.getByLabelText("Buscar"), "impresora");
    expect(screen.getByText(/Sin resultados/)).toBeInTheDocument();
  });

  it("agregar y ver detalle avisan al padre", async () => {
    const user = userEvent.setup();
    const { onAdd, onOpen } = renderCatalog();
    await user.click(screen.getByRole("button", { name: "Agregar Parlante portátil" }));
    await user.click(screen.getByRole("button", { name: "Ver detalle de Parlante portátil" }));
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ id: 8 }));
    expect(onOpen).toHaveBeenCalledWith(8);
  });
});
