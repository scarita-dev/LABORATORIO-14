import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import rawMovies from '../../data/movies'
import { adaptMovies } from '../../utils/movieAdapter'
import useDebounce from '../../hooks/useDebounce'
import useToast from '../../hooks/useToast'
import Header from '../../components/Header/Header'
import Hero from '../../components/Hero/Hero'
import PremieresSection from '../../components/PremieresSection/PremieresSection'
import MovieList from '../../components/MovieList/MovieList'
import Footer from '../../components/Footer/Footer'
import ViewSwitcher from '../../components/ViewSwitcher/ViewSwitcher'
import ExamListPage from '../ExamListPage/ExamListPage'
import ExamFormPage from '../ExamFormPage/ExamFormPage'
import CatalogPage from '../CatalogPage/CatalogPage'
import ProductFormPage from '../ProductFormPage/ProductFormPage'

const SEARCH_DELAY_MS = 300
const FAVORITES_STORAGE_KEY = 'cinemax:favorites'
const LEGACY_FAVORITES_STORAGE_KEY = 'cinemax:favoritas'

const movies = adaptMovies(rawMovies)

function loadFavorites() {
  try {
    const stored =
      localStorage.getItem(FAVORITES_STORAGE_KEY) ??
      localStorage.getItem(LEGACY_FAVORITES_STORAGE_KEY)
    const parsed = stored ? JSON.parse(stored) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function LegacyLabsPage() {
  const [favorites, setFavorites] = useState(loadFavorites)
  const [query, setQuery] = useState('')
  const { debouncedValue: debouncedQuery, flush, reset } = useDebounce(
    query,
    SEARCH_DELAY_MS,
  )
  const { showToast } = useToast()
  const [view, setView] = useState('movies')
  const [examVersion, setExamVersion] = useState(0)
  const [editingProduct, setEditingProduct] = useState(null)
  const [catalogVersion, setCatalogVersion] = useState(0)

  const goToExams = () => setView('exams')

  const handleExamCreated = () => {
    setExamVersion((version) => version + 1)
    goToExams()
  }

  const goToCatalog = () => {
    setEditingProduct(null)
    setView('catalog')
  }

  const openProductForm = (product = null) => {
    setEditingProduct(product)
    setView('product-form')
  }

  const handleProductSaved = () => {
    setCatalogVersion((version) => version + 1)
    goToCatalog()
  }

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites))
    } catch {
      // Storage unavailable: the page keeps working without persistence.
    }
  }, [favorites])

  const toggleFavorite = (movieId) => {
    const wasFavorite = favorites.includes(movieId)
    const movie = movies.find((item) => item.id === movieId)
    const title = movie?.title ?? 'La película'

    setFavorites((current) =>
      current.includes(movieId)
        ? current.filter((id) => id !== movieId)
        : [...current, movieId],
    )

    showToast({
      message: wasFavorite
        ? `«${title}» se quitó de favoritas.`
        : `«${title}» se añadió a favoritas.`,
      tone: wasFavorite ? 'info' : 'success',
    })
  }

  const clearQuery = () => {
    setQuery('')
    reset('')
  }

  const applySearchNow = () => flush(query)

  return (
    <>
      <div className="container legacy-labs__top">
        <Link to="/" className="button button--ghost">
          ← Back to the store
        </Link>
      </div>
      <ViewSwitcher view={view} onChange={setView} />
      {view === 'exams' ? (
        <ExamListPage key={examVersion} onCreate={() => setView('exam-form')} />
      ) : null}
      {view === 'exam-form' ? (
        <ExamFormPage onBack={goToExams} onCreated={handleExamCreated} />
      ) : null}
      {view === 'catalog' ? (
        <CatalogPage
          key={catalogVersion}
          onCreate={() => openProductForm(null)}
          onEdit={openProductForm}
        />
      ) : null}
      {view === 'product-form' ? (
        <ProductFormPage
          productId={editingProduct?.id}
          onBack={goToCatalog}
          onSaved={handleProductSaved}
        />
      ) : null}
      {view === 'movies' ? (
        <>
          <Header favoriteCount={favorites.length} />
          <main className="main container">
            <Hero
              featuredMovie={movies[0]}
              query={query}
              onQueryChange={setQuery}
              onSearch={applySearchNow}
              onClearQuery={clearQuery}
            />
            <PremieresSection />
            <MovieList
              movies={movies}
              query={debouncedQuery}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              onClearQuery={clearQuery}
            />
          </main>
          <Footer />
        </>
      ) : null}
    </>
  )
}

export default LegacyLabsPage
