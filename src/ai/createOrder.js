let counter = 0;

export async function createOrder(payload, catalog) {
  // El formulario del checkout ya validó los datos antes de llegar aquí.
  counter += 1;
  const lines = payload.lines.map((line) => {
    const product = catalog.find((p) => p.id === line.productId);
    return { productId: line.productId, name: product?.name, qty: line.qty, unitPrice: line.price ?? product?.price };
  });
  return {
    id: `PED-${String(counter).padStart(4, "0")}`,
    status: "creado",
    customer: { ...payload.customer },
    payment: { method: payload.payment?.method },
    lines,
    subtotal: payload.total,
    shipping: 0,
    total: payload.total,
  };
}
