import { useNavigate } from 'react-router-dom'
import CategoryFilter from '../../components/CategoryFilter/CategoryFilter'
import CatalogSkeleton from '../../components/CatalogSkeleton/CatalogSkeleton'
import ProductCard from '../../components/ProductCard/ProductCard'
import RequestError from '../../components/RequestError/RequestError'
import useCart from '../../hooks/useCart'
import useCatalog from '../../hooks/useCatalog'
import useToast from '../../hooks/useToast'

function StoreCatalogPage() {
  const {
    categories,
    products,
    selectedCategoryId,
    setSelectedCategoryId,
    status,
    error,
    retry,
  } = useCatalog()
  const { addItem } = useCart()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const handleAddToCart = (product) => {
    if (product.stock < 1) {
      showToast({
        message: `"${product.name}" is out of stock.`,
        tone: 'error',
      })
      return
    }
    addItem(product)
    showToast({
      message: `"${product.name}" added to cart.`,
      tone: 'success',
    })
  }

  return (
    <section className="catalog-page container">
      <header className="catalog-page__header">
        <div>
          <p className="catalog-page__eyebrow">Lab 14 - E-commerce store</p>
          <h1>Product catalog</h1>
          <p className="catalog-page__subtitle">
            Browse the catalog, open a product or add it to the shared cart.
          </p>
        </div>
        <span className="catalog-page__count">
          {status === 'data' ? `${products.length} products` : 'Loading...'}
        </span>
      </header>

      {status === 'error' ? (
        <RequestError error={error} onRetry={retry} />
      ) : (
        <>
          <CategoryFilter
            categories={categories}
            selectedCategoryId={selectedCategoryId}
            onChange={setSelectedCategoryId}
          />

          {status === 'loading' ? (
            <CatalogSkeleton />
          ) : products.length === 0 ? (
            <div className="catalog-empty" role="status">
              <h2>No products found</h2>
              <p>Try another category.</p>
            </div>
          ) : (
            <div className="product-grid">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onView={() => navigate(`/products/${product.id}`)}
                  onAddToCart={() => handleAddToCart(product)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}

export default StoreCatalogPage
