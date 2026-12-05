// Catálogo de la tienda. Los precios son ENTEROS en céntimos de sol (18900 = S/ 189.00): con decimales
// de punto flotante, 0.1 + 0.2 no es 0.3 y un total puede salir un céntimo torcido.
export const PRODUCTS = [
  { id: 1, name: "Teclado mecánico K87", category: "Teclados", price: 18900, stock: 12, description: "Teclado mecánico de 87 teclas con interruptores lineales." },
  { id: 2, name: "Teclado compacto K60", category: "Teclados", price: 12900, stock: 5, description: "Formato de 60 por ciento, cable desmontable." },
  { id: 3, name: "Mouse inalámbrico M3", category: "Ratones", price: 5900, stock: 20, description: "Mouse inalámbrico de 1600 DPI y pila incluida." },
  { id: 4, name: "Mouse gamer G502", category: "Ratones", price: 10000, stock: 3, description: "Sensor óptico de 16000 DPI y peso ajustable." },
  { id: 5, name: "Monitor 24 pulgadas", category: "Monitores", price: 59900, stock: 4, description: "Panel IPS Full HD de 75 Hz." },
  { id: 6, name: "Monitor 27 pulgadas curvo", category: "Monitores", price: 89900, stock: 2, description: "Panel curvo QHD de 144 Hz." },
  { id: 7, name: "Audífonos con micrófono", category: "Audio", price: 7500, stock: 15, description: "Diadema cerrada con micrófono plegable." },
  { id: 8, name: "Parlante portátil", category: "Audio", price: 11000, stock: 1, description: "Parlante Bluetooth resistente al agua. Queda una unidad." },
];

export const CATEGORIES = ["Teclados", "Ratones", "Monitores", "Audio"];
