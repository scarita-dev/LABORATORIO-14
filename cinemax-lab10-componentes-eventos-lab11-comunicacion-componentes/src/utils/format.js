export function formatCurrency(value) {
  return `$${Number(value).toFixed(2)}`
}

export function formatDate(value) {
  if (!value) {
    return ''
  }
  return new Date(value).toLocaleString('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}
