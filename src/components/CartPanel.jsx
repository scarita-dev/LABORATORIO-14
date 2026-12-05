import { orderTotal } from "@shop/orderTotal.js";
import { formatPrice } from "../lib/money.js";

// Ya escrito: el carrito. Su total es PROVISIONAL (lo calcula el navegador con orderTotal); el que cuenta lo
// calcula el servidor al crear el pedido.
export default function CartPanel({ lines, catalog, onQty, onRemove, onCheckout }) {
  if (lines.length === 0) return <p className="empty">Tu carrito está vacío.</p>;
  const totals = orderTotal(lines, catalog);
  return (
    <section aria-label="Carrito">
      <ul className="lines">
        {lines.map((l) => {
          const product = catalog.find((p) => p.id === l.productId);
          return (
            <li key={l.productId}>
              <span>{product?.name ?? `Producto ${l.productId}`}</span>
              <input
                type="number"
                min="1"
                aria-label={`Cantidad de ${product?.name}`}
                value={l.qty}
                onChange={(e) => onQty(l.productId, Number(e.target.value))}
              />
              <button type="button" aria-label={`Quitar ${product?.name}`} onClick={() => onRemove(l.productId)}>
                Quitar
              </button>
            </li>
          );
        })}
      </ul>
      <dl className="totals">
        <dt>Subtotal</dt>
        <dd>{formatPrice(totals.subtotal)}</dd>
        <dt>Envío</dt>
        <dd>{totals.shipping === 0 ? "Gratis" : formatPrice(totals.shipping)}</dd>
        <dt>Total provisional</dt>
        <dd>{formatPrice(totals.total)}</dd>
      </dl>
      <p className="muted">El servidor confirma el total al pagar.</p>
      <button type="button" className="primary" onClick={onCheckout}>
        Ir al pago
      </button>
    </section>
  );
}
