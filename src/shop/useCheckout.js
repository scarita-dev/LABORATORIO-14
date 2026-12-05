import { useRef, useState } from "react";
import { validateOrder } from "./validateOrder.js";
import { orderTotal } from "./orderTotal.js";

export const STEPS = ["datos", "pago", "resumen"];
export const EMPTY_FORM = { name: "", email: "", phone: "", address: "", method: "card" };

const STEP_FIELDS = {
  datos: ["name", "email", "phone", "address"],
  pago: ["payment"],
};

// Step-by-step checkout hook. State lives here so every field survives moving between steps.
// `createOrder` is injected (like fetch) so the tests control when and how the server responds.
export function useCheckout({ lines, catalog, createOrder }) {
  const [step, setStep] = useState("datos");
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);
  const inFlight = useRef(false);

  const setField = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
  };

  const buildOrder = () => ({
    customer: { name: form.name, email: form.email, phone: form.phone, address: form.address },
    lines,
    payment: { method: form.method },
  });

  const next = () => {
    if (step === "resumen") return false;
    const fields = STEP_FIELDS[step] ?? [];
    const stepErrors = validateOrder(buildOrder(), catalog).filter((item) => fields.includes(item.field));
    if (stepErrors.length > 0) {
      setErrors(Object.fromEntries(stepErrors.map((item) => [item.field, item.code])));
      return false;
    }
    setErrors({});
    setStep(STEPS[STEPS.indexOf(step) + 1]);
    return true;
  };

  const back = () => {
    setErrors({});
    setStep((current) => {
      const index = STEPS.indexOf(current);
      return STEPS[Math.max(0, index - 1)];
    });
  };

  const submit = async () => {
    if (step !== "resumen" || inFlight.current) return null;
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const provisionalTotal = orderTotal(lines, catalog).total;
      const created = await createOrder({
        customer: { name: form.name, email: form.email, phone: form.phone, address: form.address },
        lines: lines.map((line) => ({ productId: line.productId, qty: line.qty, price: line.price })),
        payment: { method: form.method },
        total: provisionalTotal,
      });
      setOrder(created);
      setStep("confirmado");
      return created;
    } catch (err) {
      setError(err);
      return null;
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const reset = () => {
    setStep("datos");
    setForm({ ...EMPTY_FORM });
    setErrors({});
    setSubmitting(false);
    setOrder(null);
    setError(null);
    inFlight.current = false;
  };

  return { step, form, errors, submitting, order, error, setField, next, back, submit, reset };
}
