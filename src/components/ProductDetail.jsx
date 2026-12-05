import { formatPrice } from "../lib/money.js";

// Ya escrito: el detalle de un producto.
export default function ProductDetail({ product, onAdd, onBack }) {
  if (!product) return <p>Ese producto no existe.</p>;
  return (
    <article aria-label={`Detalle de ${product.name}`} className="detail">
      <button type="button" onClick={onBack}>
        Volver al catálogo
      </button>
      <h2>{product.name}</h2>
      <p className="muted">{product.category}</p>
      <p>{product.description}</p>
      <p className="price">{formatPrice(product.price)}</p>
      <p className="muted">{product.stock === 1 ? "Queda 1 unidad" : `${product.stock} unidades disponibles`}</p>
      <button type="button" className="primary" onClick={() => onAdd(product)}>
        Agregar al carrito
      </button>
    </article>
  );
}
