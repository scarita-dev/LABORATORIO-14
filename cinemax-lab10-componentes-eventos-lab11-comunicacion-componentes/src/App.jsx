import { Navigate, Route, Routes } from 'react-router-dom'
import RequireAuth from './components/RequireAuth/RequireAuth'
import StoreLayout from './components/StoreLayout/StoreLayout'
import CartPage from './pages/CartPage/CartPage'
import LegacyLabsPage from './pages/LegacyLabsPage/LegacyLabsPage'
import LoginPage from './pages/LoginPage/LoginPage'
import MyOrdersPage from './pages/MyOrdersPage/MyOrdersPage'
import ProductDetailPage from './pages/ProductDetailPage/ProductDetailPage'
import StoreCatalogPage from './pages/StoreCatalogPage/StoreCatalogPage'

function App() {
  return (
    <Routes>
      <Route element={<StoreLayout />}>
        <Route index element={<StoreCatalogPage />} />
        <Route path="products/:productId" element={<ProductDetailPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route path="orders" element={<MyOrdersPage />} />
        </Route>
      </Route>
      <Route path="labs" element={<LegacyLabsPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
