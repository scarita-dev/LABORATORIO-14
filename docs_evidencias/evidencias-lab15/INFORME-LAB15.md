# Laboratorio 15 — Seguridad en una aplicación de comercio electrónico

**Nombre del alumno:** Sofia Cindell Carita Quispe
**Título del desarrollo:** Aseguramiento de la tienda CineMax con JWT, permisos granulares e integridad de precios
**Semana:** 15
**Docente:** Michael Montgomery Rosell
**Fecha:** 7 de diciembre de 2026
**Proyecto base:** `LABORATORIO-14-feature-lab14-ecommerce` (Laboratorio 14)
**Rama sugerida:** `feature/lab15-seguridad`

---

## 1. Resumen del desarrollo

El Laboratorio 14 dejó una tienda funcional con autenticación por token de DRF, carrito
compartido, pedidos y descuento de stock. El Laboratorio 15 convierte esa base en una
aplicación con un modelo de seguridad explícito:

| Capa | Archivo / carpeta | Cambio de seguridad |
| --- | --- | --- |
| Servidor | `Lab08_DRF-main/config/settings.py` | JWT con SimpleJWT, permiso global `IsAuthenticated`, tiempos de vida, rotación y blacklist, variables de entorno y cabeceras de seguridad. |
| Servidor | `Lab08_DRF-main/accounts/` | Obtención y refresco de tokens JWT, identidad, cierre de sesión con revocación del refresh token. |
| Servidor | `Lab08_DRF-main/config/permissions.py` | Permiso reutilizable `IsAdminOrReadOnly` (lectura pública, escritura solo para `is_staff`). |
| Servidor | `Lab08_DRF-main/catalog/views.py` | Catálogo de lectura pública y escritura restringida al personal. |
| Servidor | `Lab08_DRF-main/orders/views.py` | Pedidos solo con JWT y `queryset` filtrado por `request.user` (anti-IDOR). |
| Servidor | `Lab08_DRF-main/orders/serializers.py` | El total se recalcula desde `Product.price`; cualquier total o precio enviado por el cliente se descarta. |
| Servidor | `Lab08_DRF-main/orders/tests.py`, `catalog/tests.py` | 24 pruebas automatizadas de autenticación, permisos, integridad y aislamiento. |
| Cliente | `src/services/sessionStorage.js` | Única fuente de verdad para `access`, `refresh` y el usuario. |
| Cliente | `src/services/apiClient.js` | Interceptores de petición y respuesta: `Bearer`, refresco automático, reintento y cierre de sesión. |
| Cliente | `src/services/authService.js` | Login, logout revocando el refresh y lectura de identidad. |
| Cliente | `.env`, `.env.example` | URL de la API fuera del código. |
| Entorno | `Lab08_DRF-main/.env`, `.env.example` | Secretos, depuración, hosts y CORS fuera del repositorio. |

La tienda conserva las pantallas y funcionalidades del Laboratorio 14. Los laboratorios
anteriores siguen accesibles en `/labs`; su API de exámenes mantiene lectura pública y ahora
también exige personal para escribir.

---

## 2. Autenticación JWT en el backend

### 2.1 Dependencias

`Lab08_DRF-main/requirements.txt`

```text
Django>=5.2,<6
djangorestframework>=3.16,<4
djangorestframework-simplejwt>=5.5,<6
python-dotenv>=1.0,<2
django-cors-headers>=4.9,<5
django-filter>=25,<27
Pillow>=11,<14
```

Se agregaron `djangorestframework-simplejwt` para los tokens firmados y `python-dotenv` para
leer `.env` antes de construir los ajustes. `rest_framework.authtoken` se retiró de
`INSTALLED_APPS`: el token opaco del Laboratorio 14 quedó reemplazado por JWT y ya no existe
una segunda vía de autenticación que auditar.

### 2.2 Configuración de SimpleJWT

`Lab08_DRF-main/config/settings.py` (fragmento)

```python
load_dotenv(BASE_DIR / '.env')

SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY')
if not SECRET_KEY:
    raise ImproperlyConfigured(
        'DJANGO_SECRET_KEY is not set. Copy Lab08_DRF-main/.env.example '
        'to Lab08_DRF-main/.env and fill in a private value.'
    )

DEBUG = env_flag('DJANGO_DEBUG', default=False)

REST_FRAMEWORK = {
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 5,
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ],
    # Secure by default: a new endpoint is protected unless it opts out.
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    ...
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(
        minutes=int(os.environ.get('JWT_ACCESS_MINUTES', '15')),
    ),
    'REFRESH_TOKEN_LIFETIME': timedelta(
        days=int(os.environ.get('JWT_REFRESH_DAYS', '1')),
    ),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'UPDATE_LAST_LOGIN': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
    'USER_ID_CLAIM': 'user_id',
    'SIGNING_KEY': SECRET_KEY,
}
```

Decisiones y su motivo:

- **`IsAuthenticated` como permiso global.** Un endpoint nuevo nace cerrado. Las excepciones
  (catálogo y exámenes) se declaran de forma explícita con `IsAdminOrReadOnly`.
- **Access token de 15 minutos.** Reduce la ventana de uso de un token robado. El valor es
  configurable con `JWT_ACCESS_MINUTES` para no recompilar código al ajustar el entorno.
- **Refresh token de 1 día.** Permite una sesión de trabajo sin obligar a escribir la
  contraseña en cada petición; se puede ampliar con `JWT_REFRESH_DAYS`.
- **Rotación y blacklist.** Cada refresco emite un refresh nuevo y revoca el anterior. El
  logout agrega el refresh a la lista negra, por lo que una copia filtrada deja de servir.
- **`Bearer` como único esquema.** Se elimina la ambigüedad de `Token` y se alinea el cliente
  React con el estándar.

### 2.3 Rutas de obtención y refresco

`Lab08_DRF-main/accounts/urls.py`

```python
from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import LoginView, LogoutView, MeView

urlpatterns = [
    path('token/', LoginView.as_view(), name='token-obtain-pair'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('login/', LoginView.as_view(), name='auth-login'),
    path('me/', MeView.as_view(), name='auth-me'),
    path('logout/', LogoutView.as_view(), name='auth-logout'),
]
```

`config/urls.py` monta ese archivo en `/api/auth/`. `LoginView` hereda de
`TokenObtainPairView`, por lo que las rutas de obtención y refresco son exactamente las vistas
estándar de SimpleJWT; el serializador solo agrega datos de identidad a la respuesta.

`Lab08_DRF-main/accounts/serializers.py`

```python
class UserTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['username'] = user.username
        token['is_staff'] = user.is_staff
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data['user'] = UserSerializer(self.user).data
        return data
```

Respuesta real de `POST /api/auth/login/` (tokens enmascarados):

```json
{
  "refresh": "***redacted***",
  "access": "***redacted***",
  "user": {
    "id": 1,
    "username": "lab15_customer",
    "email": "",
    "first_name": "",
    "last_name": "",
    "name": "lab15_customer",
    "is_staff": false
  }
}
```

### 2.4 Cierre de sesión con revocación

`Lab08_DRF-main/accounts/views.py` (fragmento)

```python
class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get('refresh')
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                if str(token['user_id']) == str(request.user.pk):
                    token.blacklist()
            except TokenError:
                pass
        return Response(status=status.HTTP_204_NO_CONTENT)
```

Se verifica que el refresh pertenezca al usuario autenticado antes de revocarlo. Así un
cliente no puede invalidar la sesión de otra persona enviando un refresh ajeno.

---

## 3. Permisos granulares recurso por recurso

### 3.1 Permiso reutilizable

`Lab08_DRF-main/config/permissions.py`

```python
class IsAdminOrReadOnly(BasePermission):
    message = 'Only staff users can modify this resource.'

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        return bool(user and user.is_authenticated and user.is_staff)
```

- `GET`, `HEAD` y `OPTIONS` son públicos: el catálogo debe poder verse sin cuenta.
- `POST`, `PUT`, `PATCH` y `DELETE` exigen `is_staff`.
- Un cliente con JWT válido recibe **403**; una petición sin token recibe **401**.

### 3.2 Catálogo

`Lab08_DRF-main/catalog/views.py`

```python
class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.select_related('category').all().order_by('id')
    serializer_class = ProductSerializer
    permission_classes = [IsAdminOrReadOnly]
    pagination_class = None
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['category']
    search_fields = ['name', 'description', 'category__name']
```

`CategoryViewSet` aplica la misma regla. Los exámenes del Laboratorio 8
(`quiz/views.py`) también adoptan `IsAdminOrReadOnly` para no romper la lectura pública con el
nuevo permiso global, pero impedir escrituras anónimas.

### 3.3 Pedidos

`Lab08_DRF-main/orders/views.py`

```python
class OrderViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # Never expose Order.objects.all(): ownership is part of the filter.
        return (
            Order.objects.filter(user=self.request.user)
            .prefetch_related('items__product')
            .order_by('-created_at')
        )
```

No existe una ruta de pedidos global. Listar, crear y consultar siempre parte del usuario del
token. Tampoco se exponen `update` ni `destroy`: un pedido confirmado no se edita desde la API
del cliente.

---

## 4. Integridad de precios y aislamiento de pedidos

### 4.1 El total lo calcula el servidor

`Lab08_DRF-main/orders/serializers.py`

```python
class OrderCreateSerializer(serializers.Serializer):
    """The client sends product ids and quantities, never prices or totals.

    Only ``items`` is declared, so any extra key such as ``total``,
    ``unit_price``, ``status`` or ``user`` is silently discarded by DRF
    before validation. The real total is recomputed inside ``create`` from
    the current ``Product.price`` values in the database.
    """

    items = OrderLineInputSerializer(many=True, allow_empty=False)

    def create(self, validated_data):
        user = self.context['request'].user
        lines = validated_data['items']

        with transaction.atomic():
            products = {
                product.id: product
                for product in Product.objects.select_for_update().filter(
                    id__in=[line['product_id'] for line in lines]
                )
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
                    raise InsufficientStock(...)

                OrderItem.objects.create(
                    order=order,
                    product=product,
                    quantity=quantity,
                    unit_price=product.price,
                )
                total += product.price * quantity

            order.total = total
            order.save(update_fields=['total'])

        return order
```

El serializador **no declara** `total`, `subtotal`, `unit_price`, `price`, `status` ni `user`.
DRF solo procesa los campos declarados, de modo que esos valores se descartan antes de llegar a
la lógica de negocio. Aunque un atacante los envíe, el servidor:

1. bloquea las filas de producto con `select_for_update()` dentro de una transacción;
2. toma `Product.price` de la base de datos;
3. descuenta stock con un `UPDATE` condicional (`stock__gte=quantity`);
4. suma el total real y lo guarda en la orden.

La prueba `test_client_supplied_total_is_ignored` envía `total: "0.01"`, `unit_price: "0.01"` y
`status: "paid"`; la respuesta sigue siendo `total: "20.00"`, `status: "pending"` y
`unit_price: "10.00"`.

### 4.2 Prevención de IDOR

El filtro `Order.objects.filter(user=self.request.user)` es la defensa principal. Como DRF
busca el objeto dentro de ese `queryset`, un pedido de otro usuario no existe para el cliente
actual y la respuesta es **404**, no **403**. Ese detalle evita confirmar la existencia del
identificador ajeno.

```python
def get_queryset(self):
    return (
        Order.objects.filter(user=self.request.user)
        .prefetch_related('items__product')
        .order_by('-created_at')
    )
```

La prueba `test_retrieving_another_users_order_returns_404` crea un pedido con `lab15_second_customer`
y lo consulta con el token de `lab15_customer`: la API responde 404.

---

## 5. Manejo seguro de tokens y refresco automático en React

### 5.1 Un único módulo de sesión

`src/services/sessionStorage.js`

```javascript
export const ACCESS_TOKEN_KEY = 'ecommerce:access'
export const REFRESH_TOKEN_KEY = 'ecommerce:refresh'
export const USER_STORAGE_KEY = 'ecommerce:user'

export function getAccessToken() {
  return readStoredValue(ACCESS_TOKEN_KEY)
}

export function getRefreshToken() {
  return readStoredValue(REFRESH_TOKEN_KEY)
}

export function saveSession({ access, refresh, user }) {
  if (access) writeStoredValue(ACCESS_TOKEN_KEY, access)
  if (refresh) writeStoredValue(REFRESH_TOKEN_KEY, refresh)
  if (user) writeStoredValue(USER_STORAGE_KEY, JSON.stringify(user))
  // Lab 14 opaque token is no longer valid with JWT.
  removeStoredValue(LEGACY_TOKEN_KEY)
}

export function updateTokens({ access, refresh } = {}) {
  if (access) writeStoredValue(ACCESS_TOKEN_KEY, access)
  if (refresh) writeStoredValue(REFRESH_TOKEN_KEY, refresh)
}

export function clearSession() {
  removeStoredValue(ACCESS_TOKEN_KEY)
  removeStoredValue(REFRESH_TOKEN_KEY)
  removeStoredValue(USER_STORAGE_KEY)
  removeStoredValue(LEGACY_TOKEN_KEY)
}
```

Ningún componente lee `localStorage` para tokens. `AuthProvider` solo conserva el perfil
público del usuario y comprueba la existencia del access token a través de este módulo.

### 5.2 Interceptor de petición

`src/services/apiClient.js`

```javascript
apiClient.interceptors.request.use((config) => {
  const accessToken = getAccessToken()
  if (accessToken && !isAuthEndpoint(config.url)) {
    config.headers = config.headers || {}
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})
```

Todas las llamadas de `authService`, `orderService`, `productService`, `categoryService` y
`examService` salen por la misma instancia de Axios, por lo que ninguna URL ni cabecera queda
duplicada en componentes. Las rutas de autenticación se excluyen para que un token viejo no
bloquee un login nuevo.

### 5.3 Interceptor de respuesta con refresco y reintento

```javascript
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    const status = error.response?.status

    if (status !== 401 || !originalRequest || isAuthEndpoint(originalRequest.url)) {
      return Promise.reject(error)
    }
    if (originalRequest._retry) {
      expireSession()
      return Promise.reject(error)
    }
    if (!getRefreshToken()) {
      expireSession()
      return Promise.reject(error)
    }

    originalRequest._retry = true

    try {
      const accessToken = await refreshAccessToken()
      originalRequest.headers = originalRequest.headers || {}
      originalRequest.headers.Authorization = `Bearer ${accessToken}`
      return apiClient(originalRequest)
    } catch (refreshError) {
      expireSession()
      return Promise.reject(refreshError)
    }
  },
)
```

Detalles importantes:

- **Una sola renovación simultánea.** `refreshPromise` comparte la misma promesa entre varias
  peticiones que reciben 401 a la vez; no se disparan cinco refrescos en paralelo.
- **Sin bucles.** `_retry` evita reintentar indefinidamente. Segundo 401 tras el reintento
  termina la sesión.
- **Sin recursión.** El refresco se hace con `axios` puro, no con `apiClient`, para que el
  interceptor no intercepte su propia llamada.
- **Rotación.** Si SimpleJWT devuelve un refresh nuevo, `updateTokens()` lo guarda.
- **Cierre de sesión y redirección.** `expireSession()` limpia los tres valores, emite
  `auth:unauthorized` para que React actualice la cabecera y redirige a `/login`.

`authService.logout()` envía el refresh al servidor para que se agregue a la blacklist y luego
limpia el almacenamiento local.

```javascript
export async function logout() {
  const refresh = getRefreshToken()
  try {
    if (refresh) {
      await apiClient.post('/auth/logout/', { refresh })
    }
  } catch {
    // Local session is cleared even if the server token already expired.
  } finally {
    clearSession()
  }
}
```

No se encontraron `console.log` de tokens ni lecturas de `ecommerce:token` en componentes. La
búsqueda final solo devuelve la constante de migración dentro de `sessionStorage.js`.

---

## 6. Variables de entorno y limpieza de secretos

### 6.1 Backend

`Lab08_DRF-main/.env.example` (valores ficticios, sí se versiona)

```dotenv
DJANGO_SECRET_KEY=replace-with-a-long-random-value
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1,testserver
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000
JWT_ACCESS_MINUTES=15
JWT_REFRESH_DAYS=1
```

`Lab08_DRF-main/.env` contiene el valor real, está en `.gitignore` y no debe compartirse. La
aplicación **no arranca** si falta `DJANGO_SECRET_KEY`; ya no existe una clave insegura
codificada como respaldo.

`Lab08_DRF-main/.gitignore`

```gitignore
.env
.env.*
!.env.example
db.sqlite3
__pycache__/
```

### 6.2 Frontend

`cinemax-.../.env.example`

```dotenv
VITE_API_URL=http://127.0.0.1:8000/api
```

`src/services/apiClient.js` lee `import.meta.env.VITE_API_URL` y elimina la barra final. El
archivo `.env` local está ignorado. Las variables `VITE_*` son públicas por definición: nunca
deben contener contraseñas ni claves privadas.

---

## 7. Pruebas automatizadas

Comando ejecutado:

```powershell
cd Lab08_DRF-main
python manage.py test -v 2
```

Resultado: **24 pruebas, todas correctas** (`OK`). Salida completa en
[`pruebas-backend.txt`](pruebas-backend.txt).

### 7.1 Casos de `catalog/tests.py`

| # | Prueba | Entrada | Resultado esperado | Resultado |
| --- | --- | --- | --- | --- |
| 1 | `test_anonymous_can_list_products` | `GET /api/products/` sin token | 200 y lista visible | OK |
| 2 | `test_anonymous_can_read_a_product` | `GET /api/products/{id}/` sin token | 200 | OK |
| 3 | `test_anonymous_can_list_categories` | `GET /api/categories/` sin token | 200 | OK |
| 4 | `test_create_product_without_token_returns_401` | `POST /api/products/` sin token | 401 y sin crear | OK |
| 5 | `test_customer_token_cannot_create_product` | Cliente con JWT + `POST` | 403 y sin crear | OK |
| 6 | `test_customer_token_cannot_update_or_delete_product` | Cliente con JWT + `PATCH`/`DELETE` | 403 y precio intacto | OK |
| 7 | `test_staff_token_can_create_product` | Staff con JWT + `POST` | 201 | OK |
| 8 | `test_staff_token_can_update_and_delete_product` | Staff + `PATCH`/`DELETE` | 200 / 204 | OK |
| 9 | `test_customer_token_cannot_change_categories` | Cliente + `POST /categories/` | 403 | OK |
| 10 | `test_anonymous_can_read_exams` | `GET /api/exams/` sin token | 200 (regresión Lab 8) | OK |
| 11 | `test_anonymous_cannot_create_exams` | `POST /api/exams/` sin token | 401 | OK |

### 7.2 Casos de `orders/tests.py`

| # | Prueba | Entrada | Resultado esperado | Resultado |
| --- | --- | --- | --- | --- |
| 12 | `test_login_returns_jwt_pair_and_identity` | Credenciales válidas | 200 + `access`, `refresh`, `user` | OK |
| 13 | `test_login_with_wrong_password_returns_401` | Contraseña incorrecta | 401 | OK |
| 14 | `test_token_refresh_returns_a_new_access_token` | Refresh válido | 200 + nuevo access | OK |
| 15 | `test_refresh_token_cannot_be_used_as_access_token` | Refresh en `Authorization` | 401 | OK |
| 16 | `test_logout_blacklists_the_refresh_token` | Logout y luego refresh | 204 y refresh 401 | OK |
| 17 | `test_orders_require_authentication` | `GET /api/orders/` sin token | 401 | OK |
| 18 | `test_orders_reject_an_invalid_token` | Token falso | 401 | OK |
| 19 | `test_create_order_calculates_total_and_decrements_stock` | 2 × 10.00 | 201, total 20.00, stock −2 | OK |
| 20 | `test_client_supplied_total_is_ignored` | `total`, `unit_price`, `status` falsos | 201, total 20.00, estado `pending` | OK |
| 21 | `test_second_order_for_last_unit_returns_409` | Dos compras de la última unidad | 201 y luego 409 | OK |
| 22 | `test_orders_only_list_the_authenticated_user` | Pedido de Carlos, listado de Ana | Lista vacía | OK |
| 23 | `test_retrieving_another_users_order_returns_404` | Ana consulta pedido de Carlos | 404 | OK |
| 24 | `test_retrieving_own_order_returns_200` | Ana consulta su propio pedido | 200 | OK |

### 7.3 Prueba HTTP real con el script de evidencias

`probar_seguridad_api.py` levanta Django en `127.0.0.1:8015`, crea usuarios y un producto de
prueba, ejecuta 18 casos y escribe `api-responses.json` con tokens y contraseñas enmascarados.

```powershell
python docs_evidencias/evidencias-lab15/probar_seguridad_api.py
```

| # | Caso | Petición | Estado esperado | Estado real |
| --- | --- | --- | --- | --- |
| 01 | Obtención de token de cliente | `POST /api/auth/login/` | 200 | 200 |
| 02 | Obtención de token de staff | `POST /api/auth/token/` | 200 | 200 |
| 03 | Contraseña incorrecta | `POST /api/auth/login/` | 401 | 401 |
| 04 | Listar pedidos sin token | `GET /api/orders/` | 401 | 401 |
| 05 | Listar pedidos con token | `GET /api/orders/` | 200 | 200 |
| 06 | Catálogo público | `GET /api/products/` | 200 | 200 |
| 07 | Crear producto como cliente | `POST /api/products/` | 403 | 403 |
| 08 | Crear producto como staff | `POST /api/products/` | 201 | 201 |
| 09 | Modificar producto como cliente | `PATCH /api/products/{id}/` | 403 | 403 |
| 10 | Eliminar producto como cliente | `DELETE /api/products/{id}/` | 403 | 403 |
| 11 | Eliminar producto como staff | `DELETE /api/products/{id}/` | 204 | 204 |
| 12 | Total manipulado en pedido | `POST /api/orders/` con `total: "0.01"` | 201 y total real 51.00 | 201 / 51.00 |
| 13 | Segundo cliente crea pedido | `POST /api/orders/` | 201 | 201 |
| 14 | Leer pedido ajeno (IDOR) | `GET /api/orders/{id_ajeno}/` | 404 | 404 |
| 15 | Listado aislado por usuario | `GET /api/orders/` | 200 sin pedido ajeno | 200 |
| 16 | Refrescar access token | `POST /api/auth/token/refresh/` | 200 | 200 |
| 17 | Logout que revoca refresh | `POST /api/auth/logout/` | 204 | 204 |
| 18 | Usar refresh revocado | `POST /api/auth/token/refresh/` | 401 | 401 |

Resumen guardado en el JSON: `18 passed, 0 failed`.

---

## 8. Auditoría de seguridad OWASP / API REST

La revisión combina el **OWASP API Security Top 10 (2023)** con los puntos aplicables del
**OWASP Top 10**. La columna «Estado» distingue lo corregido en este laboratorio de lo que
requiere infraestructura o una etapa posterior.

| ID | Hallazgo detectado | Riesgo | Corrección aplicada | Estado / pendiente |
| --- | --- | --- | --- | --- |
| API1 / A01 | Un cliente autenticado podía intentar leer un pedido ajeno cambiando el id en la URL (IDOR/BOLA). | Crítico | `OrderViewSet.get_queryset()` filtra `user=request.user`; el objeto ajeno produce 404. Prueba 23 y caso 14. | **Corregido.** Pendiente auditoría de otros recursos si se agregan direcciones, pagos o favoritos. |
| API2 / A07 | Token opaco de DRF sin caducidad, almacenado indefinidamente y sin revocación centralizada. | Alto | Se retiró `authtoken`, se adoptó JWT con access de 15 min, refresh de 1 día, rotación y blacklist. Logout revoca el refresh. | **Corregido en la API.** Pendiente HTTPS obligatorio, cookies `HttpOnly` y limitación de intentos de login. |
| API2 | Fuerza bruta contra `/api/auth/login/` sin límite de intentos. | Alto | SimpleJWT valida credenciales y devuelve un mensaje genérico; no se filtra si el usuario existe. | **Pendiente:** throttling por IP/usuario, bloqueo temporal y CAPTCHA tras varios fallos. |
| API3 / A08 | El cliente podía enviar `total`, `unit_price`, `status` o `user` en la creación del pedido (mass assignment / manipulación de precios). | Crítico | `OrderCreateSerializer` solo declara `items`; DRF descarta el resto. El total se recalcula con `Product.price` en una transacción. Prueba 20 y caso 12. | **Corregido.** El precio mostrado en el carrito es solo informativo. |
| API4 | Sin límite explícito de peticiones ni de tamaño de cuerpo; un script podría saturar la API. | Medio | Paginación de 5 elementos y validación de cantidades positivas. | **Pendiente:** `DEFAULT_THROTTLE_CLASSES`, límite de payload y protección del proxy inverso. |
| API5 / A01 | Cualquier usuario con token podía crear o modificar productos del catálogo. | Crítico | `IsAdminOrReadOnly`: lectura pública, escritura solo con `is_staff`. Pruebas 4–9 y casos 7–11. | **Corregido.** Pendiente separar roles (catálogo, pedidos, soporte) si el equipo crece. |
| API6 | Automatización de compras y abuso de stock. | Medio | Descuento condicional de stock con `select_for_update()` y respuesta 409; no se permite stock negativo. | **Pendiente:** detección de bots, límites por cuenta y revisión manual de pedidos atípicos. |
| API7 / A10 | `ProductSerializer.image_url` descarga una URL externa; un atacante con cuenta staff podría apuntar a `localhost`, `169.254.169.254` o la red interna (SSRF). | Alto | Solo se aceptan esquemas `http`/`https` con host y se valida que la respuesta sea una imagen. | **Pendiente:** resolver el DNS y bloquear rangos privados/loopback/link-local, o usar una lista blanca de dominios y un servicio de imágenes. |
| API8 / A05 | `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS` y CORS estaban en el código; CORS con varios orígenes de desarrollo. | Alto | Todo se lee de `.env`; `.env` está ignorado; `.env.example` no contiene secretos. `DEBUG` es `False` por defecto. CORS usa orígenes exactos, sin comodín. | **Corregido.** Pendiente gestor de secretos (Vault, SSM) y configuración por entorno en producción. |
| API8 | Faltaban cabeceras de endurecimiento y HTTPS forzado. | Medio | `SECURE_CONTENT_TYPE_NOSNIFF`, `X_FRAME_OPTIONS=DENY`, `SECURE_REFERRER_POLICY`, `SESSION_COOKIE_HTTPONLY`; con `DEBUG=False` se activan SSL redirect, HSTS y cookies seguras. | **Parcial.** Pendiente certificado TLS real, proxy inverso y verificación con `curl -I`. |
| API8 / A05 | El administrador de Django queda expuesto en `/admin/`. | Medio | Requiere sesión de Django y contraseña; no usa el JWT de la tienda. | **Pendiente:** restringir por IP/VPN, MFA y renombrar la ruta en producción. |
| API9 | Sin versionado explícito de la API; un cambio futuro puede romper clientes. | Bajo | Rutas estables bajo `/api/` y contratos cubiertos por pruebas. | **Pendiente:** prefijo `/api/v1/` y política de deprecación. |
| API10 / A06 | Dependencias y cliente confían en datos externos. | Medio | El frontend no calcula el total definitivo; `npm install` reportó 0 vulnerabilidades y las versiones están acotadas en `requirements.txt`. | **Pendiente:** `pip-audit`, `npm audit` y Dependabot en CI. |
| A02 | Los tokens viven en `localStorage`, accesible desde JavaScript. Un XSS podría robarlos. | Alto | El access dura 15 minutos, la rotación limita el refresh y no se registran tokens en consola. | **Pendiente en producción:** mover la sesión a cookies `HttpOnly`, `Secure` y `SameSite=Strict`, y agregar CSP. |
| A03 | Inyección SQL/command injection. | Bajo | Todo el acceso usa el ORM de Django y parámetros; no hay SQL crudo. La descarga de imágenes valida el esquema. | **Sin hallazgo explotable.** Mantener revisión de nuevas consultas. |
| A07 | Contraseñas débiles o reutilizadas. | Medio | Validadores por defecto de Django (longitud, similitud, comunes, numéricas) y cuentas de prueba con contraseña fuerte. | **Pendiente:** política de contraseñas de la organización y MFA para staff. |
| A09 | Falta de registro y monitoreo de eventos de seguridad. | Medio | Los errores 401/403/404 no exponen detalles internos; el script deja evidencia reproducible. | **Pendiente:** logs estructurados de login fallido, cambios de catálogo y accesos 403, con alertas. |
| A05 | Archivos media públicos en `/media/`. | Bajo | Los productos son información pública. | **Pendiente:** URLs firmadas si en el futuro se suben comprobantes o datos privados. |
| — | Tokens o contraseñas en el repositorio o en `console.log`. | Alto | `.env` ignorado, `.env.example` sin valores reales, tokens enmascarados en `api-responses.json`, sin logs de credenciales. | **Corregido.** Verificar con `git grep` antes de cada entrega. |

### 8.1 Prioridad recomendada para producción

1. **HTTPS + cookies `HttpOnly`** para el refresh token; el access puede seguir en memoria.
2. **Throttling y bloqueo progresivo** en `/api/auth/login/` y en la creación de pedidos.
3. **Corregir SSRF** en `image_url` con resolución DNS y bloqueo de rangos privados.
4. **CSP, HSTS y proxy inverso** con TLS; revisar `DEBUG=False`.
5. **Logs de seguridad y alertas** para 401/403 repetidos y cambios de catálogo.
6. **Versionado `/api/v1/`** y auditoría de dependencias en CI.

---

## 9. Checklist exacto de capturas de pantalla

Guardar todas las imágenes en `docs_evidencias/evidencias-lab15/` con el nombre indicado. Las
capturas de API pueden hacerse con Postman, Insomnia, Thunder Client o `curl`; deben verse el
método, la URL, el estado y el cuerpo de la respuesta.

**Estado:** las 37 capturas están generadas en esta carpeta con los nombres de la tabla. Se
construyeron a partir de los archivos reales del proyecto, de `api-responses.json` y de las
peticiones HTTP registradas en el navegador. El valor de `DJANGO_SECRET_KEY`, las contraseñas
y los tokens aparecen tapados o como `***redacted***`.

| # | Archivo exacto | Qué debe mostrar |
| --- | --- | --- |
| 01 | `01-estructura-lab15.png` | Árbol del proyecto con `accounts/urls.py`, `config/permissions.py`, `catalog/tests.py`, `orders/tests.py`, `evidencias-lab15/`, `.env.example`. |
| 02 | `02-backend-env.png` | Contenido de `Lab08_DRF-main/.env` con `DJANGO_SECRET_KEY` **tapado o difuminado**, `DJANGO_DEBUG`, hosts y CORS visibles. |
| 03 | `03-backend-env-example.png` | `Lab08_DRF-main/.env.example` completo, demostrando que no tiene secretos reales. |
| 04 | `04-gitignore-env.png` | `.gitignore` del backend y de la raíz con `.env`, `.env.*` y `!.env.example`; idealmente `git status` sin `.env`. |
| 05 | `05-settings-jwt.png` | `config/settings.py` con `JWTAuthentication`, `IsAuthenticated`, `SIMPLE_JWT`, tiempos de vida, rotación y blacklist. |
| 06 | `06-settings-security.png` | Bloque de cabeceras de seguridad y configuración condicional `if not DEBUG` (SSL, HSTS, cookies seguras). |
| 07 | `07-accounts-urls.png` | `accounts/urls.py` con `token/`, `token/refresh/`, `login/`, `me/` y `logout/`. |
| 08 | `08-accounts-serializer.png` | `UserTokenObtainPairSerializer` con claims y respuesta `user`. |
| 09 | `09-permissions-isadminorreadonly.png` | `config/permissions.py` con `SAFE_METHODS` y `is_staff`. |
| 10 | `10-catalog-views-permission.png` | `ProductViewSet` y `CategoryViewSet` con `permission_classes = [IsAdminOrReadOnly]`. |
| 11 | `11-quiz-views-permission.png` | Los tres viewsets de `quiz/views.py` con el mismo permiso (lectura pública, escritura staff). |
| 12 | `12-orders-view-queryset.png` | `OrderViewSet` con `IsAuthenticated` y `filter(user=self.request.user)`. |
| 13 | `13-orders-serializer-total.png` | `OrderCreateSerializer` completo: solo `items`, cálculo de `unit_price` y `total` en servidor. |
| 14 | `14-tests-catalog.png` | `catalog/tests.py` con las pruebas 401/403/201. |
| 15 | `15-tests-orders.png` | `orders/tests.py` con total manipulado, IDOR 404, refresh y logout. |
| 16 | `16-pruebas-backend.png` | Terminal con `python manage.py test -v 2` y el resumen `Ran 24 tests ... OK`. |
| 17 | `17-api-token-cliente-200.png` | `POST /api/auth/login/` con usuario cliente: 200, `access`, `refresh` y `user` (tokens tapados). |
| 18 | `18-api-pedidos-sin-token-401.png` | `GET /api/orders/` sin cabecera: 401 `Authentication credentials were not provided.` |
| 19 | `19-api-pedidos-con-token-200.png` | `GET /api/orders/` con `Bearer <access>`: 200 y solo pedidos propios. |
| 20 | `20-api-producto-cliente-403.png` | `POST /api/products/` con token de cliente: 403 `Only staff users can modify this resource.` |
| 21 | `21-api-producto-staff-201.png` | `POST /api/products/` con token de staff: 201 y producto creado. |
| 22 | `22-api-total-manipulado-201.png` | `POST /api/orders/` con `"total": "0.01"` y `"unit_price": "0.01"`: 201 con total real `51.00` y estado `pending`. |
| 23 | `23-api-pedido-ajeno-404.png` | `GET /api/orders/{id_ajeno}/` con token del otro cliente: 404 `No Order matches the given query.` |
| 24 | `24-api-refresh-200.png` | `POST /api/auth/token/refresh/` con el refresh: 200 y nuevo `access`. |
| 25 | `25-frontend-env.png` | `.env` del frontend con `VITE_API_URL=http://127.0.0.1:8000/api`. |
| 26 | `26-frontend-env-example-gitignore.png` | `.env.example` del frontend y su `.gitignore` con `.env`. |
| 27 | `27-session-storage-code.png` | `src/services/sessionStorage.js` con claves `access`, `refresh`, `user` y `clearSession()`. |
| 28 | `28-api-client-request-interceptor.png` | Interceptor de petición que agrega `Authorization: Bearer`. |
| 29 | `29-api-client-response-interceptor.png` | Interceptor de respuesta con `refreshAccessToken()`, `_retry`, `expireSession()` y redirección. |
| 30 | `30-auth-service-login-logout.png` | `authService.login()` guardando `access`/`refresh` y `logout()` enviando el refresh para revocarlo. |
| 31 | `31-devtools-authorization-header.png` | DevTools → Network → una petición a `/api/orders/` con `Authorization: Bearer eyJ...` en Request Headers (token tapado). |
| 32 | `32-devtools-refresh-automatico.png` | Secuencia Network: `/api/orders/` 401 → `/api/auth/token/refresh/` 200 → `/api/orders/` reintentada 200. |
| 33 | `33-redirect-login-refresh-expirado.png` | Tras invalidar el refresh (logout en otra pestaña o borrar blacklist), la app redirige a `/login` y la sesión queda limpia. |
| 34 | `34-localstorage-keys.png` | DevTools → Application → Local Storage con `ecommerce:access`, `ecommerce:refresh` y `ecommerce:user` (valores tapados). |
| 35 | `35-sin-console-log-tokens.png` | Búsqueda global de `console.log`/`ecommerce:token` en `src` sin resultados de tokens (o solo la constante de migración). |
| 36 | `36-api-responses-json.png` | `docs_evidencias/evidencias-lab15/api-responses.json` abierto, con `summary` 18/18 y tokens `***redacted***`. |
| 37 | `37-git-branch-status.png` | Terminal con `git branch --show-current` en `feature/lab15-seguridad` y `git status` con los archivos nuevos. |

**Recomendación:** antes de capturar la 36, ejecutar de nuevo el script para que el JSON tenga
la fecha del día. Antes de la 37, crear la rama con los comandos de la sección 10.

---

## 10. Comandos para Git (rama nueva, sin tocar `main`)

El directorio entregado no contiene una carpeta `.git` (no es un repositorio Git). Si tu
repositorio remoto ya existe, clona el proyecto en otra carpeta o inicializa Git aquí y agrega
el remoto. Los comandos siguientes **no hacen push a `main`**: crean una rama y publican solo
esa rama.

```powershell
# 1. Entrar a la carpeta del proyecto
cd C:\Users\user\Downloads\LABORATORIO-14-feature-lab14-ecommerce

# 2. Si la carpeta todavía no es un repositorio, inicializarlo una sola vez
git init
git remote add origin https://github.com/sofia-carita/lab14-ecommerce.git
git fetch origin

# 3. Crear la rama nueva desde la rama por defecto (main) sin modificarla
git switch -c feature/lab15-seguridad origin/main

# 4. Verificar que no se versionan secretos
git status
git check-ignore -v Lab08_DRF-main/.env
git check-ignore -v cinemax-lab10-componentes-eventos-lab11-comunicacion-componentes/.env

# 5. Agregar todos los cambios, incluida la carpeta de evidencias
git add .
git add -f docs_evidencias/evidencias-lab15/
git status

# 6. Confirmar
git commit -m "feat(lab15): add JWT security, granular permissions and API audit"

# 7. Publicar SOLO la rama nueva
git push -u origin feature/lab15-seguridad
```

Si el repositorio ya está clonado y `main` ya existe, se puede omitir `git init`,
`git remote add` y `git fetch`, y usar `git switch -c feature/lab15-seguridad` directamente.
En ningún momento se ejecuta `git push origin main` ni `git checkout main` con cambios.

---

## 11. Conclusiones

1. **La autenticación dejó de ser un token permanente.** JWT con access de 15 minutos,
   refresh de 1 día, rotación y blacklist reduce el impacto de un token filtrado y permite
   cerrar sesión de verdad. El cliente renueva la sesión sin que el usuario lo note.
2. **La autorización está declarada por recurso.** El catálogo se lee sin cuenta pero solo el
   personal lo modifica; los pedidos exigen identidad. El permiso global `IsAuthenticated`
   hace que un endpoint nuevo no quede público por olvido.
3. **El dinero ya no depende del navegador.** El total se calcula en el servidor con los
   precios actuales de la base de datos y dentro de una transacción. La prueba con
   `total: "0.01"` demuestra que el valor manipulado se ignora.
4. **El aislamiento de pedidos es verificable.** El `queryset` filtrado por usuario convierte
   un intento de IDOR en un 404. No se filtra si el pedido ajeno existe.
5. **Los secretos salieron del código.** `.env` está ignorado, `.env.example` documenta las
   variables y la aplicación falla de forma segura si falta la clave.
6. **El frontend centraliza la sesión.** Un solo módulo guarda los tokens, un solo cliente
   Axios los envía y un interceptor los renueva. No hay `console.log` de credenciales ni
   cabeceras `Token` heredadas.
7. **La seguridad no termina en el laboratorio.** Quedan pendientes de producción: HTTPS
   obligatorio, cookies `HttpOnly`, throttling de login, corrección de SSRF en `image_url`,
   CSP, logs de seguridad y versionado de la API. La lista de auditoría de la sección 8 deja
   esas tareas priorizadas y justificadas.

En conjunto, la tienda pasa de «funciona» a «funciona con un modelo de amenazas explícito»:
cada permiso, cada precio y cada pedido tiene una defensa en el servidor y una prueba que la
demuestra.

---

## 12. Reproducir la entrega

```powershell
# Backend
cd Lab08_DRF-main
python -m pip install -r requirements.txt
Copy-Item .env.example .env      # completar DJANGO_SECRET_KEY
python manage.py migrate
python manage.py test -v 2
python manage.py runserver 127.0.0.1:8000

# Frontend (otra terminal)
cd cinemax-lab10-componentes-eventos-lab11-comunicacion-componentes
Copy-Item .env.example .env
npm install
npm run dev -- --host 127.0.0.1 --port 5173

# Evidencias HTTP (otra terminal, desde la raíz)
python docs_evidencias/evidencias-lab15/probar_seguridad_api.py
```

Cuentas creadas por `probar_seguridad_api.py` para las capturas:

| Usuario | Contraseña | Rol |
| --- | --- | --- |
| `lab15_customer` | `Lab15Demo!2026` | Cliente normal |
| `lab15_second_customer` | `Lab15Demo!2026` | Segundo cliente (IDOR) |
| `lab15_staff` | `Lab15Demo!2026` | Personal de la tienda (`is_staff=True`) |

El script borra y recrea sus propios pedidos y productos de prueba, por lo que puede ejecutarse
varias veces sin acumular basura en el escenario.
