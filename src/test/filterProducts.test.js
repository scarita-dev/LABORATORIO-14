import { filterProducts } from "@shop/filterProducts.js";
import { CATALOG } from "./fixtures";

const names = (list) => list.map((p) => p.name);

describe("filterProducts · una búsqueda, una categoría y un precio máximo", () => {
  it("sin filtros devuelve todos los productos en su orden", () => {
    expect(filterProducts(CATALOG, {})).toHaveLength(8);
    expect(filterProducts(CATALOG)[0].id).toBe(1);
  });

  it("busca en el nombre sin distinguir mayúsculas", () => {
    expect(names(filterProducts(CATALOG, { query: "MOUSE" }))).toEqual(["Mouse inalámbrico M3", "Mouse gamer G502"]);
  });

  it("ignora los espacios al borde de la búsqueda", () => {
    expect(names(filterProducts(CATALOG, { query: "  parlante " }))).toEqual(["Parlante portátil"]);
  });

  it("filtra por categoría", () => {
    expect(names(filterProducts(CATALOG, { category: "Audio" }))).toEqual(["Audífonos con micrófono", "Parlante portátil"]);
  });

  it("la categoría 'all' no filtra", () => {
    expect(filterProducts(CATALOG, { category: "all" })).toHaveLength(8);
  });

  it("el precio máximo es inclusive y está en céntimos", () => {
    expect(names(filterProducts(CATALOG, { maxPrice: 7500 }))).toEqual([
      "Mouse inalámbrico M3",
      "Audífonos con micrófono",
    ]);
  });

  it("combina búsqueda y categoría: el producto debe cumplir las dos", () => {
    expect(names(filterProducts(CATALOG, { query: "mouse", category: "Ratones" }))).toEqual([
      "Mouse inalámbrico M3",
      "Mouse gamer G502",
    ]);
    expect(filterProducts(CATALOG, { query: "mouse", category: "Teclados" })).toEqual([]);
  });

  it("combina los tres filtros", () => {
    expect(names(filterProducts(CATALOG, { query: "mouse", category: "Ratones", maxPrice: 6000 }))).toEqual([
      "Mouse inalámbrico M3",
    ]);
  });

  it("sin coincidencias devuelve un arreglo vacío", () => {
    expect(filterProducts(CATALOG, { query: "impresora" })).toEqual([]);
  });

  it("no muta el arreglo original", () => {
    const copy = [...CATALOG];
    filterProducts(CATALOG, { query: "mouse", category: "Ratones" });
    expect(CATALOG).toEqual(copy);
  });
});
