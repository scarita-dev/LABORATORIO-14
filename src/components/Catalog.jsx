import { useState } from "react";
import { filterProducts } from "@shop/filterProducts.js";
import { CATEGORIES } from "../data/products.js";
import { formatPrice } from "../lib/money.js";

// Ya escrito: el catálogo con sus filtros. Usa filterProducts (tu parte 1).
export default function Catalog({ products, onAdd, onOpen }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [maxSoles, setMaxSoles] = useState("");

  const maxPrice = maxSoles === "" ? null : Math.round(Number(maxSoles) * 100);
  const visible = filterProducts(products, { query, category, maxPrice });

  return (
    <section aria-label="Catálogo">
      <form className="filters" onSubmit={(e) => e.preventDefault()}>
        <label>
          Buscar
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label>
          Categoría
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">Todas</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label>
          Precio máximo (S/)
          <input type="number" min="0" value={maxSoles} onChange={(e) => setMaxSoles(e.target.value)} />
        </label>
      </form>

      <p aria-live="polite">{visible.length === 1 ? "1 producto" : `${visible.length} productos`}</p>
      {visible.length === 0 ? (
        <p className="empty">Sin resultados. Prueba con otro filtro.</p>
      ) : (
        <ul className="grid">
          {visible.map((p) => (
            <li key={p.id} className="card">
              <h3>{p.name}</h3>
              <p className="muted">{p.category}</p>
              <p className="price">{formatPrice(p.price)}</p>
              <div className="row">
                <button type="button" aria-label={`Ver detalle de ${p.name}`} onClick={() => onOpen(p.id)}>
                  Ver detalle
                </button>
                <button type="button" className="primary" aria-label={`Agregar ${p.name}`} onClick={() => onAdd(p)}>
                  Agregar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
