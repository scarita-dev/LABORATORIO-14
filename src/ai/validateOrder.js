const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^9\d{8}$/;

export const PAYMENT_METHODS = ["card", "yape"];

export function validateOrder(order, catalog) {
  const errors = [];
  const customer = order?.customer ?? {};

  if (typeof customer.name !== "string" || customer.name.trim().length < 3) {
    errors.push({ field: "name", code: "nombre" });
  }
  if (typeof customer.email !== "string" || !EMAIL.test(customer.email.trim())) {
    errors.push({ field: "email", code: "email" });
  }
  if (typeof customer.phone !== "string" || !PHONE.test(customer.phone.trim())) {
    errors.push({ field: "phone", code: "telefono" });
  }
  if (typeof customer.address !== "string" || customer.address.trim().length < 5) {
    errors.push({ field: "address", code: "direccion" });
  }

  const lines = Array.isArray(order?.lines) ? order.lines : [];
  if (lines.length === 0) {
    errors.push({ field: "lines", code: "vacio" });
  } else {
    lines.forEach((line, index) => {
      const product = catalog.find((item) => item.id === line?.productId);
      if (!product) {
        errors.push({ field: `lines[${index}]`, code: "producto" });
        return;
      }
      if (!Number.isInteger(line.qty) || line.qty < 1) {
        errors.push({ field: `lines[${index}]`, code: "cantidad" });
        return;
      }
      if (line.qty > product.stock) {
        errors.push({ field: `lines[${index}]`, code: "stock" });
      }
    });
  }

  if (!PAYMENT_METHODS.includes(order?.payment?.method)) {
    errors.push({ field: "payment", code: "pago" });
  }
  return errors;
}
