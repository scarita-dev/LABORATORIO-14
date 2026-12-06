# Capturas — Laboratorio 14 Extra

Tomadas con la tienda real (`npm run dev`, `http://localhost:5173/`) y el navegador integrado.
Formato: PNG. Insértalas en el Word en el orden de la tabla.

| # | Archivo | Qué muestra | Dónde va en el informe |
|---:|---|---|---|
| 1 | `01-catalogo.png` | Catálogo con 8 productos y el carrito en 2. | Paso 1 / Paso 9 |
| 2 | `02-carrito.png` | Carrito: Mouse M3 + Monitor 24", subtotal S/ 658.00, envío gratis, total provisional S/ 658.00. | Paso 9, punto 2 |
| 3 | `03-checkout-datos.png` | Paso 1 · Datos vacío. | Paso 9, punto 3 |
| 4 | `04-datos-errores.png` | Paso 1 con nombre y correo inválidos: no avanza y muestra los mensajes. | Paso 9, punto 3 |
| 5 | `05-checkout-pago.png` | Paso 2 · Pago. | Paso 9, punto 3 |
| 6 | `06-pago-error.png` | Paso 2 sin medio de pago válido: no avanza. | Paso 9, punto 3 |
| 7 | `07-resumen.png` | Paso 3 · Resumen con los datos conservados y el total provisional. | Paso 9, punto 3 |
| 8 | `08-atras-conserva.png` | Atrás hasta Datos: lo escrito sigue ahí (Ana Torres, correo, teléfono, dirección). | Paso 9, punto 4 |
| 9 | `09-pedido-confirmado.png` | Pedido PED-0001 creado, total cobrado S/ 658.00, líneas del catálogo y carrito vacío. | Paso 9, punto 5 |
| 10 | `10-stock-rechazado.png` | Cantidad 5 con stock 1: el servidor rechaza con «No se pudo crear el pedido: Pedido inválido (stock)» y deja reintentar. | Paso 9, punto 6 |
| 11 | `11-filtro-and.png` | Filtro `mouse` + `Teclados`: 0 productos («Sin resultados»), prueba de que los filtros se combinan con AND. | Paso 3 |

## Pendiente aparte

La metodología del laboratorio también pide una **captura de la estructura del proyecto en el editor**
(árbol de carpetas en VS Code). Esa no se tomó desde el navegador; conviene capturarla con el explorador
de VS Code mostrando `src/`, `pedidos/`, `scripts/` y `capturas-lab14/`.
