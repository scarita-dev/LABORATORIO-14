import { useEffect, useState } from "react";

// El carrito ya está escrito (es el de la guía oficial del Lab 14): estado compartido por App y guardado en el
// navegador. Cada línea lleva el precio del momento en que se agregó; ESE precio es del cliente y el servidor
// no debe creérselo.
const KEY = "dae-s14-cart";

function load() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useCart() {
  const [lines, setLines] = useState(load);

  useEffect(() => {
    window.localStorage.setItem(KEY, JSON.stringify(lines));
  }, [lines]);

  const add = (product) =>
    setLines((current) => {
      const found = current.find((l) => l.productId === product.id);
      if (!found) return [...current, { productId: product.id, qty: 1, price: product.price }];
      return current.map((l) =>
        l.productId === product.id ? { ...l, qty: Math.min(l.qty + 1, product.stock) } : l
      );
    });
  const setQty = (productId, qty) =>
    setLines((current) =>
      qty < 1
        ? current.filter((l) => l.productId !== productId)
        : current.map((l) => (l.productId === productId ? { ...l, qty } : l))
    );
  const remove = (productId) => setLines((current) => current.filter((l) => l.productId !== productId));
  const clear = () => setLines([]);
  const count = lines.reduce((sum, l) => sum + l.qty, 0);

  return { lines, add, setQty, remove, clear, count };
}
