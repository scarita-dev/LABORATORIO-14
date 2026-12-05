import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import CatalogSkeleton from '../../components/CatalogSkeleton/CatalogSkeleton'
import RequestError from '../../components/RequestError/RequestError'
import useCart from '../../hooks/useCart'
import useToast from '../../hooks/useToast'
import { describeRequestError } from '../../services/apiClient'
import { getById } from '../../services/productService'
import { formatCurrency } from '../../utils/format'

function ProductDetailPage() {
  const { productId } = useParams()
  const { addItem } = useCart()
  const { showToast } = useToast()
  const [product, setProduct] = useState(null)
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function loadProduct() {
      setStatus('loading')
      try {
        const data = await getById(productId)
        if (cancelled) {
          return
        }
        setProduct(data)
        setQuantity(1)
        setError(null)
        setStatus('data')
      } catch (requestError) {
        if (cancelled) {
          return
        }
        const described = describeRequestError(requestError)
        if (described.status === 404) {
          described.message = 'The requested product does not exist.'
        }
        setError(described)
        setStatus('error')
      }
    }

    loadProduct()
    return () => {
      cancelled = true
    }
  }, [productId, reloadToken])

  const retry = () => setReloadToken((token) => token + 1)

  if (status === 'loading') {
    return (
      <section className="container product-detail">
        <CatalogSkeleton />
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section className="container product-detail">
        <Link to="/" className="product-detail__back">
          ← Back to catalog
        </Link>
        <RequestError error={error} onRetry={retry} />
      </section>
    )
  }

  const isOutOfStock = product.stock < 1

  const handleAddToCart = () => {
    if (isOutOfStock) {
      return
    }
    addItem(product, quantity)
    showToast({
      message: `${quantity} x "${product.name}" added to cart.`,
      tone: 'success',
    })
  }

  return (
    <section className="container product-detail">
      <Link to="/" className="product-detail__back">
        ← Back to catalog
      </Link>

      <div className="product-detail__grid">
        <div className="product-detail__media">
          {product.image ? (
            <img src={product.image} alt={product.name} />
          ) : (
            <span className="product-card__placeholder">No image available</span>
          )}
        </div>

        <div className="product-detail__info">
          <span className="product-card__category">
            {product.category?.name || 'Uncategorized'}
          </span>
          <h1>{product.name}</h1>
          <p className="product-detail__description">{product.description}</p>

          <div className="product-detail__price-row">
            <strong className="product-detail__price">
              {formatCurrency(product.price)}
            </strong>
            <span
              className={`product-card__stock${
                isOutOfStock ? ' product-card__stock--empty' : ''
              }`}
            >
              {isOutOfStock ? 'Out of stock' : `${product.stock} units available`}
            </span>
          </div>

          <div className="product-detail__buy">
            <div className="quantity-stepper" aria-label="Quantity">
              <button
                type="button"
                className="button"
                onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                disabled={quantity <= 1 || isOutOfStock}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <input
                type="number"
                min="1"
                max={product.stock}
                value={quantity}
                onChange={(event) => {
                  const next = Number(event.target.value)
                  setQuantity(
                    Number.isFinite(next)
                      ? Math.max(1, Math.min(next, product.stock || 1))
                      : 1,
                  )
                }}
                disabled={isOutOfStock}
                aria-label="Quantity"
              />
              <button
                type="button"
                className="button"
                onClick={() =>
                  setQuantity((value) =>
                    Math.min(product.stock, value + 1),
                  )
                }
                disabled={quantity >= product.stock || isOutOfStock}
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>

            <button
              type="button"
              className="button button--primary"
              onClick={handleAddToCart}
              disabled={isOutOfStock}
            >
              Add to cart
            </button>
            <Link to="/cart" className="button button--secondary">
              Go to cart
            </Link>
          </div>

          <p className="product-detail__note">
            The cart total is provisional. Price and stock are confirmed by the
            server when the order is created.
          </p>
        </div>
      </div>
    </section>
  )
}

export default ProductDetailPage
