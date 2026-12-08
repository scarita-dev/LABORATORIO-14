# Laboratorio 14 — Componentes, autenticación y pedidos en la tienda

**Nombre del alumno:** Sofia Cindell Carita Quispe
**Título del desarrollo:** Tienda en línea con autenticación por token, carrito compartido y pedidos
**Semana:** 14
**Docente:** Michael Montgomery Rosell
**Fecha:** 5 de diciembre de 2026
**Proyecto base:** `SEMANA-13-14_LAB-lab14-ecommerce-structure` (semana 14)

---

## 1. Resumen del desarrollo

Sobre el proyecto base se agregaron dos aplicaciones de Django y un conjunto de
componentes de React:

| Capa | Aplicación / carpeta | Responsabilidad |
| --- | --- | --- |
| Servidor | `Lab08_DRF-main/accounts/` | Ingreso con `username`/`password`, identidad y token de DRF, cierre de sesión. |
| Servidor | `Lab08_DRF-main/orders/` | Modelos `Order` y `OrderItem`, cálculo del total, descuento de stock y listado por usuario. |
| Servidor | `Lab08_DRF-main/config/` | Registro de apps, `TokenAuthentication`, rutas `/api/auth/...` y `/api/orders/`. |
| Cliente | `cinemax-.../src/components/AuthProvider/` | Estado global de la sesión, validación del token guardado. |
| Cliente | `cinemax-.../src/components/CartProvider/` | Carrito compartido, persistido y con contador. |
| Cliente | `cinemax-.../src/pages/Store*`, `ProductDetailPage`, `CartPage`, `LoginPage`, `MyOrdersPage` | Pantallas de la tienda y rutas. |
| Cliente | `cinemax-.../src/services/` | `apiClient` con cabecera `Authorization`, `authService`, `orderService`. |

La tienda se sirve en la ruta raíz `/`; los laboratorios anteriores siguen disponibles en `/labs`,
de modo que no se perdió ninguna funcionalidad de las semanas previas.

### 1.1 Reparto servidor / cliente

| Necesidad | Dónde se resuelve | Detalle |
| --- | --- | --- |
| Validar usuario y contraseña | Servidor | `LoginView` usa `authenticate()` de Django. |
| Entregar identidad y token | Servidor | Responde `{ token, user }`; el token sale de `Token.objects.get_or_create`. |
| Guardar la sesión | Cliente | `localStorage` (`ecommerce:token`, `ecommerce:user`) y estado de React. |
| Enviar la identidad | Cliente | Interceptor de Axios agrega `Authorization: Token <token>`. |
| Exigir identidad en pedidos | Servidor | `OrderViewSet` tiene `permission_classes = [IsAuthenticated]`. |
| Ocultar pantallas privadas | Cliente | Componente `RequireAuth` redirige a `/login`. |
| Calcular el total | Servidor | Lee `Product.price` en ese momento; el cliente nunca envía precios. |
| Descontar stock | Servidor | Actualización condicional dentro de `transaction.atomic()`. |
| Estado inicial del pedido | Servidor | `Order.Status.PENDING` (`"pending"` → `"Pending payment"`). |
| Listar pedidos | Servidor | `get_queryset()` filtra `user=request.user`. |
| Persistir el carrito | Cliente | `localStorage` (`ecommerce:cart`) y estado compartido. |

---

## 2. Modelos `Order` y `OrderItem`

**Captura del resultado**

![Modelos del pedido](28-codigo-modelos-pedido.png)

**Código** (`Lab08_DRF-main/orders/models.py`)

```python
class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending payment'
        PAID = 'paid', 'Paid'
        CANCELLED = 'cancelled', 'Cancelled'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        related_name='orders',
        on_delete=models.CASCADE,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    total = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal('0.00'))


class OrderItem(models.Model):
    order = models.ForeignKey(Order, related_name='items', on_delete=models.CASCADE)
    product = models.ForeignKey(Product, related_name='order_items', on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)

    # The price is copied at purchase time so later catalog changes do not
    # rewrite the history of a confirmed order.
```

**Explicación**
`Order` guarda el usuario, la fecha automática, el estado y el total. `OrderItem` guarda el
producto, la cantidad y el precio unitario **del momento de la compra**; por eso `unit_price`
es una copia y no una consulta al catálogo. `on_delete=PROTECT` en el producto evita borrar un
artículo que ya forma parte de un pedido.

**Casos de prueba**
- Crear un pedido desde el administrador con dos líneas → el total se calcula al guardar el
  serializador y las líneas quedan visibles como bloque inline (evidencias 19 y 20).
- Cambiar el precio del producto después de la compra → el pedido conserva `unit_price`.

**Migración y administrador**

![Pedidos en el administrador](19-admin-pedidos.png)

![Líneas del pedido como bloque inline](20-admin-pedido-lineas-inline.png)

**Explicación**
`OrderItemInline` está registrado dentro de `OrderAdmin`, de modo que el pedido muestra sus
líneas en el mismo formulario. La migración `orders/migrations/0001_initial.py` crea ambas
tablas y sus relaciones.

---

## 3. Ingreso con identidad y token

**Endpoints**

| Método | Ruta | Permiso | Respuesta correcta | Respuesta de error |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/login/` | Público | `200 { token, user }` | `401 { detail: "Invalid username or password." }` |
| `GET` | `/api/auth/me/` | Token | `200 { id, username, ..., name }` | `401` |
| `POST` | `/api/auth/logout/` | Token | `204` y se borran los tokens del usuario | `401` |

**Código** (`Lab08_DRF-main/accounts/views.py`)

![API de ingreso](31-codigo-api-login.png)

```python
class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        username = (request.data.get('username') or '').strip()
        password = request.data.get('password') or ''
        user = authenticate(request, username=username, password=password)

        if user is None:
            return Response(
                {'detail': 'Invalid username or password.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        token, _ = Token.objects.get_or_create(user=user)
        return Response({'token': token.key, 'user': UserSerializer(user).data})
```

**Explicación**
La vista no devuelve el token de cualquiera: primero valida las credenciales con Django y solo
entonces crea o recupera el token del usuario autenticado. `authentication_classes = []` evita
que una cabecera vieja interfiera con el ingreso. `logout` elimina los tokens del usuario, así
que la sesión del navegador queda inservible en el servidor.

### 3.1 Ingreso correcto

![Ingreso correcto en la API](21-api-login-exitoso.png)

**Resultado:** `HTTP 200`, `user.name = "Ana Torres"` y un token de DRF (enmascarado en la
captura). Es la misma respuesta que consume el formulario de React.

### 3.2 Ingreso fallido

![Ingreso fallido en la API](22-api-login-fallido.png)

**Resultado:** `HTTP 401` con `detail: "Invalid username or password."`. No se entrega token.
**Caso de prueba:** escribir una contraseña incorrecta en `/login` y comprobar el mensaje
«Invalid username or password.» (evidencia 09).

### 3.3 Formulario controlado y mensaje de error

![Formulario de ingreso](08-login-formulario.png)

![Mensaje de error del formulario](09-login-error.png)

**Código** (`cinemax-.../src/pages/LoginPage/LoginPage.jsx`)

```jsx
const [form, setForm] = useState({ username: '', password: '' })
const [error, setError] = useState(null)

const handleChange = (event) => {
  const { name, value } = event.target
  setForm((current) => ({ ...current, [name]: value }))
  setError(null)
}

const handleSubmit = async (event) => {
  event.preventDefault()
  setSubmitting(true)
  try {
    await signIn(form)
    navigate(from, { replace: true })
  } catch (requestError) {
    const described = describeRequestError(requestError)
    setError(
      described.status === 401
        ? 'Invalid username or password.'
        : described.message,
    )
  } finally {
    setSubmitting(false)
  }
}
```

**Explicación**
El formulario es controlado: cada `input` lee su valor de `form` y lo actualiza con
`handleChange`. El mensaje de error se guarda en estado y se muestra en un `role="alert"`.
Al iniciar sesión se navega a la ruta de origen (`from`) para volver, por ejemplo, al carrito.

**Casos de prueba**
- Usuario `ana.torres` y contraseña correcta → sesión iniciada y cabecera con «Hi, Ana Torres».
- Usuario correcto y contraseña incorrecta → `401` y mensaje visible, sin sesión.
- Campos vacíos → el botón permanece deshabilitado.

### 3.4 Identidad en el estado y en el navegador

**Código** (`src/components/AuthProvider/AuthProvider.jsx` y `src/services/sessionStorage.js`)

```jsx
const [session, setSession] = useState(loadSession)

const signIn = useCallback(async (credentials) => {
  const nextSession = await authService.login(credentials)
  setSession(nextSession)
  return nextSession
}, [])

const signOut = useCallback(async () => {
  try {
    await authService.logout()
  } finally {
    setSession(null)
  }
}, [])
```

```js
export function saveSession({ token, user }) {
  localStorage.setItem('ecommerce:token', token)
  localStorage.setItem('ecommerce:user', JSON.stringify(user))
}
```

**Explicación**
La identidad vive en el `AuthContext` y se replica en `localStorage` para sobrevivir a una
recarga. Al arrancar, el proveedor llama a `/auth/me/` para validar el token guardado; si el
token ya no sirve, el interceptor de Axios borra la sesión.

### 3.5 Cabecera `Authorization`

**Código** (`src/services/apiClient.js`)

```js
apiClient.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) {
    config.headers.Authorization = `Token ${token}`
  }
  return config
})
```

**Explicación**
Todas las peticiones que necesitan identidad llevan la cabecera sin que cada componente tenga
que acordarse. La evidencia 23 demuestra que el servidor rechaza la petición cuando la cabecera
no está:

![Pedidos sin token](23-api-pedidos-sin-token.png)

**Resultado:** `HTTP 401` con `Authentication credentials were not provided.`

### 3.6 Nombre del usuario y cierre de sesión en la cabecera

![Cabecera con identidad y opción de salir](11-cabecera-usuario-y-salir.png)

**Explicación**
`StoreHeader` lee el usuario del contexto y muestra `Hi, {user.name}` junto al botón
`Sign out`. Al salir se navega al catálogo y se borra el token del navegador y del servidor.

---

## 4. Enrutado y rutas protegidas

**Código** (`src/App.jsx`)

```jsx
<Routes>
  <Route element={<StoreLayout />}>
    <Route index element={<StoreCatalogPage />} />
    <Route path="products/:productId" element={<ProductDetailPage />} />
    <Route path="cart" element={<CartPage />} />
    <Route path="login" element={<LoginPage />} />
    <Route element={<RequireAuth />}>
      <Route path="orders" element={<MyOrdersPage />} />
    </Route>
  </Route>
  <Route path="labs" element={<LegacyLabsPage />} />
  <Route path="*" element={<Navigate to="/" replace />} />
</Routes>
```

```jsx
function RequireAuth() {
  const { isAuthenticated } = useAuth()
  const location = useLocation()

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return <Outlet />
}
```

**Explicación**
El catálogo, el detalle, el carrito y el ingreso son públicos. `/orders` está dentro de
`RequireAuth`: sin sesión redirige a `/login` y recuerda la ruta de origen. La protección del
cliente es solo de interfaz; la verdadera barrera está en el servidor con `IsAuthenticated`.

**Caso de prueba:** iniciar sesión, abrir `/orders`, pulsar `Sign out` y volver a escribir
`/orders` → la aplicación muestra `/login`.

![Ruta protegida redirigida al ingreso](18-ruta-protegida-redirige-al-login.png)

---

## 5. Carrito compartido y persistente

**Captura del resultado**

![Catálogo de la tienda](01-catalogo-tienda.png)

**Código** (`src/components/CartProvider/CartProvider.jsx`)

![Código del carrito compartido](30-codigo-carrito-compartido.png)

```jsx
const [items, setItems] = useState(loadCartItems)

useEffect(() => {
  localStorage.setItem('ecommerce:cart', JSON.stringify(items))
}, [items])

const addItem = useCallback((product, quantity = 1) => {
  setItems((current) => {
    const existing = current.find((item) => item.id === product.id)
    if (existing) {
      return current.map((item) =>
        item.id === product.id
          ? { ...item, quantity: Math.min(item.quantity + quantity, product.stock) }
          : item,
      )
    }
    return [...current, { ...product, quantity: Math.min(quantity, product.stock) }]
  })
}, [])

const updateQuantity = useCallback((productId, quantity) => {
  setItems((current) =>
    current.map((item) =>
      item.id === productId
        ? { ...item, quantity: Math.max(1, Math.min(quantity, item.stock || 1)) }
        : item,
    ),
  )
}, [])

const removeItem = useCallback((productId) => {
  setItems((current) => current.filter((item) => item.id !== productId))
}, [])
```

**Explicación**
El carrito vive en `CartContext`, por encima de las rutas. Cualquier pantalla (catálogo,
detalle, cabecera, carrito) ve los mismos datos. Cada cambio se escribe en `localStorage`, así
que una recarga no pierde el contenido. Las cantidades se limitan al stock conocido para no
ofrecer una compra imposible; aun así, la validación definitiva ocurre en el servidor.

**Casos de prueba**

| Acción | Resultado esperado | Evidencia |
| --- | --- | --- |
| Agregar desde el detalle | Contador de la cabecera sube a 1 | 03 |
| Agregar otro producto desde el catálogo | Contador sube a 2 | 04 |
| Recargar la página | El contador sigue en 2 | 05 |
| Abrir el carrito | Dos líneas y subtotal provisional | 06 |
| Cambiar cantidad a 2 | Subtotal recalculado | 07 |
| Quitar una línea | La línea desaparece y el contador baja | — |

![Detalle del producto](02-detalle-producto.png)

![Producto agregado al carrito](03-detalle-agregado-al-carrito.png)

![Segundo producto agregado](04-catalogo-segundo-producto.png)

![Carrito persistente tras recargar](05-carrito-persistente-tras-recarga.png)

---

## 6. Página del carrito y total provisional

![Carrito con total provisional](06-carrito-total-provisional.png)

![Cantidad actualizada en el carrito](07-carrito-cantidad-actualizada.png)

**Explicación**
El resumen muestra unidades y subtotal calculado con los precios que el cliente conoce. Ese
total es **provisional**: el texto de la pantalla lo advierte y el cliente no envía precios.
El importe definitivo lo calcula el servidor al crear el pedido.

---

## 7. Creación del pedido

**Código del cliente** (`src/services/orderService.js`)

```js
export async function createOrder(items) {
  const response = await apiClient.post('/orders/', {
    items: items.map(({ productId, quantity }) => ({
      product_id: productId,
      quantity,
    })),
  })
  return response.data
}
```

**Código del servidor** (`orders/serializers.py`)

![Serializador de pedidos](29-codigo-serializador-pedido.png)

```python
with transaction.atomic():
    products = {
        product.id: product
        for product in Product.objects.select_for_update().filter(id__in=product_ids)
    }

    order = Order.objects.create(user=user, total=Decimal('0.00'))
    total = Decimal('0.00')

    for line in lines:
        product = products[line['product_id']]
        quantity = line['quantity']

        updated = Product.objects.filter(
            pk=product.pk,
            stock__gte=quantity,
        ).update(stock=F('stock') - quantity)

        if not updated:
            available = Product.objects.values_list('stock', flat=True).get(pk=product.pk)
            raise InsufficientStock({
                'detail': f'Only {available} unit(s) of "{product.name}" left in stock.',
                'product_id': product.pk,
                'available': available,
            })

        OrderItem.objects.create(
            order=order,
            product=product,
            quantity=quantity,
            unit_price=product.price,
        )
        total += product.price * quantity

    order.total = total
    order.save(update_fields=['total'])
```

**Explicación**
El servidor ignora cualquier precio del cliente: lee `product.price`, multiplica por la
cantidad, guarda `unit_price` y suma el total. El pedido nace con estado `pending`. Si un
producto no existe responde `400`; si no hay stock responde `409` y la transacción revierte todo
(el pedido y las líneas no quedan a medias).

**Resultado de la API**

![Pedido creado en la API](24-api-crear-pedido.png)

`HTTP 201`, `total: "99.90"`, `status: "pending"`, `unit_price: "49.95"`, `subtotal: "99.90"`.
El cuerpo enviado solo tenía `product_id` y `quantity`.

**Resultado en la interfaz**

![Pedido creado desde el carrito](12-pedido-creado-mis-pedidos.png)

**Caso de prueba:** confirmar el carrito con sesión iniciada → el carrito se vacía y se navega
a `/orders` con el aviso «Order #N was created successfully.».

---

## 8. Mis pedidos: solo los del usuario autenticado

![Historial de pedidos del usuario](17-mis-pedidos-historial.png)

**Código** (`orders/views.py`)

```python
class OrderViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return (
            Order.objects.filter(user=self.request.user)
            .prefetch_related('items__product')
            .order_by('-created_at')
        )
```

**Explicación**
El filtro `user=request.user` se aplica en el servidor, no en el cliente. Aunque alguien llame
directamente a `/api/orders/1/` con el token de otra persona, obtiene `404` porque el objeto no
pertenece a su consulta. Cada pedido muestra fecha, estado, líneas, cantidades, precios y total.

**Caso de prueba:** iniciar sesión con `ana.torres`, crear un pedido y luego entrar con
`carlos.ruiz` → Carlos no ve el pedido de Ana (prueba automática
`test_orders_only_list_the_authenticated_user`).

---

## 9. Prueba de la última unidad

**Escenario:** un producto con `stock = 1` (Limited Edition Webcam). Dos clientes lo ven
disponible; el primero confirma el pedido y el segundo intenta comprar la misma unidad.

![Producto con una sola unidad](13-ultima-unidad-producto.png)

![Primer cliente compra la última unidad](14-ultima-unidad-primer-pedido.png)

![Segundo cliente todavía ve stock 1](15-ultima-unidad-carrito-segundo-intento.png)

![Segundo pedido rechazado con 409](16-ultima-unidad-segundo-pedido-rechazado.png)

**Resultado del segundo intento**

```text
Order not created
Only 0 unit(s) of "Limited Edition Webcam" left in stock.
Units left in stock: 0
```

![Respuesta 409 de la API](25-api-ultima-unidad-409.png)

**Explicación**
El segundo cliente conserva en su navegador el catálogo viejo (stock 1), porque el carrito y la
lista se cargaron antes. Al confirmar, el servidor no confía en ese dato: la actualización
`filter(pk=..., stock__gte=quantity).update(...)` afecta **cero filas** cuando ya no hay
unidades, y la vista responde `409 Conflict` con el stock real. El pedido no se crea y el stock
nunca queda negativo.

### 9.1 Justificación del momento de descontar stock

| Momento | Ventaja | Riesgo |
| --- | --- | --- |
| Al agregar al carrito | Reserva temprana | Un carrito abandonado bloquea stock ajeno; el carrito vive en el navegador y no es una reserva real. |
| **Al confirmar el pedido** | Solo se descuenta lo que realmente se compra | Dos confirmaciones simultáneas deben resolverse en el servidor. |

Se eligió descontar **al confirmar**. El carrito es una intención de compra, no una reserva; si
se descontara al agregar, cualquier visitante podría agotar el catálogo sin pagar. Para cubrir el
riesgo de la confirmación simultánea se usa una transacción y una actualización condicional.

### 9.2 Concurrencia

1. `transaction.atomic()` agrupa la creación del pedido, las líneas y el stock: si una línea
   falla, se revierte todo.
2. `select_for_update()` bloquea las filas de producto durante la transacción en motores que lo
   soportan (PostgreSQL/MySQL). En SQLite el bloqueo es de escritura.
3. La condición `stock__gte=quantity` dentro del `UPDATE` hace que la base de datos decida: si
   otra transacción ya descontó, se actualizan cero filas y se lanza `409`.
4. El total se calcula con los precios leídos en el servidor, no con los del cliente.

Esta combinación evita el clásico «leer 1, restar 1, guardar 0» cuando dos peticiones leen el
mismo stock antes de escribir.

---

## 10. Pruebas automáticas del servidor

**Captura del resultado**

![Pruebas del servidor](26-pruebas-backend.png)

**Comando**

```powershell
python manage.py test orders -v 2
```

**Resultado:** `Ran 6 tests ... OK`.

| # | Prueba | Qué comprueba |
| --- | --- | --- |
| 1 | `test_login_returns_identity_and_token` | `200`, token presente, `username` y `name` correctos. |
| 2 | `test_login_with_wrong_password_returns_401` | `401` y mensaje «Invalid username or password.». |
| 3 | `test_orders_require_authentication` | `/api/orders/` sin token responde `401`. |
| 4 | `test_create_order_calculates_total_and_decrements_stock` | `201`, total `10.00`, estado `pending`, stock baja a 0. |
| 5 | `test_second_order_for_last_unit_returns_409` | Primero `201`, segundo `409`, stock sigue en 0. |
| 6 | `test_orders_only_list_the_authenticated_user` | El listado solo contiene los pedidos del usuario del token. |

También se verificó el proyecto completo con `python manage.py check` (sin errores), las
migraciones con `python manage.py migrate` y el catálogo con `python manage.py seed_catalog`
(3 categorías y 10 productos).

### 10.1 Casos de prueba manuales (interfaz)

| Caso | Pasos | Resultado obtenido |
| --- | --- | --- |
| Catálogo | Abrir `/` | 10 productos y filtros por categoría. |
| Detalle | Pulsar `View` en un producto | Precio, stock, selector de cantidad y botones. |
| Agregar | Pulsar `Add to cart` | Aviso y contador actualizado. |
| Persistencia | Recargar el navegador | El carrito y su contador se mantienen. |
| Cambiar cantidad | Usar `+`/`−` o el campo numérico | Subtotal recalculado y límite por stock. |
| Quitar | Pulsar `Remove` | Línea eliminada y contador actualizado. |
| Ingreso fallido | Contraseña incorrecta | Mensaje de error, sin sesión. |
| Ingreso correcto | `ana.torres` / `Lab14Demo!2026` | Cabecera con nombre y `Sign out`. |
| Pedido | Confirmar con sesión | Pedido creado, carrito vacío, aviso en `/orders`. |
| Ruta privada | Cerrar sesión y abrir `/orders` | Redirección a `/login`. |
| Última unidad | Dos clientes, stock 1 | El segundo recibe `409` y mensaje con 0 unidades. |

---

## 11. Estructura del proyecto

![Estructura del proyecto en el editor](27-estructura-proyecto.png)

```text
SEMANA-13-14_LAB-lab14-ecommerce-structure/
├─ Lab08_DRF-main/                 # Servidor Django + DRF
│  ├─ accounts/                    # Login, me, logout
│  ├─ orders/                      # Order, OrderItem, serializer, tests
│  ├─ catalog/                     # Catálogo del proyecto base
│  └─ config/                      # settings y urls
└─ cinemax-lab10-.../              # Cliente React + Vite
   └─ src/
      ├─ components/AuthProvider/  # Sesión global
      ├─ components/CartProvider/  # Carrito compartido
      ├─ components/RequireAuth/   # Protección de rutas
      ├─ components/StoreHeader/   # Identidad + contador + salir
      ├─ pages/StoreCatalogPage/   # Catálogo
      ├─ pages/ProductDetailPage/  # Detalle
      ├─ pages/CartPage/           # Carrito y total provisional
      ├─ pages/LoginPage/          # Formulario controlado
      ├─ pages/MyOrdersPage/       # Pedidos del usuario
      └─ services/                 # apiClient, authService, orderService
```

---

## 12. Cómo ejecutar

**Servidor**

```powershell
cd Lab08_DRF-main
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py seed_catalog
python manage.py createsuperuser   # si aún no existe
python manage.py runserver 127.0.0.1:8000
```

**Cliente**

```powershell
cd cinemax-lab10-componentes-eventos-lab11-comunicacion-componentes
npm install
npm run dev
```

Abrir `http://127.0.0.1:5173/`. La URL de la API se puede cambiar con `VITE_API_URL`.

**Cuentas de demostración**

| Usuario | Contraseña | Uso |
| --- | --- | --- |
| `ana.torres` | `Lab14Demo!2026` | Cliente de las evidencias. |
| `carlos.ruiz` | `Lab14Demo!2026` | Segundo cliente (prueba de aislamiento). |
| `admin` | `AdminLab14!2026` | Administrador (`/admin`). |

---

## 13. Conclusiones

- La autenticación por token separa claramente identidad (usuario) de credencial (token), y el
  token se envía en una sola cabecera gracias al interceptor.
- Ocultar `/orders` en React mejora la experiencia, pero la seguridad real está en
  `IsAuthenticated` y en el filtro por usuario del servidor.
- El carrito compartido evita duplicar estado entre pantallas y su persistencia hace que una
  recarga no arruine la compra.
- Calcular el total en el servidor impide que un cliente manipule precios, y descontar stock al
  confirmar con una actualización condicional resuelve la última unidad sin números negativos.
- Las 6 pruebas automáticas cubren los caminos críticos: ingreso correcto/fallido, exigencia de
  identidad, cálculo y descuento, última unidad y aislamiento entre usuarios.

---

## Anexo — Índice de evidencias

| Archivo | Contenido |
| --- | --- |
| `01-catalogo-tienda.png` | Catálogo de la tienda. |
| `02-detalle-producto.png` | Detalle del producto. |
| `03-detalle-agregado-al-carrito.png` | Producto agregado desde el detalle. |
| `04-catalogo-segundo-producto.png` | Segundo producto agregado. |
| `05-carrito-persistente-tras-recarga.png` | Carrito tras recargar. |
| `06-carrito-total-provisional.png` | Carrito y total provisional. |
| `07-carrito-cantidad-actualizada.png` | Cantidad modificada. |
| `08-login-formulario.png` | Formulario de ingreso. |
| `09-login-error.png` | Error de credenciales. |
| `10-carrito-con-sesion-iniciada.png` | Carrito con sesión. |
| `11-cabecera-usuario-y-salir.png` | Cabecera con nombre y salir. |
| `12-pedido-creado-mis-pedidos.png` | Pedido creado. |
| `13-ultima-unidad-producto.png` | Producto con stock 1. |
| `14-ultima-unidad-primer-pedido.png` | Primer pedido por la última unidad. |
| `15-ultima-unidad-carrito-segundo-intento.png` | Segundo cliente con stock viejo. |
| `16-ultima-unidad-segundo-pedido-rechazado.png` | Rechazo por falta de stock. |
| `17-mis-pedidos-historial.png` | Historial del usuario. |
| `18-ruta-protegida-redirige-al-login.png` | Redirección de ruta protegida. |
| `19-admin-pedidos.png` | Pedidos en el administrador. |
| `20-admin-pedido-lineas-inline.png` | Líneas inline del pedido. |
| `21-api-login-exitoso.png` | Login correcto (API). |
| `22-api-login-fallido.png` | Login fallido (API). |
| `23-api-pedidos-sin-token.png` | Pedidos sin token. |
| `24-api-crear-pedido.png` | Creación de pedido (API). |
| `25-api-ultima-unidad-409.png` | Conflicto 409 por última unidad. |
| `26-pruebas-backend.png` | Salida de las 6 pruebas. |
| `27-estructura-proyecto.png` | Estructura del proyecto. |
| `28-codigo-modelos-pedido.png` | Código de `models.py`. |
| `29-codigo-serializador-pedido.png` | Código de `serializers.py`. |
| `30-codigo-carrito-compartido.png` | Código de `CartProvider.jsx`. |
| `31-codigo-api-login.png` | Código de la API de login. |

Los archivos `api-responses.json`, `captura-resultados.json` y `pruebas-backend.txt` contienen
las respuestas y salidas reales usadas para generar las capturas.
