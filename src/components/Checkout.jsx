import { useEffect } from "react";
import { orderTotal } from "@shop/orderTotal.js";
import { useCheckout } from "@shop/useCheckout.js";
import { formatPrice } from "../lib/money.js";

// Ya escrito: las pantallas del checkout por pasos. Todo el estado y las reglas viven en useCheckout (tu parte 5);
// aquí solo se dibuja. Fíjate en el botón Pagar: está deshabilitado mientras se envía, pero eso es comodidad,
// no seguridad: lo que impide el doble envío tiene que estar en el hook.
const MESSAGES = {
  nombre: "Escribe tu nombre (mínimo 3 letras).",
  email: "El correo no es válido.",
  telefono: "El teléfono tiene 9 dígitos y empieza con 9.",
  direccion: "Escribe la dirección de entrega.",
  pago: "Elige un medio de pago.",
  vacio: "El pedido no tiene productos.",
  producto: "Hay un producto que ya no existe.",
  cantidad: "Hay una cantidad que no es válida.",
  stock: "No hay existencias suficientes para una de las líneas.",
};

const STEP_LABELS = { datos: "1. Datos", pago: "2. Pago", resumen: "3. Resumen" };

function Field({ label, name, form, errors, onChange, type = "text" }) {
  const code = errors[name];
  return (
    <div className="field">
      <label>
        {label}
        <input type={type} value={form[name]} onChange={(e) => onChange(name, e.target.value)} />
      </label>
      {code && <span role="alert">{MESSAGES[code]}</span>}
    </div>
  );
}

export default function Checkout({ lines, catalog, placeOrder, onPlaced }) {
  const c = useCheckout({ lines, catalog, createOrder: placeOrder });

  useEffect(() => {
    if (c.order) onPlaced?.(c.order);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.order]);

  if (c.step === "confirmado") {
    return (
      <section aria-label="Pedido confirmado">
        <h2>Pedido {c.order.id} creado</h2>
        <p>
          Total cobrado: <strong>{formatPrice(c.order.total)}</strong>
        </p>
        <ul>
          {c.order.lines.map((l) => (
            <li key={l.productId}>
              {l.qty} x {l.name} ({formatPrice(l.unitPrice)})
            </li>
          ))}
        </ul>
      </section>
    );
  }
  if (lines.length === 0) return <p className="empty">Tu carrito está vacío.</p>;

  return (
    <section aria-label="Checkout">
      <ol className="steps" aria-label="Pasos">
        {Object.entries(STEP_LABELS).map(([id, label]) => (
          <li key={id} aria-current={c.step === id ? "step" : undefined}>
            {label}
          </li>
        ))}
      </ol>

      {c.step === "datos" && (
        <div>
          <Field label="Nombre" name="name" form={c.form} errors={c.errors} onChange={c.setField} />
          <Field label="Correo" name="email" form={c.form} errors={c.errors} onChange={c.setField} type="email" />
          <Field label="Teléfono" name="phone" form={c.form} errors={c.errors} onChange={c.setField} />
          <Field label="Dirección" name="address" form={c.form} errors={c.errors} onChange={c.setField} />
          <button type="button" className="primary" onClick={c.next}>
            Continuar
          </button>
        </div>
      )}

      {c.step === "pago" && (
        <div>
          <div className="field">
            <label>
              Medio de pago
              <select value={c.form.method} onChange={(e) => c.setField("method", e.target.value)}>
                <option value="card">Tarjeta</option>
                <option value="yape">Yape</option>
              </select>
            </label>
            {c.errors.payment && <span role="alert">{MESSAGES[c.errors.payment]}</span>}
          </div>
          <div className="row">
            <button type="button" onClick={c.back}>
              Atrás
            </button>
            <button type="button" className="primary" onClick={c.next}>
              Continuar
            </button>
          </div>
        </div>
      )}

      {c.step === "resumen" && (
        <div>
          <p>
            <strong>{c.form.name}</strong> · {c.form.email} · {c.form.phone}
          </p>
          <p>
            Envío a {c.form.address} · Pago con {c.form.method === "yape" ? "Yape" : "tarjeta"}
          </p>
          <p>Total provisional: {formatPrice(orderTotal(lines, catalog).total)}</p>
          {c.error && (
            <p role="alert" className="error">
              No se pudo crear el pedido: {c.error.message}
              {c.error.errors ? ` (${c.error.errors.map((e) => e.code).join(", ")})` : ""}
            </p>
          )}
          <div className="row">
            <button type="button" onClick={c.back} disabled={c.submitting}>
              Atrás
            </button>
            <button type="button" className="primary" onClick={c.submit} disabled={c.submitting}>
              {c.submitting ? "Pagando..." : "Pagar"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
