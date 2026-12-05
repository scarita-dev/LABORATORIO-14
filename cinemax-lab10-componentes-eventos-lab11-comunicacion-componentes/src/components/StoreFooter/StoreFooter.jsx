import { Link } from 'react-router-dom'

const currentYear = new Date().getFullYear()

function StoreFooter() {
  return (
    <footer className="footer">
      <div className="footer__inner container">
        <section>
          <h3 className="footer__title">CineMax Store</h3>
          <p>Catálogo, carrito y pedidos de la tienda del laboratorio 14.</p>
        </section>
        <section>
          <h3 className="footer__title">Compra</h3>
          <ul className="footer__list">
            <li>
              <Link to="/">Catálogo</Link>
            </li>
            <li>
              <Link to="/cart">Carrito</Link>
            </li>
            <li>
              <Link to="/orders">Mis pedidos</Link>
            </li>
          </ul>
        </section>
        <section>
          <h3 className="footer__title">Laboratorios</h3>
          <ul className="footer__list">
            <li>
              <Link to="/labs">Películas y exámenes</Link>
            </li>
            <li>Django REST Framework + React</li>
          </ul>
        </section>
      </div>
      <p className="footer__copy">
        © {currentYear} CineMax Store. Todos los derechos reservados.
      </p>
    </footer>
  )
}

export default StoreFooter
