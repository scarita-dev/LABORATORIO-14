import { useCallback, useEffect, useMemo, useState } from 'react'
import { CartContext } from '../../context/cartContext'

const CART_STORAGE_KEY = 'ecommerce:cart'

function normalizeItem(item) {
  const id = Number(item?.id)
  const quantity = Number(item?.quantity)
  if (!Number.isFinite(id) || !Number.isFinite(quantity) || quantity < 1) {
    return null
  }
  return {
    id,
    name: String(item.name || ''),
    price: String(item.price ?? '0'),
    image: item.image || null,
    stock: Number(item.stock ?? 0),
    quantity,
  }
}

// The cart is restored from the browser, so a reload does not lose it.
function loadCartItems() {
  try {
    const stored = localStorage.getItem(CART_STORAGE_KEY)
    const parsed = stored ? JSON.parse(stored) : []
    return Array.isArray(parsed)
      ? parsed.map(normalizeItem).filter(Boolean)
      : []
  } catch {
    return []
  }
}

function CartProvider({ children }) {
  const [items, setItems] = useState(loadCartItems)

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items))
    } catch {
      // Storage unavailable: the cart keeps working in memory.
    }
  }, [items])

  const addItem = useCallback((product, quantity = 1) => {
    setItems((current) => {
      const stock = Number(product.stock ?? 0)
      if (stock < 1) {
        return current
      }

      const existing = current.find((item) => item.id === product.id)
      if (existing) {
        return current.map((item) =>
          item.id === product.id
            ? {
                ...item,
                name: product.name,
                price: String(product.price),
                image: product.image || null,
                stock,
                quantity: Math.min(item.quantity + quantity, stock),
              }
            : item,
        )
      }

      return [
        ...current,
        {
          id: product.id,
          name: product.name,
          price: String(product.price),
          image: product.image || null,
          stock,
          quantity: Math.min(quantity, stock),
        },
      ]
    })
  }, [])

  const updateQuantity = useCallback((productId, quantity) => {
    setItems((current) =>
      current.map((item) => {
        if (item.id !== productId) {
          return item
        }
        const nextQuantity = Math.max(
          1,
          Math.min(Number(quantity) || 1, item.stock || 1),
        )
        return { ...item, quantity: nextQuantity }
      }),
    )
  }, [])

  const removeItem = useCallback((productId) => {
    setItems((current) => current.filter((item) => item.id !== productId))
  }, [])

  const clearCart = useCallback(() => setItems([]), [])

  const totalQuantity = useMemo(
    () => items.reduce((total, item) => total + item.quantity, 0),
    [items],
  )

  const subtotal = useMemo(
    () =>
      items.reduce(
        (total, item) => total + Number(item.price) * item.quantity,
        0,
      ),
    [items],
  )

  const value = useMemo(
    () => ({
      items,
      totalQuantity,
      subtotal,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [items, totalQuantity, subtotal, addItem, updateQuantity, removeItem, clearCart],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export default CartProvider
