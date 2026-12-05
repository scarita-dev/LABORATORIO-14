import { useState } from "react";
import CartPanel from "./components/CartPanel.jsx";
import Catalog from "./components/Catalog.jsx";
import Checkout from "./components/Checkout.jsx";
import ProductDetail from "./components/ProductDetail.jsx";
import { PRODUCTS } from "./data/products.js";
import { placeOrder as defaultPlaceOrder } from "./lib/api.js";
import { useCart } from "./lib/useCart.js";

// Ya escrito. El carrito vive aquí (ancestro común de la cabecera, el catálogo y el checkout) y se guarda en el
// navegador. El pedido, en cambio, lo crea el «servidor» (src/lib/api.js).
export default function App({ placeOrder = defaultPlaceOrder, catalog = PRODUCTS }) {
  const cart = useCart();
  const [view, setView] = useState({ name: "catalog" });

  return (
    <div className="app">
      <header>
        <h1>Tienda DAE</h1>
        <nav>
          <button type="button" onClick={() => setView({ name: "catalog" })}>
            Catálogo
          </button>
          <button type="button" onClick={() => setView({ name: "cart" })}>
            Carrito ({cart.count})
          </button>
        </nav>
      </header>

      {view.name === "catalog" && (
        <Catalog products={catalog} onAdd={cart.add} onOpen={(id) => setView({ name: "detail", id })} />
      )}
      {view.name === "detail" && (
        <ProductDetail
          product={catalog.find((p) => p.id === view.id)}
          onAdd={cart.add}
          onBack={() => setView({ name: "catalog" })}
        />
      )}
      {view.name === "cart" && (
        <CartPanel
          lines={cart.lines}
          catalog={catalog}
          onQty={cart.setQty}
          onRemove={cart.remove}
          onCheckout={() => setView({ name: "checkout" })}
        />
      )}
      {view.name === "checkout" && (
        <Checkout lines={cart.lines} catalog={catalog} placeOrder={placeOrder} onPlaced={cart.clear} />
      )}
    </div>
  );
}
