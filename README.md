# Laboratorio 14 — Componentes, autenticación y pedidos en la tienda

Rama acumulativa: parte del proyecto base y añade ingreso con token, rutas
protegidas, carrito compartido y pedidos. Mantiene el catálogo del Laboratorio 13, la vista
`Exams API` del Laboratorio 12 y el proyecto de películas de la semana 11 (accesible en `/labs`).

La tienda se sirve en `http://127.0.0.1:5173/`; la evidencia completa del laboratorio está en
[`docs_evidencias/evidencias-lab14/INFORME-LAB14.docx`](docs_evidencias/evidencias-lab14/INFORME-LAB14.docx) (Word) y
[`docs_evidencias/evidencias-lab14/INFORME-LAB14.md`](docs_evidencias/evidencias-lab14/INFORME-LAB14.md) (Markdown).

## Arquitectura servidor / cliente

### Servidor (`Lab08_DRF-main/`)

- `config/settings.py`: `corsheaders`, `rest_framework.authtoken`, `TokenAuthentication`, orígenes exactos, `MEDIA_URL` / `MEDIA_ROOT` y variables de entorno para secretos.
- `config/urls.py`: `DefaultRouter` con `exams`, `questions`, `options`, `categories`, `products` y `orders`, además de `/api/auth/login/`, `/api/auth/me/`, `/api/auth/logout/` y el serve de media en desarrollo.
- `quiz/`: API original del Laboratorio 8.
- `catalog/`: app del Laboratorio 13.
  - `models.py`: `Category` y `Product` (nombre, descripción, precio decimal, stock, imagen y FK protegida).
  - `serializers.py`: `ProductSerializer` anida la categoría y acepta `category_id` e imagen por archivo o `image_url`.
  - `views.py`: `CategoryViewSet` y `ProductViewSet` con filtro `?category=<id>`.
  - `management/commands/seed_catalog.py`: genera 3 categorías, 9 productos y sus imágenes locales.
- `accounts/`: app del Laboratorio 14.
  - `serializers.py`: `UserSerializer` con `name` compuesto (`first_name + last_name`).
  - `views.py`: `LoginView` (valida credenciales y entrega identidad + token), `MeView` y `LogoutView` (borra los tokens del usuario).
- `orders/`: app del Laboratorio 14.
  - `models.py`: `Order` (usuario, fecha, estado, total) y `OrderItem` (producto, cantidad, `unit_price` del momento de la compra).
  - `serializers.py`: recibe solo `product_id` y `quantity`, calcula el total, descuenta stock con `UPDATE` condicional y responde `409` si no alcanza.
  - `views.py`: `OrderViewSet` con `IsAuthenticated` y filtro `user=request.user`.
  - `admin.py`: `OrderItemInline` muestra las líneas dentro del pedido.
  - `tests.py`: 6 pruebas de ingreso, permisos, total/stock, última unidad y aislamiento por usuario.

### Cliente (`cinemax-lab10-componentes-eventos-lab11-comunicacion-componentes/`)

- `src/services/apiClient.js`: instancia única de Axios, cabecera `Authorization: Token <token>` y normalización de errores de red vs. API.
- `src/services/sessionStorage.js`: guarda/limpia token y usuario en `localStorage`.
- `src/services/authService.js`, `orderService.js`, `categoryService.js`, `productService.js`, `examService.js`: acceso a la API.
- `src/components/AuthProvider/`: sesión global, validación con `/auth/me/` al arrancar.
- `src/components/CartProvider/`: carrito compartido, persistido en `localStorage`, con agregar/cambiar/quitar y contador.
- `src/components/RequireAuth/`: redirige a `/login` conservando la ruta de origen.
- `src/components/StoreHeader/`, `StoreFooter/`, `StoreLayout/`: cabecera con identidad, contador y cierre de sesión.
- `src/pages/StoreCatalogPage`, `ProductDetailPage`, `CartPage`, `LoginPage`, `MyOrdersPage`: pantallas de la tienda.
- `src/pages/LegacyLabsPage/`: laboratorios anteriores en `/labs`.
- Ningún componente importa Axios ni escribe URLs: todo pasa por los servicios.

## Endpoints

| Recurso | URL | Permiso / filtrado |
| --- | --- | --- |
| Ingreso | `POST http://127.0.0.1:8000/api/auth/login/` | Público. Devuelve `{ token, user }`. |
| Identidad | `GET http://127.0.0.1:8000/api/auth/me/` | Requiere token. |
| Salir | `POST http://127.0.0.1:8000/api/auth/logout/` | Requiere token. Borra los tokens del usuario. |
| Pedidos | `GET/POST http://127.0.0.1:8000/api/orders/` | `IsAuthenticated`. El listado solo incluye los pedidos del usuario. |
| Exámenes | `http://127.0.0.1:8000/api/exams/` | — |
| Categorías | `http://127.0.0.1:8000/api/categories/` | `?search=` |
| Productos | `http://127.0.0.1:8000/api/products/` | `?category=<id>`, `?search=` |
| Imágenes | `http://127.0.0.1:8000/media/products/<archivo>` | — |

`POST /api/orders/` recibe `{ "items": [{ "product_id": 1, "quantity": 2 }] }`. El precio y el
total los calcula el servidor. Sin stock responde `409` con `detail`, `product_id` y `available`.

## Levantar ambos proyectos

```powershell
cd Lab08_DRF-main
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py seed_catalog
python manage.py createsuperuser   # si aún no existe
python manage.py check
python manage.py runserver 127.0.0.1:8000
```

```powershell
cd cinemax-lab10-componentes-eventos-lab11-comunicacion-componentes
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Pruebas del servidor:

```powershell
cd Lab08_DRF-main
python manage.py test orders -v 2
```

Base de la API en un solo sitio: `import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api'`.

Orígenes CORS permitidos: `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:3000`, `http://127.0.0.1:3000` (sin comodines).

## Datos de prueba

- 3 categorías: Electronics, Home and Kitchen, Sports and Outdoors.
- 10 productos con imagen local (los 9 de la semilla más `Limited Edition Webcam`, con stock 1 para la prueba de la última unidad).
- Cuentas de demostración creadas en el administrador (no están codificadas en la aplicación):

| Usuario | Contraseña | Uso |
| --- | --- | --- |
| `ana.torres` | `Lab14Demo!2026` | Cliente principal de las evidencias. |
| `carlos.ruiz` | `Lab14Demo!2026` | Segundo cliente para la prueba de aislamiento. |
| `admin` | `AdminLab14!2026` | Administrador (`/admin`). |

## Rutas del cliente

| Ruta | Pantalla | Acceso |
| --- | --- | --- |
| `/` | Catálogo | Público |
| `/products/:id` | Detalle del producto | Público |
| `/cart` | Carrito y total provisional | Público |
| `/login` | Ingreso | Público |
| `/orders` | Mis pedidos | Requiere sesión |
| `/labs` | Laboratorios anteriores | Público |

## Evidencias del Laboratorio 14

- Informe completo en español: [`docs_evidencias/evidencias-lab14/INFORME-LAB14.docx`](docs_evidencias/evidencias-lab14/INFORME-LAB14.docx) (Word) o [`docs_evidencias/evidencias-lab14/INFORME-LAB14.md`](docs_evidencias/evidencias-lab14/INFORME-LAB14.md) (Markdown)
- 31 capturas numeradas: catálogo, detalle, carrito, ingreso, pedidos, última unidad, administrador, API, pruebas y estructura del proyecto.
- Respuestas reales: `docs_evidencias/evidencias-lab14/api-responses.json` y `docs_evidencias/evidencias-lab14/pruebas-backend.txt`.
