function ProductCard({ product, onEdit, onDelete, onView, onAddToCart }) {
  const isStoreCard = Boolean(onView || onAddToCart)
  const isOutOfStock = Number(product.stock) < 1

  return (
    <article className="product-card">
      <div className="product-card__media">
        {product.image ? (
          <img src={product.image} alt={product.name} loading="lazy" />
        ) : (
          <span className="product-card__placeholder">No image available</span>
        )}
      </div>
      <div className="product-card__body">
        <span className="product-card__category">
          {product.category?.name || 'Uncategorized'}
        </span>
        <h3 className="product-card__name">{product.name}</h3>
        <p className="product-card__description">{product.description}</p>
        <div className="product-card__meta">
          <span className="product-card__price">
            ${Number(product.price).toFixed(2)}
          </span>
          <span
            className={`product-card__stock${
              isOutOfStock ? ' product-card__stock--empty' : ''
            }`}
          >
            {isOutOfStock ? 'Out of stock' : `Stock: ${product.stock}`}
          </span>
        </div>
        <div className="product-card__actions">
          {isStoreCard ? (
            <>
              <button
                type="button"
                className="button button--secondary"
                onClick={onView}
              >
                View
              </button>
              <button
                type="button"
                className="button button--primary"
                onClick={onAddToCart}
                disabled={isOutOfStock}
              >
                Add to cart
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="button"
                onClick={() => onEdit(product)}
              >
                Edit
              </button>
              <button
                type="button"
                className="button button--danger"
                onClick={() => onDelete(product)}
              >
                Delete
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  )
}

export default ProductCard
