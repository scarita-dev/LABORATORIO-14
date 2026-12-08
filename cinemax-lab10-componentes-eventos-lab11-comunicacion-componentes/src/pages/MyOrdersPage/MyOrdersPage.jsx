import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import CatalogSkeleton from '../../components/CatalogSkeleton/CatalogSkeleton'
import RequestError from '../../components/RequestError/RequestError'
import { describeRequestError } from '../../services/apiClient'
import { listOrders } from '../../services/orderService'
import { formatCurrency, formatDate } from '../../utils/format'

function MyOrdersPage() {
  const location = useLocation()
  const createdOrderId = location.state?.createdOrderId
  const [orders, setOrders] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(null)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function loadOrders() {
      setStatus('loading')
      try {
        const data = await listOrders()
        if (cancelled) {
          return
        }
        setOrders(data)
        setError(null)
        setStatus('data')
      } catch (requestError) {
        if (cancelled) {
          return
        }
        setError(describeRequestError(requestError))
        setStatus('error')
      }
    }

    loadOrders()
    return () => {
      cancelled = true
    }
  }, [reloadToken])

  const retry = () => setReloadToken((token) => token + 1)

  return (
    <section className="container orders-page">
      <header className="page-heading">
        <p className="page-heading__eyebrow">Protected screen</p>
        <h1>My orders</h1>
        <p className="page-heading__subtitle">
          Only the orders of the authenticated user are returned by the API.
        </p>
      </header>

      {createdOrderId ? (
        <div className="orders-banner" role="status">
          Order #{createdOrderId} was created successfully.
        </div>
      ) : null}

      {status === 'error' ? (
        <RequestError error={error} onRetry={retry} />
      ) : status === 'loading' ? (
        <CatalogSkeleton />
      ) : orders.length === 0 ? (
        <div className="catalog-empty" role="status">
          <h2>You have no orders yet</h2>
          <p>Add products to the cart and confirm an order.</p>
          <Link to="/" className="button button--primary">
            Browse the catalog
          </Link>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order) => (
            <article className="order-card" key={order.id}>
              <header className="order-card__header">
                <div>
                  <h2>Order #{order.id}</h2>
                  <p>{formatDate(order.created_at)}</p>
                </div>
                <span
                  className={`order-status order-status--${order.status}`}
                >
                  {order.status_display}
                </span>
              </header>

              <ul className="order-card__items">
                {order.items.map((item) => (
                  <li key={item.id}>
                    <div className="order-item__media">
                      {item.product_image ? (
                        <img
                          src={item.product_image}
                          alt={item.product_name}
                          loading="lazy"
                        />
                      ) : (
                        <span className="product-card__placeholder">
                          No image
                        </span>
                      )}
                    </div>
                    <div className="order-item__info">
                      <strong>{item.product_name}</strong>
                      <span>
                        {item.quantity} x {formatCurrency(item.unit_price)}
                      </span>
                    </div>
                    <strong className="order-item__subtotal">
                      {formatCurrency(item.subtotal)}
                    </strong>
                  </li>
                ))}
              </ul>

              <footer className="order-card__footer">
                <span>{order.item_count} units</span>
                <strong>Total: {formatCurrency(order.total)}</strong>
              </footer>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default MyOrdersPage
