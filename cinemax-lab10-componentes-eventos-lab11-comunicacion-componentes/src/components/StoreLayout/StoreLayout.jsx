import { Outlet } from 'react-router-dom'
import StoreFooter from '../StoreFooter/StoreFooter'
import StoreHeader from '../StoreHeader/StoreHeader'

function StoreLayout() {
  return (
    <>
      <StoreHeader />
      <main className="main">
        <Outlet />
      </main>
      <StoreFooter />
    </>
  )
}

export default StoreLayout
