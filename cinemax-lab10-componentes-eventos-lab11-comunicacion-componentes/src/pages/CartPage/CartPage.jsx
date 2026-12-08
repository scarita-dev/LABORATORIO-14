import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'
import useCart from '../../hooks/useCart'
import useToast from '../../hooks/useToast'
import { describeRequestError } from '../../services/apiClient'
import { createOrder } from '../../services/orderService'
import { formatCurrency } from '../../utils/format'

function CartPage() {
  const { items, updateQuantity, removeItem, clearCart, subtotal, totalQuantity } =
    useCart()
  const { isAuthenticated } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)
  const [orderError, setOrderError] = useState(null)

  const handleConfirm = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/cart' } })
      return
    }

    setSubmitting(true)
    setOrderError(null)
    try {
      const order = await createOrder(
        items.map((item) => ({
          productId: item.id,
          quantity: item.quantity,
        })),
      )
      clearCart()
      showToast({
        message: `Order #${order.id} created for ${formatCurrency(order.total)}.`,
        tone: 'success',
      })
      navigate('/orders', { state: { createdOrderId: order.id } })
    } catch (requestError) {
      const described = describeRequestError(requestError)
      setOrderError({
        ...described,
        available: requestError.response?.data?.available,
      })
      if (described.status === 401) {
        navigate('/login', { state: { from: '/cart' } })
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (items.length === 0) {
    return (
      <section className="container cart-page">
        <header className="page-heading">
          <p className="page-heading__eyebrow">Shared cart</p>
          <h1>Your cart is empty</h1>
          <p className="page-heading__subtitle">
            Add products from the catalog to start an order.
          </p>
        </header>
        <div className="cart-empty">
          <Link to="/" className="button button--primary">
            Browse the catalog
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="container cart-page">
      <header className="page-heading">
        <p className="page-heading__eyebrow">Shared cart</p>
        <h1>Your cart</h1>
        <p className="page-heading__subtitle">
          {totalQuantity} {totalQuantity === 1 ? 'unit' : 'units'} in {items.length}{' '}
          {items.length === 1 ? 'line' : 'lines'}. This cart is shared by every
          screen and survives a page reload.
        </p>
      </header>

      <div className="cart-layout">
        <div className="cart-lines">
          {items.map((item) => (
            <article className="cart-line" key={item.id}>
              <div className="cart-line__media">
                {item.image ? (
                  <img src={item.image} alt={item.name} loading="lazy" />
                ) : (
                  <span className="product-card__placeholder">No image</span>
                )}
              </div>
              <div className="cart-line__info">
                <h2>{item.name}</h2>
                <p className="cart-line__unit">
                  Unit price: {formatCurrency(item.price)}
                </p>
                <p className="cart-line__stock">Available stock: {item.stock}</p>
              </div>
              <div className="cart-line__quantity">
                <div className="quantity-stepper">
                  <button
                    type="button"
                    className="button"
                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
                    disabled={item.quantity <= 1}
                    aria-label={`Decrease ${item.name}`}
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min="1"
                    max={item.stock}
                    value={item.quantity}
                    onChange={(event) =>
                      updateQuantity(item.id, Number(event.target.value))
                    }
                    aria-label={`Quantity of ${item.name}`}
                  />
                  <button
                    type="button"
                    className="button"
                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    disabled={item.quantity >= item.stock}
                    aria-label={`Increase ${item.name}`}
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  className="button button--danger cart-line__remove"
                  onClick={() => removeItem(item.id)}
                >
                  Remove
                </button>
              </div>
              <strong className="cart-line__subtotal">
                {formatCurrency(Number(item.price) * item.quantity)}
              </strong>
            </article>
          ))}
        </div>

        <aside className="cart-summary" aria-label="Order summary">
          <h2>Order summary</h2>
          <dl className="cart-summary__rows">
            <div>
              <dt>Units</dt>
              <dd>{totalQuantity}</dd>
            </div>
            <div>
              <dt>Provisional subtotal</dt>
              <dd>{formatCurrency(subtotal)}</dd>
            </div>
          </dl>

          <p className="cart-summary__note" role="note">
            The total is provisional until the server confirms the current
            price and stock. The client never sends prices.
          </p>

          {orderError ? (
            <div className="cart-summary__error" role="alert">
              <strong>Order not created</strong>
              <p>{orderError.message}</p>
              {orderError.available !== undefined ? (
                <p>Units left in stock: {orderError.available}</p>
              ) : null}
            </div>
          ) : null}

          <button
            type="button"
            className="button button--primary cart-summary__confirm"
            onClick={handleConfirm}
            disabled={submitting}
          >
            {submitting
              ? 'Creating order...'
              : isAuthenticated
                ? 'Confirm order'
                : 'Sign in to confirm'}
          </button>
          <Link to="/" className="button button--secondary">
            Continue shopping
          </Link>

          {!isAuthenticated ? (
            <p className="cart-summary__hint">
              You need an account to place the order. The cart is kept while you
              sign in.
            </p>
          ) : null}
        </aside>
      </div>
    </section>
  )
}

export default CartPage
