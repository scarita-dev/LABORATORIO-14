export const PAYMENT_METHODS = ["card", "yape"];

// Server-side validation of the whole order. Returns every error as { field, code }, in form order.
// Non-text values count as invalid; they never throw.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^9\d{8}$/;

const isText = (value) => typeof value === "string";

export function validateOrder(order, catalog) {
  const errors = [];
  const customer = order?.customer ?? {};

  const name = isText(customer.name) ? customer.name.trim() : "";
  if (name.length < 3) errors.push({ field: "name", code: "nombre" });

  const email = isText(customer.email) ? customer.email : "";
  if (!EMAIL_PATTERN.test(email)) errors.push({ field: "email", code: "email" });

  const phone = isText(customer.phone) ? customer.phone : "";
  if (!PHONE_PATTERN.test(phone)) errors.push({ field: "phone", code: "telefono" });

  const address = isText(customer.address) ? customer.address.trim() : "";
  if (address.length < 5) errors.push({ field: "address", code: "direccion" });

  const lines = Array.isArray(order?.lines) ? order.lines : [];
  if (lines.length === 0) {
    errors.push({ field: "lines", code: "vacio" });
  } else {
    lines.forEach((line, index) => {
      const field = `lines[${index}]`;
      const product = catalog.find((item) => item.id === line?.productId);
      if (!product) {
        errors.push({ field, code: "producto" });
        return;
      }
      const qty = line?.qty;
      if (!Number.isInteger(qty) || qty < 1) {
        errors.push({ field, code: "cantidad" });
        return;
      }
      if (qty > product.stock) errors.push({ field, code: "stock" });
    });
  }

  const method = order?.payment?.method;
  if (!PAYMENT_METHODS.includes(method)) errors.push({ field: "payment", code: "pago" });

  return errors;
}
