# Evidencias — Laboratorio 14

**Alumno:** Sofia Cindell Carita Quispe
**Desarrollo:** Tienda en línea con autenticación por token, carrito compartido y pedidos

El informe completo, con la explicación de cada captura, el código y los casos de prueba, está
disponible en dos formatos:

- [`INFORME-LAB14.docx`](INFORME-LAB14.docx) — versión Word con imágenes, tablas y código.
- [`INFORME-LAB14.md`](INFORME-LAB14.md) — versión Markdown.

## Índice de capturas

| # | Archivo | Contenido |
| --- | --- | --- |
| 01 | [01-catalogo-tienda.png](01-catalogo-tienda.png) | Catálogo de la tienda con filtros. |
| 02 | [02-detalle-producto.png](02-detalle-producto.png) | Detalle del producto. |
| 03 | [03-detalle-agregado-al-carrito.png](03-detalle-agregado-al-carrito.png) | Producto agregado desde el detalle. |
| 04 | [04-catalogo-segundo-producto.png](04-catalogo-segundo-producto.png) | Segundo producto agregado. |
| 05 | [05-carrito-persistente-tras-recarga.png](05-carrito-persistente-tras-recarga.png) | Carrito tras recargar el navegador. |
| 06 | [06-carrito-total-provisional.png](06-carrito-total-provisional.png) | Carrito y total provisional. |
| 07 | [07-carrito-cantidad-actualizada.png](07-carrito-cantidad-actualizada.png) | Cantidad modificada y subtotal recalculado. |
| 08 | [08-login-formulario.png](08-login-formulario.png) | Formulario controlado de ingreso. |
| 09 | [09-login-error.png](09-login-error.png) | Mensaje de credenciales incorrectas. |
| 10 | [10-carrito-con-sesion-iniciada.png](10-carrito-con-sesion-iniciada.png) | Carrito conservado tras iniciar sesión. |
| 11 | [11-cabecera-usuario-y-salir.png](11-cabecera-usuario-y-salir.png) | Cabecera con nombre del usuario y `Sign out`. |
| 12 | [12-pedido-creado-mis-pedidos.png](12-pedido-creado-mis-pedidos.png) | Pedido creado y aviso en Mis pedidos. |
| 13 | [13-ultima-unidad-producto.png](13-ultima-unidad-producto.png) | Producto con una sola unidad. |
| 14 | [14-ultima-unidad-primer-pedido.png](14-ultima-unidad-primer-pedido.png) | Primer cliente compra la última unidad. |
| 15 | [15-ultima-unidad-carrito-segundo-intento.png](15-ultima-unidad-carrito-segundo-intento.png) | Segundo cliente conserva stock 1 en el navegador. |
| 16 | [16-ultima-unidad-segundo-pedido-rechazado.png](16-ultima-unidad-segundo-pedido-rechazado.png) | Segundo pedido rechazado por falta de stock. |
| 17 | [17-mis-pedidos-historial.png](17-mis-pedidos-historial.png) | Historial del usuario autenticado. |
| 18 | [18-ruta-protegida-redirige-al-login.png](18-ruta-protegida-redirige-al-login.png) | `/orders` sin sesión redirige a `/login`. |
| 19 | [19-admin-pedidos.png](19-admin-pedidos.png) | Pedidos registrados en el administrador. |
| 20 | [20-admin-pedido-lineas-inline.png](20-admin-pedido-lineas-inline.png) | Líneas del pedido como bloque inline. |
| 21 | [21-api-login-exitoso.png](21-api-login-exitoso.png) | `POST /api/auth/login/` correcto (200). |
| 22 | [22-api-login-fallido.png](22-api-login-fallido.png) | `POST /api/auth/login/` fallido (401). |
| 23 | [23-api-pedidos-sin-token.png](23-api-pedidos-sin-token.png) | `GET /api/orders/` sin token (401). |
| 24 | [24-api-crear-pedido.png](24-api-crear-pedido.png) | `POST /api/orders/` con total y stock calculados (201). |
| 25 | [25-api-ultima-unidad-409.png](25-api-ultima-unidad-409.png) | Segunda compra de la última unidad (409). |
| 26 | [26-pruebas-backend.png](26-pruebas-backend.png) | Salida de las 6 pruebas automáticas. |
| 27 | [27-estructura-proyecto.png](27-estructura-proyecto.png) | Estructura del proyecto en el editor. |
| 28 | [28-codigo-modelos-pedido.png](28-codigo-modelos-pedido.png) | Código de `orders/models.py`. |
| 29 | [29-codigo-serializador-pedido.png](29-codigo-serializador-pedido.png) | Código de `orders/serializers.py`. |
| 30 | [30-codigo-carrito-compartido.png](30-codigo-carrito-compartido.png) | Código de `CartProvider.jsx`. |
| 31 | [31-codigo-api-login.png](31-codigo-api-login.png) | Código de `accounts/views.py`. |

## Archivos de respaldo

- `api-responses.json`: respuestas reales de la API usadas en las capturas 21–25 (token enmascarado).
- `captura-resultados.json`: resultados de la sesión de captura (pedido creado, error 409, URL protegida).
- `pruebas-backend.txt`: salida completa de `python manage.py test orders -v 2`.

## Repetir la prueba de la última unidad

La evidencia deja el producto `Limited Edition Webcam` con stock 0. Para repetir el escenario:

```powershell
cd Lab08_DRF-main
python manage.py shell -c "from catalog.models import Product; Product.objects.filter(name='Limited Edition Webcam').update(stock=1)"
```

Luego recargar el catálogo en dos navegadores distintos y confirmar el pedido primero en uno y
después en el otro.
