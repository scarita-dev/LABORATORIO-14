// 18900 -> "S/ 189.00". El dinero viaja como entero en céntimos y solo se formatea al mostrarlo.
export function formatPrice(cents) {
  return `S/ ${(cents / 100).toFixed(2)}`;
}
