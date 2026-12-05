import apiClient from './apiClient'

const unwrapList = (data) => (Array.isArray(data) ? data : data?.results || [])

export async function listOrders() {
  const response = await apiClient.get('/orders/')
  return unwrapList(response.data)
}

export async function getOrder(orderId) {
  const response = await apiClient.get(`/orders/${orderId}/`)
  return response.data
}

// The client only sends product ids and quantities. The server reads the
// current price, checks stock, calculates the total and returns the order.
export async function createOrder(items) {
  const response = await apiClient.post('/orders/', {
    items: items.map(({ productId, quantity }) => ({
      product_id: productId,
      quantity,
    })),
  })
  return response.data
}

export default { listOrders, getOrder, createOrder }
