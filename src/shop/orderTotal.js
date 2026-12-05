export const SHIPPING_COST = 1000; // S/ 10.00
export const FREE_SHIPPING_FROM = 20000; // envío gratis desde S/ 200.00, inclusive

// Server-side order total. All money is integer cents.
// The unit price always comes from the catalog; the browser-provided `price` is never used.
export function orderTotal(lines, catalog) {
  const items = Array.isArray(lines) ? lines : [];
  const subtotal = items.reduce((sum, line) => {
    const product = catalog.find((item) => item.id === line.productId);
    if (!product) throw new Error(`Producto desconocido: ${line.productId}`);
    return sum + product.price * line.qty;
  }, 0);

  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_COST;
  return { subtotal, shipping, total: subtotal + shipping };
}
