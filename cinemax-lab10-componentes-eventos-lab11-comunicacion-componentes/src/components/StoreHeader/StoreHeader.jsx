import { Link, NavLink, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth'
import useCart from '../../hooks/useCart'

function navLinkClass({ isActive }) {
  return `store-header__link${isActive ? ' store-header__link--active' : ''}`
}

function StoreHeader() {
  const { user, isAuthenticated, signOut } = useAuth()
  const { totalQuantity } = useCart()
  const navigate = useNavigate()

  const handleSignOut = () => {
    // Leave the protected screen first so the auth redirect does not race
    // with this navigation when the session is cleared.
    navigate('/')
    signOut()
  }

  return (
    <header className="store-header">
      <div className="store-header__inner container">
        <Link to="/" className="store-header__logo">
          Cine<span>Max</span>
          <small>Store</small>
        </Link>

        <nav className="store-header__nav" aria-label="Store navigation">
          <NavLink to="/" end className={navLinkClass}>
            Catalog
          </NavLink>
          <NavLink to="/orders" className={navLinkClass}>
            My orders
          </NavLink>
          <NavLink to="/cart" className={navLinkClass}>
            Cart
            <span className="store-header__cart-count" aria-live="polite">
              {totalQuantity}
            </span>
          </NavLink>

          {isAuthenticated ? (
            <div className="store-header__user">
              <span className="store-header__user-name">
                Hi, {user?.name || user?.username}
              </span>
              <button
                type="button"
                className="button button--ghost"
                onClick={handleSignOut}
              >
                Sign out
              </button>
            </div>
          ) : (
            <NavLink to="/login" className={navLinkClass}>
              Sign in
            </NavLink>
          )}
        </nav>
      </div>
    </header>
  )
}

export default StoreHeader
