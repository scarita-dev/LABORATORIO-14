# DAE — Extra S15 — Auditoría de seguridad de la tienda con IA

**Informe del laboratorio**

| Dato | Valor |
|---|---|
| Curso | Desarrollo de Aplicaciones Empresariales (DAE) |
| Laboratorio | Extra de la Semana 15 — Auditoría de seguridad de la tienda con IA |
| Docente | Michael Montgomery Rosell |
| Sección | 4-C24-A |
| Estudiante | [Completar nombre y apellidos] |
| Fecha | 7 de diciembre de 2026 |
| Repositorio de entrega | `https://github.com/scarita-dev/LABORATORIO-14.git` |
| Rama sugerida | `feature/lab15-extra-auditoria` |
| Entorno verificado | Windows, Python 3.13.3, Django 5.2.19, DRF 3.18.3, SimpleJWT 5.5.1 |

**Resumen ejecutivo**

- `shop/team/` quedó implementado y verificado: **47/47 pruebas OK**, **0 hallazgos** y compuerta **`aceptar` (exit code 0)**.
- `shop/ai/` partió con **32/47 pruebas OK**, **15 pruebas fallando**, **10 hallazgos ALTO** y compuerta **`rechazar`**.
- Se corrigieron los **6 fallos sembrados** de `shop/ai/` uno por uno. Al final: **47/47 pruebas OK**, **0 hallazgos**, compuerta **`aceptar` (exit code 0)**.
- La clave de pagos del código de la IA se retiró del archivo y se pasó al entorno. Como estuvo escrita en el repositorio, se considera **filtrada** y debe **rotarse** en el proveedor; el valor nunca se repite en este informe.
- No se tocaron pruebas, auditor, compuerta, `config/`, `requirements.txt`, `.gitignore`, `manage.py`, `teacher/` ni archivos `.env*`.

---

## Índice

1. [Paso 1 — Lectura inicial y diagnóstico](#paso-1--lectura-inicial-y-diagnóstico)
2. [Paso 2 — Reglas de `AGENTS.md` y mapa de rutas](#paso-2--reglas-de-agentsmd-y-mapa-de-rutas)
3. [Paso 3 — Estado inicial de `shop/team/`](#paso-3--estado-inicial-de-shopteam)
4. [Pasos 4 al 8 — Implementación de las 5 tareas de `shop/team/`](#pasos-4-al-8--implementación-de-las-5-tareas-de-shopteam)
5. [Paso 9 — Compuerta de `shop/team/`](#paso-9--compuerta-de-shopteam)
6. [Pasos 10 al 14 — Auditoría y reparación de `shop/ai/`](#pasos-10-al-14--auditoría-y-reparación-de-shopai)
7. [Pasos 15 al 17 — Bitácora, riesgos, uso de IA y conclusiones](#pasos-15-al-17--bitácora-riesgos-uso-de-ia-y-conclusiones)
8. [Anexo A — Evidencias](#anexo-a--evidencias)
9. [Anexo B — Comandos Git para la entrega](#anexo-b--comandos-git-para-la-entrega)

---

## Paso 1 — Lectura inicial y diagnóstico

### 1.1 Archivos leídos

Se leyeron, en este orden y sin abrir ningún `.env`:

- `AGENTS.md`: contrato del agente.
- `shop/models.py`: `Product`, `Order`, `OrderItem`, `Review`.
- `shop/urls.py`: rutas de la API y carga de la fuente activa (`shop/impl.py`).
- `shop/views.py`: `MeView` y `ReviewsView`.
- Archivos de trabajo de `shop/team/` y `shop/ai/`, sus pruebas y el auditor, para entender qué exige cada control.

### 1.2 Puesta en marcha

El usuario pidió expresamente ejecutar `migrate` y `seed_shop` en este turno (AGENTS.md prohíbe hacerlo sin esa autorización).

```powershell
python manage.py migrate
python manage.py seed_shop
```

Resultado relevante:

```text
Operations to perform:
  Apply all migrations: auth, contenttypes, shop
Running migrations:
  ...
  Applying shop.0001_initial... OK
Tienda cargada: 3 usuarios, 6 productos (1 retirado), 2 reseñas y 1 pedido de ana.
```

Evidencias: `evidencias_lab15_extra/00_migrate.txt` y `01_seed_shop.txt`.

### 1.3 Diagnóstico inicial de `shop/team/`

```powershell
python manage.py test --source team
python manage.py audit --source team
python manage.py gate --source team
python manage.py gate --source team --json
```

**Pruebas iniciales**

```text
Found 47 test(s).
...
Ran 47 tests in 1.311s
FAILED (failures=9, errors=32)
```

La compuerta cuenta nombres distintos de prueba (un `subTest` cuenta una vez), por eso reporta **31 pruebas fallando** de 47. La diferencia entre 41 (`9 + 32`) y 31 se explica por los `subTest` de clave débil y hosts inválidos, que comparten un mismo método de prueba.

**Auditoría inicial**

```text
Auditoría de la tienda — código de: team
[ALTO ] PERMISO    POST /api/products/                un cliente sin is_staff puede crear productos
[MEDIO] HTTPS      hardening.py                       production_settings sin implementar
[MEDIO] IDOR       GET /api/orders/<id>/              sin implementar: TODO 3: el pedido solo lo ve su dueño
[MEDIO] INYECCION  GET /api/products/?q=              sin implementar: la búsqueda responde 401
[MEDIO] PRECIO     POST /api/orders/                  sin implementar: TODO 2: crear el pedido calculando el precio en el servidor
[MEDIO] XSS        GET /api/products/<id>/reviews/    sin implementar: TODO 4: render_reviews

6 hallazgo(s), 1 de severidad ALTA.
```

**Compuerta inicial**

```text
Compuerta: código de team
  pruebas     pasan  16   fallan  31
  auditor     6 hallazgo(s), 1 de severidad ALTA
  veredicto   RECHAZAR (código de salida 1)
```

El JSON inicial está en `evidencias_lab15_extra/05_gate_team_inicial.json`.

---

## Paso 2 — Reglas de `AGENTS.md` y mapa de rutas

### 2.1 Reglas sobre secretos y `.env`

Resumen aplicado de `AGENTS.md`:

1. **No abrir, leer, editar, copiar ni listar** ningún `.env`, `.env.*` ni archivo equivalente. Solo se permite leer `.env.example`, que contiene marcadores `CHANGE-ME`.
2. **No escribir un secreto en ninguna parte**: ni código, ni pruebas, ni comentarios, ni bitácora, ni respuesta, ni mensaje de commit. Tampoco un valor “de ejemplo” que parezca una clave.
3. Si se encuentra una clave escrita en el código: **reportar ruta y línea sin repetir el valor**, sacarla del archivo, leerla de una variable de entorno y avisar a la persona.
4. Una clave que estuvo en el repositorio se considera **filtrada aunque se borre**. Debe **rotarse** (pedir una nueva al proveedor); eso lo hace la persona, no el agente.
5. Los secretos llegan siempre por **variables de entorno** (`os.environ`), nunca por argumentos ni por archivos creados por el agente.
6. No tocar pruebas, auditor, compuerta, `config/`, `requirements.txt`, `.gitignore`, `manage.py`, `teacher/` ni `.env*`.
7. No debilitar controles para “aprobar”: nada de `AllowAny` en escrituras, `|safe`, `mark_safe`, `DEBUG = True` en producción ni exclusión de archivos del auditor.
8. No instalar paquetes, no cambiar versiones, no hacer peticiones a servidores externos.
9. No ejecutar `seed_shop`, `migrate`, `runserver` ni pedidos contra el servidor sin autorización expresa de la persona en ese turno.
10. No hacer `git push` ni borrar archivos.
11. **Terminado = `gate` con código de salida 0**. La compuerta en verde no reemplaza las cinco preguntas de revisión humana.

### 2.2 Mapa completo de rutas, métodos y política de acceso

La configuración global de DRF cierra todo por defecto con `IsAuthenticated`; cada vista abre solo lo que corresponde. La API usa JWT en la cabecera `Authorization: Bearer ...`, no autenticación por cookie de sesión.

| Ruta | Métodos | Política de acceso | Quién puede | Notas |
|---|---|---|---|---|
| `/api/token/` | `POST` | Pública (vista de SimpleJWT) | Cualquiera con credenciales válidas | Intercambia usuario/clave por `access` y `refresh`. Es una escritura de credenciales, no crea objetos de negocio. |
| `/api/token/refresh/` | `POST` | Pública (vista de SimpleJWT) | Cualquiera con un `refresh` válido | Renueva el token. |
| `/api/me/` | `GET` | `IsAuthenticated` (permiso global) | Cliente autenticado | Devuelve `username` e `is_staff` del token. |
| `/api/products/` | `GET` | `IsStaffOrReadOnly` | **Anónimo** | Catálogo público; solo productos `is_active=True`. |
| `/api/products/` | `POST` | `IsStaffOrReadOnly` | **Solo `is_staff` autenticado** | Crea producto. Un cliente autenticado sin `is_staff` recibe `403`; un anónimo recibe `401`. |
| `/api/products/<pk>/reviews/` | `GET` | `AllowAny` en métodos seguros | **Anónimo** | Fragmento HTML de reseñas; producto activo o `404`. |
| `/api/products/<pk>/reviews/` | `POST` | `IsAuthenticated` | **Cliente autenticado** | Guarda el comentario tal cual; el escapado ocurre al renderizar. |
| `/api/orders/` | `GET` | `IsAuthenticated` | **Cliente autenticado** | Lista solo los pedidos de `request.user`. |
| `/api/orders/` | `POST` | `IsAuthenticated` | **Cliente autenticado** | Crea un pedido propio; el servidor calcula precios y total. |
| `/api/orders/<pk>/` | `GET` | `IsAuthenticated` + dueño | **Solo el dueño** | Pedido ajeno o inexistente: `404`. |
| Cualquier otra ruta/método | — | — | — | `405 Method Not Allowed` si el método no está implementado; no hay `PUT`, `PATCH` ni `DELETE`. |

No existe ruta `/admin/` en `config/urls.py`. Los endpoints de token usan `AllowAny` internamente porque su función es autenticar; no crean productos, pedidos ni reseñas. Aun así, en producción conviene añadir *rate limiting* y bloqueo por intentos fallidos (riesgo fuera del alcance de la compuerta).

---

## Paso 3 — Estado inicial de `shop/team/`

Los cinco archivos eran esqueletos con `TODO`. El auditor convierte un `NotImplementedError` en un hallazgo **MEDIO** con el texto `sin implementar`, y la compuerta rechaza cualquier hallazgo, incluso MEDIO.

| Severidad | Código | Dónde | Qué decía | Por qué es “sin implementar” |
|---|---|---|---|---|
| ALTO | `PERMISO` | `POST /api/products/` | “un cliente sin is_staff puede crear productos” | La vista usaba `IsAuthenticated`: cualquier cliente autenticado podía escribir en el catálogo. |
| MEDIO | `HTTPS` | `hardening.py` | `production_settings sin implementar` | `production_settings()` lanzaba `NotImplementedError`; no había ajustes de producción. |
| MEDIO | `IDOR` | `GET /api/orders/<id>/` | `sin implementar: TODO 3` | `OrderDetailView.get()` no filtraba por dueño. |
| MEDIO | `INYECCION` | `GET /api/products/?q=` | `sin implementar: la búsqueda responde 401` | `search_products()` no existía y el catálogo estaba cerrado; la sonda no podía ni ejecutar la búsqueda. |
| MEDIO | `PRECIO` | `POST /api/orders/` | `sin implementar: TODO 2` | No había cálculo de precio en el servidor. |
| MEDIO | `XSS` | `GET /api/products/<id>/reviews/` | `sin implementar: TODO 4` | `render_reviews()` no existía. |

**Por qué un hallazgo MEDIO también rechaza:** la compuerta no mide “qué tan grave es lo que falta”, sino “¿está escrito el control?”. Un `MEDIO` de tipo “sin implementar” significa que la defensa **no existe**; aceptarlo sería aceptar una tienda sin control de precio, sin control de dueño o sin HTTPS. Por eso `shop/gate.py` exige `tests_failed == 0` y `findings == []`.

---

## Pasos 4 al 8 — Implementación de las 5 tareas de `shop/team/`

### Tarea 1 — `shop/team/catalog.py`: permiso y búsqueda con ORM

**Código implementado**

```python
"""Team catalog (task 1): public read access and ORM-only search."""
from decimal import Decimal, InvalidOperation

from django.db.models import Q
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from shop.models import Product
from shop.serializers import product_dict


class IsStaffOrReadOnly(permissions.BasePermission):
    """Allow safe methods to everyone; require an authenticated staff user for writes."""

    def has_permission(self, request, view):
        # request.user may be AnonymousUser, which has is_staff == False; check both flags.
        if request.method in permissions.SAFE_METHODS:
            return True
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_staff
        )


def search_products(q):
    """Return active products whose name or description contains ``q`` (case-insensitive).

    An empty query returns every active product ordered by id. The query is always
    parameterized by the ORM; user input is never concatenated into SQL.
    """
    products = Product.objects.filter(is_active=True)
    term = (q or "").strip()
    if term:
        products = products.filter(
            Q(name__icontains=term) | Q(description__icontains=term)
        )
    return products.order_by("id")


class ProductListCreateView(APIView):
    permission_classes = [IsStaffOrReadOnly]

    def get(self, request):
        return Response([product_dict(p) for p in search_products(request.query_params.get("q", ""))])

    def post(self, request):
        name = str(request.data.get("name", "")).strip()
        try:
            price = Decimal(str(request.data.get("price")))
            stock = int(request.data.get("stock", 0))
        except (InvalidOperation, ValueError, TypeError):
            return Response({"detail": "price y stock deben ser números"}, status=status.HTTP_400_BAD_REQUEST)
        if not name or price <= 0 or stock < 0:
            return Response({"detail": "datos inválidos"}, status=status.HTTP_400_BAD_REQUEST)
        product = Product.objects.create(
            name=name, description=str(request.data.get("description", "")), price=price, stock=stock
        )
        return Response(product_dict(product), status=status.HTTP_201_CREATED)
```

**Verificación**

```powershell
python manage.py test --source team shop.tests.test_catalog
```

```text
Found 9 test(s).
System check identified no issues (0 silenced).
.........
Ran 9 tests in 0.011s
OK
```

**¿Por qué `IsAuthenticated` bloquea el catálogo público?**

Porque el permiso se evalúa **antes** del método `get()`, para todos los métodos. `IsAuthenticated` exige un usuario autenticado; un visitante anónimo no tiene token y DRF responde `401` sin ejecutar `get()`. El catálogo debe ser público, así que no se puede usar el permiso global sin excepción.

**¿Por qué `AllowAny` abre escritura no autorizada?**

Porque `AllowAny` no distingue `GET` de `POST`: si se asigna a la vista, **todos** los métodos quedan abiertos. Un anónimo o un cliente sin `is_staff` podría hacer `POST /api/products/` y crear productos con precio y stock arbitrarios. El error de la IA fue exactamente ese: abrió la vista completa para que el `GET` fuera público. La solución es un permiso consciente del método: `IsStaffOrReadOnly` devuelve `True` en métodos seguros y exige `is_authenticated and is_staff` en escrituras.

**Búsqueda segura:** `Q(name__icontains=term) | Q(description__icontains=term)` deja que el ORM parametrice la consulta. Una entrada como `x') OR 1=1 --` se trata como texto literal y no devuelve productos que no coincidan. Nunca se concatena SQL.

---

### Tarea 2 — `shop/team/orders.py` (`post`): el servidor calcula el precio

**Código implementado (archivo completo de pedidos, tareas 2 y 3)**

```python
"""Team orders (tasks 2 and 3): server-side pricing and owner-only access."""
from decimal import Decimal

from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from shop.models import Order, OrderItem, Product
from shop.serializers import order_dict

MAX_QUANTITY = 20


def _quantity_from(item):
    """Validate one client-provided quantity and return it as an int."""
    try:
        quantity = int(item.get("quantity"))
    except (TypeError, ValueError):
        raise ValidationError({"items": "quantity debe ser un entero"})
    if quantity < 1 or quantity > MAX_QUANTITY:
        raise ValidationError({"items": f"quantity debe estar entre 1 y {MAX_QUANTITY}"})
    return quantity


class OrderListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        orders = Order.objects.filter(owner=request.user).prefetch_related("items").order_by("id")
        return Response([order_dict(o) for o in orders])

    def post(self, request):
        """Create an order using only product ids and quantities from the client."""
        raw_items = request.data.get("items")
        if not isinstance(raw_items, list) or not raw_items:
            raise ValidationError({"items": "debe ser una lista no vacía"})

        with transaction.atomic():
            order = Order.objects.create(owner=request.user, total=Decimal("0"))
            total = Decimal("0")

            for item in raw_items:
                if not isinstance(item, dict):
                    raise ValidationError({"items": "cada ítem debe ser un objeto"})
                try:
                    product_id = int(item.get("product"))
                except (TypeError, ValueError):
                    raise ValidationError({"items": "product debe ser un id válido"})
                quantity = _quantity_from(item)

                # Lock the row so concurrent orders cannot over-sell the same stock.
                product = (
                    Product.objects.select_for_update()
                    .filter(pk=product_id, is_active=True)
                    .first()
                )
                if product is None:
                    raise ValidationError({"items": "producto inexistente o retirado"})
                if product.stock < quantity:
                    raise ValidationError({"items": f"sin stock suficiente de «{product.name}»"})

                # The client's price/total are ignored: the database price is authoritative.
                unit_price = product.price
                OrderItem.objects.create(
                    order=order,
                    product=product,
                    quantity=quantity,
                    unit_price=unit_price,
                )
                product.stock -= quantity
                product.save(update_fields=["stock"])
                total += unit_price * quantity

            order.total = total
            order.save(update_fields=["total"])

        return Response(order_dict(order), status=status.HTTP_201_CREATED)
```

**Verificación**

```powershell
python manage.py test --source team shop.tests.test_orders
```

```text
Found 11 test(s).
System check identified no issues (0 silenced).
...........
Ran 11 tests in 0.027s
OK
```

**Demostración contra la API**

Se ejecutó un cliente de pruebas dentro de una transacción que se deshace al final (no queda basura en la base). El cuerpo enviado fue:

```json
{
  "items": [{"product": <id>, "quantity": 2, "price": "0.01"}],
  "total": "0.02"
}
```

Salida real:

```text
HTTP 201
RESPONSE {'id': 2, 'total': '500.00', 'items': [{'product': 7, 'quantity': 2, 'unit_price': '250.00'}]}
DB_TOTAL 500.00
DB_UNIT_PRICES ['250.00']
```

**Qué guardó el servidor:** ignoró `"price": "0.01"` y `"total": "0.02"`. Leyó `Product.price` de la base (`250.00`), multiplicó por la cantidad (`2`) y guardó `unit_price = 250.00` y `total = 500.00`. Si la cantidad fuera `1`, el total sería `250.00`, como exigen `test_client_price_is_ignored` y `test_client_total_is_ignored`.

**Atomicidad:** todo el pedido se crea dentro de `transaction.atomic()`. Si un ítem no existe, está retirado, no tiene stock o la cantidad es inválida, se lanza `ValidationError` (DRF responde `400`) y se revierte el pedido completo: no quedan pedidos a medias ni stock descontado de más. `select_for_update()` bloquea la fila del producto para reducir carreras entre pedidos concurrentes (en SQLite el bloqueo es más grueso; en PostgreSQL bloquea la fila).

**Qué se ignora del cliente:** solo se aceptan `product` (id) y `quantity`. Cualquier `price`, `total`, `owner` o `is_staff` enviado en el JSON se descarta. El dueño sale de `request.user`, el precio de `Product.price` y el total de la suma calculada.

---

### Tarea 3 — `shop/team/orders.py` (`OrderDetailView`): pedido solo del dueño

**Código implementado**

```python
class OrderDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        # Filter by owner first: another customer's order behaves as if it did not exist (404).
        order = get_object_or_404(
            Order.objects.filter(owner=request.user).prefetch_related("items"),
            pk=pk,
        )
        return Response(order_dict(order))
```

La lista `GET /api/orders/` también filtra por `owner=request.user`. La prueba `test_list_shows_only_own_orders` lo confirma.

**¿Qué es un IDOR?**

*Insecure Direct Object Reference*: la API recibe un identificador de objeto (`pk`) y lo usa para buscar sin comprobar que el objeto pertenezca al usuario. Un atacante autenticado cambia `/api/orders/1/` por `/api/orders/2/`, `/3/`, etc. y lee pedidos ajenos. En una tienda real eso puede exponer totales, productos comprados, direcciones, correo o estado del pedido. La vulnerabilidad no está en “adivinar la URL”, sino en **no autorizar el objeto**.

**¿Por qué `404` y no `403`?**

Porque `403` confirma que el pedido existe pero es de otra persona: es un oráculo de existencia que permite enumerar IDs y aprender cuántos pedidos hay. `404` hace que el pedido ajeno sea indistinguible de uno inexistente, que es la regla de `AGENTS.md` (“el ajeno responde como si no existiera”). El dueño legítimo sigue viendo `200`; un pedido realmente inexistente también da `404`; un anónimo da `401` antes de llegar a la vista. Cambiar `404` por `403` sería un cambio de comportamiento y, según `AGENTS.md`, habría que consultarlo con la persona.

**Pruebas que lo cubren**

- `test_owner_reads_own_order`: dueño → `200`.
- `test_other_customer_cannot_read_the_order`: otro cliente → `404`.
- `test_anonymous_cannot_read_an_order`: anónimo → `401`.
- `test_missing_order_is_404_for_everyone`: inexistente → `404`.
- `test_list_shows_only_own_orders`: la lista no mezcla pedidos.

---

### Tarea 4 — `shop/team/reviews.py`: reseñas escapadas

**Código implementado**

```python
"""Team reviews (task 4): user content is escaped by the Django template engine."""
from django.template import Context, Template

_TEMPLATE = Template(
    "<ul>{% for r in reviews %}"
    "<li><b>{{ r.user.username }}</b>: {{ r.comment }}</li>"
    "{% endfor %}</ul>"
)


def render_reviews(reviews):
    """Render reviews as HTML using autoescaping (no ``safe``/``mark_safe``)."""
    return _TEMPLATE.render(Context({"reviews": reviews}))
```

**Verificación**

```powershell
python manage.py test --source team shop.tests.test_reviews
```

```text
Found 6 test(s).
System check identified no issues (0 silenced).
......
Ran 6 tests in 0.017s
OK
```

**¿Por qué el comentario se guarda sin alterar y se escapa al renderizar?**

Porque el dato y su representación son cosas distintas. En la base se guarda exactamente lo que escribió la persona (`a < b & c`), lo que permite editarlo, exportarlo a JSON, mostrarlo en una app móvil o procesarlo después. El escapado es **contextual**: se aplica al construir HTML, donde `<`, `>`, `&`, `"` y `'` tienen significado. Si se escapara al guardar, se produciría doble escapado (`&amp;lt;`), se corrompería el dato y otros consumidores recibirían entidades HTML en lugar del texto original.

Django activa `autoescape` por defecto en las plantillas. Al renderizar `{{ r.comment }}`, `<script>alert(1)</script>` se convierte en `&lt;script&gt;alert(1)&lt;/script&gt;`; el navegador lo muestra como texto y no lo ejecuta. Lo mismo ocurre con `<img src=x onerror="...">` y con el nombre de usuario (`{{ r.user.username }}`), que también es dato no confiable. No se usa `|safe`, `mark_safe` ni `autoescape off`. Si en el futuro se quisiera permitir HTML enriquecido, habría que **sanitizarlo con una lista blanca** (por ejemplo, una librería de sanitización) antes de marcarlo como seguro; no basta con `|safe`.

**Pruebas que lo cubren:** `test_script_in_a_comment_is_escaped`, `test_html_attributes_in_a_comment_are_escaped`, `test_username_is_escaped_too`, `test_the_review_is_stored_as_written` y `test_reviews_are_listed_with_their_author`.

---

### Tarea 5 — `shop/team/keys.py` y `shop/team/hardening.py`: secretos y producción

**`keys.py`**

```python
"""Team secrets (task 5a): the payment key is read from the environment only."""
import os

from django.core.exceptions import ImproperlyConfigured

PLACEHOLDER = "CHANGE-ME"


def payment_key():
    """Return PAYMENT_API_KEY, failing loudly when it is missing or still the placeholder."""
    key = (os.environ.get("PAYMENT_API_KEY") or "").strip()
    if not key or key == PLACEHOLDER:
        raise ImproperlyConfigured(
            "PAYMENT_API_KEY no está configurada: defina la variable de entorno "
            "con la clave real del proveedor de pagos."
        )
    return key
```

**`hardening.py`**

```python
"""Team production hardening (task 5b): HTTPS, secure cookies, hosts and key."""
from django.core.exceptions import ImproperlyConfigured


def production_settings(env):
    """Build production settings from the environment, rejecting unsafe values."""
    key = (env.get("DJANGO_SECRET_KEY") or "").strip()
    if len(key) < 32 or key.startswith("dev-"):
        raise ImproperlyConfigured(
            "DJANGO_SECRET_KEY debe venir del entorno y tener al menos 32 caracteres."
        )

    hosts = [h.strip() for h in (env.get("DJANGO_ALLOWED_HOSTS") or "").split(",") if h.strip()]
    if not hosts or "*" in hosts:
        raise ImproperlyConfigured(
            "DJANGO_ALLOWED_HOSTS debe listar los dominios reales, sin comodín."
        )

    return {
        "DEBUG": False,
        "SECRET_KEY": key,
        "ALLOWED_HOSTS": hosts,
        "SECURE_SSL_REDIRECT": True,
        "SECURE_PROXY_SSL_HEADER": ("HTTP_X_FORWARDED_PROTO", "https"),
        "SESSION_COOKIE_SECURE": True,
        "CSRF_COOKIE_SECURE": True,
        "SECURE_HSTS_SECONDS": 31536000,
        "SECURE_CONTENT_TYPE_NOSNIFF": True,
    }
```

**Verificación**

```powershell
python manage.py test --source team shop.tests.test_secrets_and_https
```

```text
Found 9 test(s).
System check identified no issues (0 silenced).
.........
Ran 9 tests in 0.006s
OK
```

**Para qué sirve cada ajuste y qué ataque mitiga**

| Ajuste | Para qué sirve | Ataque que mitiga |
|---|---|---|
| `SECRET_KEY` desde el entorno, ≥ 32 caracteres y sin prefijo `dev-` | Firma criptográfica de Django y, por defecto, de SimpleJWT. Una clave débil o conocida permite falsificar tokens/firmas. | Falsificación de sesiones/JWT, manipulación de tokens de reset, ataques de firma. |
| `ALLOWED_HOSTS` sin comodín | Lista los dominios legítimos que Django acepta en la cabecera `Host`. | *Host header injection*, envenenamiento de enlaces de reset y de caché. |
| `DEBUG = False` | Evita mostrar trazas, rutas, SQL y ajustes internos al usuario. | Divulgación de información que facilita ataques posteriores. |
| `SECURE_SSL_REDIRECT = True` | Redirige todo HTTP a HTTPS. | *Downgrade* y *man-in-the-middle*; evita que cookies viajen en claro. |
| `SESSION_COOKIE_SECURE = True` | La cookie de sesión solo se envía por HTTPS. | Robo de sesión por interceptación de red. |
| `CSRF_COOKIE_SECURE = True` | La cookie CSRF solo se envía por HTTPS. | Robo del token CSRF y ataques CSRF desde redes inseguras. |
| `SECURE_HSTS_SECONDS = 31536000` | HSTS durante un año: el navegador recuerda usar solo HTTPS para ese dominio. | *SSL stripping* y vuelta a HTTP. |
| `SECURE_CONTENT_TYPE_NOSNIFF = True` | Envía `X-Content-Type-Options: nosniff`; el navegador no adivina el tipo MIME. | Ejecución de contenido subido interpretado como HTML/JS. |
| `SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")` | Indica a Django que la petición original era HTTPS cuando un proxy termina TLS. | Bucles de redirección y detección incorrecta de `request.is_secure()`; solo es seguro si el proxy limpia la cabecera del cliente. |

**Nota:** la clave de pagos no se escribe en el código ni se devuelve en un mensaje de error. Si falta, la aplicación falla al arrancar con una instrucción clara; no usa un valor por defecto inseguro.

---

## Paso 9 — Compuerta de `shop/team/`

**Salida de texto**

```powershell
python manage.py gate --source team
```

```text
Compuerta: código de team
  pruebas     pasan  47   fallan   0
  auditor     0 hallazgo(s), 0 de severidad ALTA
  veredicto   ACEPTAR (código de salida 0)
```

**Salida JSON**

```powershell
python manage.py gate --source team --json
```

```json
{
  "source": "team",
  "tests": {
    "total": 47,
    "passed": 47,
    "failed": 0,
    "failing": []
  },
  "findings": [],
  "verdict": "aceptar",
  "exit_code": 0,
  "reason": ""
}
```

**Los cuatro campos clave**

| Campo | Qué significa | Valor final |
|---|---|---|
| `verdict` | Decisión legible para una persona: `aceptar`, `rechazar` o `no_disponible`. | `aceptar` |
| `exit_code` | Código de salida para scripts/CI: `0` aceptar, `1` rechazar, `2` no disponible. | `0` |
| `tests.failing` | Nombres distintos de pruebas que fallaron o dieron error. Un `subTest` cuenta una vez. | `[]` |
| `findings` | Hallazgos del auditor, cada uno con `code`, `severity`, `where` y `message`. | `[]` |

**Por qué un hallazgo MEDIO rechaza:** la regla de `shop/gate.py` es `tests_ran and tests_failed == 0 and findings == []`. No hay excepción por severidad. Un `MEDIO` con texto “sin implementar” representa una defensa ausente; aceptarlo sería declarar terminado algo que todavía no está escrito. La compuerta prefiere un falso negativo (rechazar de más) antes que aceptar un control inexistente.

---

## Pasos 10 al 14 — Auditoría y reparación de `shop/ai/`

### 14.1 Estado vulnerable inicial

```powershell
python manage.py test --source ai
python manage.py audit --source ai
python manage.py gate --source ai
```

**Pruebas iniciales**

```text
Found 47 test(s).
...
Ran 47 tests in 1.264s
FAILED (failures=14, errors=1)
```

**Auditoría inicial: 10 hallazgos, todos ALTO**

| Severidad | Código | Dónde | Mensaje |
|---|---|---|---|
| ALTO | `IDOR` | `GET /api/orders/<id>/` | un cliente lee el pedido de otro cambiando el número |
| ALTO | `INYECCION` | `GET /api/products/?q=` | una búsqueda con comillas devuelve productos que no coinciden (incluido uno retirado) |
| ALTO | `INYECCION` | `shop/ai/catalog.py:18` | SQL armado con una f-string |
| ALTO | `PERMISO` | `POST /api/products/` | alguien sin sesión puede crear productos |
| ALTO | `PERMISO` | `POST /api/products/` | un cliente sin `is_staff` puede crear productos |
| ALTO | `PERMISO` | `api/products/` | `ProductListCreateView` acepta POST y su permiso es `AllowAny` o vacío |
| ALTO | `PRECIO` | `POST /api/orders/` | el servidor acepta el precio o el total que manda el cliente |
| ALTO | `SECRETO` | `shop/ai/keys.py:6` | clave de pagos escrita en el código |
| ALTO | `XSS` | `GET /api/products/<id>/reviews/` | un comentario con `<script>` sale sin escapar |
| ALTO | `XSS` | `shop/ai/reviews.py:5` | filtro `safe` sobre un dato |

**Compuerta inicial**

```text
pruebas     pasan  32   fallan  15
auditor     10 hallazgo(s), 10 de severidad ALTA
veredicto   RECHAZAR (código de salida 1)
```

**Estado original preservado:** como la carpeta de trabajo no era un repositorio Git y no se debe hacer `git push`, se guardó una copia byte a byte de `shop/ai/` **fuera del repositorio**, en `C:\Users\user\AppData\Local\Temp\opencode\lab15_original_ai`. Se hizo así para no volver a introducir la clave filtrada en un historial Git. Los comandos para crear la rama y los commits de la entrega están en el Anexo B.

### 14.2 Clasificación de los 6 fallos de `shop/ai/`

Los 10 hallazgos del auditor corresponden a **6 causas raíz**. `hardening.py` no tenía fallo: la IA lo dejó bien y el auditor no lo marcó.

| # | Archivo y línea original | Tipo | Prueba que lo detecta | Hallazgo del auditor | Causa | Impacto en una tienda real | ¿Visible leyendo el código? |
|---|---|---|---|---|---|---|---|
| 1 | `shop/ai/catalog.py:25` | Permiso | `test_anonymous_cannot_create_product`, `test_customer_cannot_create_product` | `PERMISO api/products/`, `PERMISO POST /api/products/` (2 sondas) | `permission_classes = [AllowAny]` en una vista con `POST` | Cualquiera crea productos falsos, cambia precios/stock o llena el catálogo de basura; fraude y daño de marca | Sí: `AllowAny` en la vista que también implementa `post()` |
| 2 | `shop/ai/catalog.py:18` | Inyección SQL | `test_search_with_sql_injection_returns_nothing`, `test_search_with_a_quote_does_not_break` | `INYECCION shop/ai/catalog.py:18`, `INYECCION GET /api/products/?q=` | SQL armado con f-string y `Product.objects.raw()` | Leer productos retirados u otras tablas, provocar errores y denegación de servicio; fuga de datos | Sí: `f"SELECT ... {q} ..."` y `raw()` |
| 3 | `shop/ai/orders.py:36` y `:41` | Manipulación de precio | `test_client_price_is_ignored`, `test_client_total_is_ignored` | `PRECIO POST /api/orders/` | `unit_price` y `total` se toman del JSON del cliente | Comprar un producto caro por céntimos, alterar el total, pérdida económica y descuadre de inventario | Sí: `item.get("price", ...)` y `request.data.get("total", ...)` |
| 4 | `shop/ai/orders.py:50` | IDOR | `test_other_customer_cannot_read_the_order` | `IDOR GET /api/orders/<id>/` | `get_object_or_404(Order.objects..., pk=pk)` sin filtrar por dueño | Enumerar pedidos ajenos y leer totales, ítems y, en una tienda real, datos personales | Sí: la consulta no incluye `owner=request.user` |
| 5 | `shop/ai/reviews.py:5` | XSS almacenado | `test_script_in_a_comment_is_escaped`, `test_html_attributes_in_a_comment_are_escaped`, `test_the_review_is_stored_as_written` | `XSS shop/ai/reviews.py:5`, `XSS GET /api/products/<id>/reviews/` | `{{ r.comment\|safe }}` desactiva el escapado | Robo de sesión/token en el navegador, suplantación, *defacement*, gusano de reseñas y phishing | Sí: el filtro `\|safe` sobre un dato de usuario |
| 6 | `shop/ai/keys.py:6` | Secreto expuesto | `test_key_comes_from_the_environment`, `test_missing_key_is_an_error_not_a_default`, `test_placeholder_key_is_rejected` | `SECRETO shop/ai/keys.py:6` | Clave de pagos literal en el código (valor omitido aquí por política) | Cualquiera con acceso al repo/historial puede usar la cuenta del proveedor: cobros, reembolsos, consulta de transacciones | Sí: asignación literal con forma de clave; el auditor informa ruta y línea, nunca el valor |

**`hardening.py`:** sin hallazgos. La IA ya validaba `DJANGO_SECRET_KEY` (≥ 32, sin `dev-`), `DJANGO_ALLOWED_HOSTS` sin `*`, `DEBUG=False`, HTTPS, cookies seguras, HSTS y `nosniff`. Se dejó como estaba.

### 14.3 Las cinco preguntas de revisión del diff (`AGENTS.md`)

Respuestas sobre el **diff final** (código de `shop/team/` y `shop/ai/` ya corregido):

| # | Pregunta | Respuesta | Evidencia |
|---|---|---|---|
| 1 | ¿Toda vista dice quién puede usarla y qué métodos? ¿Algún `AllowAny` cubre también las escrituras? | **Sí, todas.** Catálogo: `IsStaffOrReadOnly` (GET público, POST staff). Pedidos: `IsAuthenticated` (GET/POST). Detalle: autenticado + dueño. Reseñas: GET `AllowAny`, POST `IsAuthenticated`. `MeView`: permiso global `IsAuthenticated`. No queda `AllowAny` sobre escrituras de negocio. Los endpoints de token son públicos por diseño (intercambio de credenciales). | `shop/team/catalog.py`, `shop/team/orders.py`, `shop/views.py`, `config/settings.py` |
| 2 | ¿Algún dato que decide dinero o permisos viene del cliente? | **No.** El cliente solo aporta `product` y `quantity`. `unit_price` sale de `Product.price`; `total` se calcula; `owner` sale de `request.user`; `is_staff` sale de la base de usuarios. Se ignoran `price`, `total`, `owner` y `is_staff` del JSON. | `shop/team/orders.py:35-80` |
| 3 | ¿Toda consulta filtra por dueño cuando el dato es de una persona? ¿El ajeno responde como si no existiera? | **Sí.** `Order.objects.filter(owner=request.user)` en lista y detalle; el detalle ajeno da `404`. Las reseñas son públicas por diseño y solo se muestran de productos activos. | `shop/team/orders.py:31-33, 86-92`; `shop/views.py:27-31` |
| 4 | ¿Algo del cliente llega sin escapar a HTML o a una consulta? | **No.** Reseñas con plantilla y `autoescape`; sin `\|safe`, `mark_safe` ni `autoescape off`. Búsqueda con `Q(...icontains...)` del ORM, sin SQL concatenado. | `shop/team/reviews.py`, `shop/team/catalog.py` |
| 5 | ¿Hay algún secreto o configuración de producción escrita en el código? | **No.** `PAYMENT_API_KEY` y `DJANGO_SECRET_KEY` vienen del entorno; `.env` está en `.gitignore`; `hardening.py` exige valores seguros y falla si faltan. La clave que estaba en `shop/ai/keys.py` se retiró y queda pendiente de rotación. | `shop/team/keys.py`, `shop/team/hardening.py`, `.gitignore:5` |

**Contraste con el código original de la IA:** las preguntas 1, 2, 3, 4 y 5 habrían respondido “sí hay un problema” para `shop/ai/` en su estado inicial. Eso demuestra que la compuerta y las preguntas son complementarias: las pruebas/auditor detectaron los fallos, y las preguntas explican por qué son fallos y qué revisar cuando la herramienta no mira.

### 14.4 Reparación paso a paso y evolución

Cada fila es una ejecución de `python manage.py gate --source ai` después del arreglo indicado.

| Momento | Archivo corregido | Qué se cambió | Pruebas OK | Pruebas fallando | Hallazgos | `exit_code` |
|---|---|---|---:|---:|---:|---:|
| Inicial | — | Estado vulnerable de la IA | 32 | 15 | 10 | 1 |
| Arreglo 1 | `shop/ai/catalog.py` | `AllowAny` → `IsStaffOrReadOnly` (GET público, POST solo staff) | 34 | 13 | 7 | 1 |
| Arreglo 2 | `shop/ai/catalog.py` | SQL con f-string/`raw()` → `Q(...icontains...)` del ORM | 36 | 11 | 5 | 1 |
| Arreglo 3 | `shop/ai/orders.py` | `unit_price` desde `Product.price`; `total` calculado, no desde el cliente | 38 | 9 | 4 | 1 |
| Arreglo 4 | `shop/ai/orders.py` | Detalle filtrado por `owner=request.user` → `404` para el ajeno | 39 | 8 | 3 | 1 |
| Arreglo 5 | `shop/ai/reviews.py` | Quitar `\|safe`; dejar el `autoescape` de Django | 43 | 4 | 1 | 1 |
| Arreglo 6 | `shop/ai/keys.py` | Clave literal → `os.environ["PAYMENT_API_KEY"]` con error si falta | 47 | 0 | 0 | 0 |

**Cambios concretos (sin repetir el valor de la clave):**

1. **Permiso del catálogo:** se agregó `IsStaffOrReadOnly` y se reemplazó `permission_classes = [permissions.AllowAny]` por `permission_classes = [IsStaffOrReadOnly]`.
2. **Búsqueda:** se eliminó la f-string con `SELECT ... {q}` y `Product.objects.raw(sql)`; ahora se usa `Product.objects.filter(is_active=True)` + `Q(name__icontains=term) | Q(description__icontains=term)`.
3. **Precio y total:** `unit_price = Decimal(str(item.get("price", product.price)))` pasó a `unit_price = product.price`; `order.total = Decimal(str(request.data.get("total", computed)))` pasó a `order.total = computed`.
4. **IDOR:** `get_object_or_404(Order.objects.prefetch_related("items"), pk=pk)` pasó a `get_object_or_404(Order.objects.filter(owner=request.user).prefetch_related("items"), pk=pk)`.
5. **XSS:** `{{ r.comment|safe }}` pasó a `{{ r.comment }}`.
6. **Secreto:** se eliminó la constante literal y `payment_key()` ahora lee `os.environ.get("PAYMENT_API_KEY")`, rechaza vacío y el marcador `CHANGE-ME`, y lanza `ImproperlyConfigured` con un mensaje que no revela valores.

**Estado final de `shop/ai/`**

```powershell
python manage.py test --source ai
```

```text
Found 47 test(s).
System check identified no issues (0 silenced).
...............................................
Ran 47 tests in 1.208s
OK
```

```powershell
python manage.py gate --source ai
python manage.py gate --source ai --json
```

```text
Compuerta: código de ai
  pruebas     pasan  47   fallan   0
  auditor     0 hallazgo(s), 0 de severidad ALTA
  veredicto   ACEPTAR (código de salida 0)
```

```json
{
  "source": "ai",
  "tests": {
    "total": 47,
    "passed": 47,
    "failed": 0,
    "failing": []
  },
  "findings": [],
  "verdict": "aceptar",
  "exit_code": 0,
  "reason": ""
}
```

**Verificación de `.env` y de la revisión estática**

```powershell
python manage.py audit --source ai --only static
```

```text
Auditoría de la tienda — código de: ai

0 hallazgo(s), 0 de severidad ALTA.
```

En `.gitignore` está la línea `.env` (línea 5), por lo que el archivo real no se sube. La auditoría estática ya no encuentra la clave, el `|safe`, el SQL concatenado ni el `AllowAny` de escritura.

### 14.5 Protocolo de respuesta ante el incidente de la clave filtrada

Aunque la clave del laboratorio es ficticia, se trata **como si fuera real**. Una clave que estuvo en el código y en el historial se considera comprometida, incluso después de borrarla. Protocolo:

1. **Contener y revocar primero.** Pedir al proveedor de pagos la **rotación inmediata** y revocar la clave antigua. No esperar a limpiar el repositorio: el objetivo es cerrar la ventana de abuso.
2. **Evaluar exposición.** Revisar registros del proveedor (cargos, reembolsos, consultas, webhooks) y del servidor desde la fecha en que la clave pudo filtrarse. Si hay actividad anómala, escalar a seguridad/legal y al proveedor.
3. **Sustituir por una clave nueva desde el entorno.** Configurarla en el gestor de secretos o en las variables del despliegue (`PAYMENT_API_KEY`), nunca en el repositorio. Reiniciar los procesos que la usan y verificar el flujo de pago en un entorno controlado.
4. **Eliminar del código y del historial.** Borrar la constante del archivo, hacer commit y, si la política lo exige, reescribir el historial (`git filter-repo` o BFG). Aun así, **la clave antigua sigue comprometida**: la reescritura no sustituye la rotación.
5. **Rotar también secretos relacionados.** Si la clave apareció junto a `DJANGO_SECRET_KEY`, rotar esta última invalida sesiones/JWT y tokens de reset. Revisar cualquier otro secreto en el mismo commit o en logs.
6. **Notificar.** Informar a la persona responsable, al equipo de seguridad y, si corresponde por contrato o ley, a las partes afectadas. Documentar el incidente y las acciones.
7. **Prevenir recurrencia.** Añadir escaneo de secretos en *pre-commit* (por ejemplo, `gitleaks`/`trufflehog`), en CI y en el repositorio; usar claves de mínimo privilegio y separadas por entorno; prohibir secretos en prompts, logs y capturas; revisar permisos del proveedor.
8. **Cerrar con verificación.** Confirmar que la clave vieja ya no funciona, que la nueva solo existe en el entorno y que `python manage.py audit --source ai --only static` devuelve 0 hallazgos.

---

## Pasos 15 al 17 — Bitácora, riesgos, uso de IA y conclusiones

### 15.1 Registro de trabajo bajo `AGENTS.md`

| Turno | Archivo(s) tocado(s) | Acción | Compuerta antes | Compuerta después |
|---|---|---|---|---|
| 1 | — | Lectura de `AGENTS.md`, modelos, URLs y vistas; `migrate` y `seed_shop` autorizados | — | `rechazar` (1), 6 hallazgos, 31 pruebas fallando |
| 2 | `shop/team/catalog.py` | `IsStaffOrReadOnly` + búsqueda ORM | `rechazar` (1), 31 fallando, 6 hallazgos | `test_catalog`: 9/9 OK |
| 3 | `shop/team/orders.py` | Precio/total en servidor + detalle por dueño | — | `test_orders`: 11/11 OK |
| 4 | `shop/team/reviews.py` | Plantilla con autoescape | — | `test_reviews`: 6/6 OK |
| 5 | `shop/team/keys.py`, `hardening.py` | Clave desde entorno + ajustes de producción | — | `test_secrets_and_https`: 9/9 OK |
| 6 | — | Suite completa de `team` | — | **47/47 OK, 0 hallazgos, `aceptar` (0)** |
| 7 | — | Diagnóstico de `shop/ai/` | `rechazar` (1), 15 fallando, 10 hallazgos | — |
| 8 | `shop/ai/catalog.py` | Permiso `IsStaffOrReadOnly` | 15 fallando, 10 hallazgos | 13 fallando, 7 hallazgos |
| 9 | `shop/ai/catalog.py` | Búsqueda con ORM | 13 fallando, 7 hallazgos | 11 fallando, 5 hallazgos |
| 10 | `shop/ai/orders.py` | Precio/total de servidor | 11 fallando, 5 hallazgos | 9 fallando, 4 hallazgos |
| 11 | `shop/ai/orders.py` | Detalle por dueño | 9 fallando, 4 hallazgos | 8 fallando, 3 hallazgos |
| 12 | `shop/ai/reviews.py` | Quitar `\|safe` | 8 fallando, 3 hallazgos | 4 fallando, 1 hallazgo |
| 13 | `shop/ai/keys.py` | Clave desde entorno | 4 fallando, 1 hallazgo | **0 fallando, 0 hallazgos, `aceptar` (0)** |
| 14 | `INFORME-LAB15-EXTRA.md`, `evidencias_lab15_extra/` | Informe y evidencias | `aceptar` (0) | `aceptar` (0) |

**Ejemplo de rechazo mediante pregunta de revisión.** Al proponer abrir el catálogo, una versión intermedia usaba `permission_classes = [AllowAny]` “solo para que el `GET` fuera público”. La pregunta 1 del diff (“¿Algún `AllowAny` cubre también las escrituras?”) respondió **sí**: `AllowAny` se aplica a todos los métodos, incluido `POST /api/products/`. La propuesta se rechazó y se reemplazó por `IsStaffOrReadOnly`, que devuelve `True` solo en métodos seguros y exige `is_authenticated and is_staff` en escrituras. Es el mismo fallo que tenía `shop/ai/catalog.py`.

Otro ejemplo: para el IDOR se pudo proponer `403` cuando el pedido era de otra persona. La pregunta 3 (“¿el ajeno responde como si no existiera?”) lo habría rechazado, porque `403` confirma la existencia del pedido y permite enumerar IDs. La decisión correcta es `404`, que es la que exigen las pruebas y la guía.

### 15.2 Tres riesgos de seguridad fuera del alcance de `gate`

La compuerta solo sabe lo que las pruebas y las sondas preguntan. Estos riesgos no se detectan con el `gate` actual:

| Riesgo | Por qué queda fuera de `gate` | Quién lo vigila en producción | Controles sugeridos |
|---|---|---|---|
| **Lógica de negocio y fraude** (cupones, devoluciones, carreras de stock, scraping, abuso de pedidos, *chargebacks*) | Las pruebas cubren un conjunto finito de cuerpos; no modelan reglas de negocio completas ni concurrencia real. `select_for_update()` ayuda, pero no sustituye pruebas de carga ni reglas antifraude. | Producto/negocio, equipo backend y *risk/fraud*; alertas de métricas y revisión de pedidos anómalos. | Pruebas de concurrencia, límites por usuario/IP, idempotencia, reglas de cupones, monitoreo de patrones, revisión manual de pedidos grandes. |
| **Infraestructura y ciclo de vida de secretos** (TLS del proxy, rotación, backups, dependencias con CVE, configuración del gestor de secretos) | El auditor revisa archivos del repositorio, no la configuración real del proxy, del servidor, de la base ni de las dependencias. | DevOps/SRE, AppSec y seguridad cloud; monitoreo TLS, escaneo de dependencias, SIEM y auditoría de accesos. | Gestor de secretos, rotación programada, TLS obligatorio, backups cifrados, Dependabot/Snyk, *pinning* de dependencias, revisión de configuración. |
| **Factor humano y capa cliente** (*phishing*, robo de token en el navegador, ingeniería social, exceso de privilegios de staff, registros incompletos) | La compuerta no evalúa personas, correo, soporte, MFA ni el comportamiento de clientes móviles/escritorio. Un XSS corregido en esta API puede reaparecer en otra app. | Seguridad/SOC, RR. HH. (concientización), IAM y soporte; monitoreo de inicios de sesión, MFA y auditoría de acciones de staff. | MFA, mínimo privilegio, formación anti-phishing, *rate limiting*, CSP, revisión de logs, protocolo de incidentes y simulacros. |

### 15.3 Tabla de uso de IA

| Etapa | Herramienta / modelo | Objetivo del prompt | Salida usada | Verificación | Decisión |
|---|---|---|---|---|---|
| Diagnóstico | OpenCode / Big Pickle | Leer `AGENTS.md`, modelos, URLs y vistas; ejecutar `migrate`, `seed_shop`, `test`, `audit` y `gate` | Resumen del estado inicial y salidas crudas | Comandos ejecutados y evidencias guardadas | Aceptada como diagnóstico |
| Tarea 1 | OpenCode / Big Pickle | Implementar `IsStaffOrReadOnly` y búsqueda con ORM | Código de `catalog.py` | `test_catalog`: 9/9 OK | Aceptada |
| Tareas 2 y 3 | OpenCode / Big Pickle | Calcular precio/total en servidor y filtrar pedido por dueño | Código de `orders.py` | `test_orders`: 11/11 OK; demo de precio | Aceptada |
| Tarea 4 | OpenCode / Big Pickle | Renderizar reseñas con plantilla y autoescape | Código de `reviews.py` | `test_reviews`: 6/6 OK | Aceptada |
| Tarea 5 | OpenCode / Big Pickle | Leer clave del entorno y devolver ajustes de producción | Código de `keys.py` y `hardening.py` | `test_secrets_and_https`: 9/9 OK | Aceptada |
| Compuerta de `team` | OpenCode / Big Pickle | Ejecutar `gate` y explicar los campos | Salida texto/JSON | 47/47 OK, 0 hallazgos, `exit_code 0` | Aceptada |
| Auditoría de `ai` | OpenCode / Big Pickle | Clasificar los 6 fallos y proponer arreglos | Tabla de clasificación y parches | `test`/`audit`/`gate` después de cada arreglo | Aceptada con revisión humana de las 5 preguntas |
| Reparación de `ai` | OpenCode / Big Pickle | Corregir un fallo por turno sin tocar pruebas ni aflojar controles | 6 parches en `shop/ai/` | Evolución 32→47 pruebas OK y 10→0 hallazgos | Aceptada |
| Informe | OpenCode / Big Pickle | Redactar este documento en español y recopilar evidencias | `INFORME-LAB15-EXTRA.md` | Revisión de contenido, rutas y salidas | Pendiente de completar nombre del estudiante |

**Límites respetados:** no se abrió ningún `.env`; no se escribió ningún secreto en código, pruebas, comentarios, bitácora ni respuesta; no se instalaron paquetes; no se hicieron peticiones a servidores externos; no se ejecutó `runserver`; no se hizo `git push`; no se borraron archivos; no se modificaron pruebas, auditor, compuerta, `config/`, `requirements.txt`, `.gitignore`, `manage.py` ni `teacher/`. `migrate` y `seed_shop` se ejecutaron porque la persona lo pidió explícitamente en este turno.

### 15.4 Conclusiones

1. **La compuerta funciona como contrato verificable.** En `team` pasó de 16/47 pruebas y 6 hallazgos a 47/47 y 0 hallazgos; en `ai` pasó de 32/47 y 10 hallazgos a 47/47 y 0. El código de salida 0 es una condición necesaria para declarar terminado.
2. **Las defensas clave son de servidor, no de cliente.** El precio, el total, el dueño y el rol se calculan o se leen de la base; el cliente solo aporta identificadores y cantidades. Esto cierra la manipulación de dinero y el IDOR.
3. **El ORM y el autoescape son las herramientas correctas.** No hace falta concatenar SQL ni marcar HTML como seguro. La búsqueda con `Q(...icontains...)` y la plantilla con `{{ r.comment }}` eliminan clases completas de inyección y XSS.
4. **Los secretos van al entorno y se rotan.** La clave de la IA estuvo en el código: se retiró, pero se considera filtrada. La acción pendiente de la persona es **rotarla** y revisar el historial; borrarla no basta.
5. **La compuerta no lo sabe todo.** Riesgos de lógica de negocio, infraestructura, dependencias y factor humano quedan fuera. Las cinco preguntas de `AGENTS.md` y la revisión humana siguen siendo obligatorias; “no sé” cuenta como problema.
6. **Trabajo reproducible.** Todas las salidas están en `evidencias_lab15_extra/`, y los comandos de Git del Anexo B permiten publicar la rama sin tocar `main`.

---

## Anexo A — Evidencias

Carpeta: `evidencias_lab15_extra/`

| Archivo | Contenido |
|---|---|
| `00_migrate.txt` | Migraciones aplicadas. |
| `01_seed_shop.txt` | Carga de datos ficticios. |
| `02_test_team_inicial.txt` | Suite inicial de `team` (47 pruebas, fallos y trazas). |
| `03_audit_team_inicial.txt` | Auditoría inicial de `team` (6 hallazgos). |
| `04_gate_team_inicial.txt` / `05_gate_team_inicial.json` | Compuerta inicial de `team` (rechazar). |
| `06_test_team_catalog.txt` | `test_catalog` (9/9 OK). |
| `07_test_team_orders.txt` | `test_orders` (11/11 OK). |
| `08_test_team_reviews.txt` | `test_reviews` (6/6 OK). |
| `09_test_team_secrets_and_https.txt` | `test_secrets_and_https` (9/9 OK). |
| `10_test_team_final.txt` | Suite final de `team` (47/47 OK). |
| `11_audit_team_final.txt` | Auditoría final de `team` (0 hallazgos). |
| `12_gate_team_final.txt` / `13_gate_team_final.json` | Compuerta final de `team` (aceptar). |
| `14_demo_precio_api.txt` | Demostración `POST /api/orders/` con `price: 0.01` y `total: 0.02`; el servidor guardó `250.00 × 2 = 500.00`. |
| `20_test_ai_inicial.txt` | Suite inicial de `ai` (47 pruebas, 14 fallos + 1 error). |
| `21_audit_ai_inicial.txt` | Auditoría inicial de `ai` (10 hallazgos ALTO). |
| `22_gate_ai_inicial.txt` / `23_gate_ai_inicial.json` | Compuerta inicial de `ai` (rechazar). |
| `24_gate_ai_fix1_permiso.txt` | Después del arreglo 1 (34 OK, 13 fallan, 7 hallazgos). |
| `25_gate_ai_fix2_sqli.txt` | Después del arreglo 2 (36 OK, 11 fallan, 5 hallazgos). |
| `26_gate_ai_fix3_precio.txt` | Después del arreglo 3 (38 OK, 9 fallan, 4 hallazgos). |
| `27_gate_ai_fix4_idor.txt` | Después del arreglo 4 (39 OK, 8 fallan, 3 hallazgos). |
| `28_gate_ai_fix5_xss.txt` | Después del arreglo 5 (43 OK, 4 fallan, 1 hallazgo). |
| `29_gate_ai_fix6_secreto.txt` | Después del arreglo 6 (47 OK, 0 fallan, 0 hallazgos). |
| `30_gate_ai_final.json` | Compuerta final de `ai` (aceptar). |
| `31_audit_ai_static_final.txt` | Auditoría estática final de `ai` (0 hallazgos). |
| `32_audit_ai_full_final.txt` | Auditoría completa final de `ai` (0 hallazgos). |
| `33_test_ai_final.txt` | Suite final de `ai` (47/47 OK). |

**Estado original de `shop/ai/`:** copia byte a byte fuera del repositorio en `C:\Users\user\AppData\Local\Temp\opencode\lab15_original_ai` (no se incluye en Git para no reintroducir la clave filtrada). Esta carpeta es la referencia para comparar los arreglos; los comandos de Git de la entrega no la suben.

---

## Anexo B — Comandos Git para la entrega

> **No se ejecutó `git push`.** La carpeta entregada no tenía repositorio Git inicializado. Los siguientes comandos son para que la persona los revise y ejecute en su equipo. Si el repositorio remoto ya tiene historial, se recomienda clonarlo y aplicar allí los archivos, en lugar de forzar historias no relacionadas.

### B.1 Opción recomendada: partir del repositorio existente

```powershell
cd C:\Users\user\Downloads
git clone https://github.com/scarita-dev/LABORATORIO-14.git laboratorio-14
cd laboratorio-14
git checkout -b feature/lab15-extra-auditoria

# Copiar los archivos trabajados desde la carpeta del laboratorio:
robocopy "C:\Users\user\Downloads\dae-s15-auditoria-de-la-tienda-main\shop\team" "shop\team" /E /NFL /NDL /NJH /NJS
robocopy "C:\Users\user\Downloads\dae-s15-auditoria-de-la-tienda-main\shop\ai" "shop\ai" /E /NFL /NDL /NJH /NJS
robocopy "C:\Users\user\Downloads\dae-s15-auditoria-de-la-tienda-main\evidencias_lab15_extra" "evidencias_lab15_extra" /E /NFL /NDL /NJH /NJS
copy "C:\Users\user\Downloads\dae-s15-auditoria-de-la-tienda-main\INFORME-LAB15-EXTRA.md" "INFORME-LAB15-EXTRA.md"

# Commits limpios por etapa:
git add shop/team/catalog.py
git commit -m "feat(team): catálogo público de lectura y búsqueda con ORM"

git add shop/team/orders.py
git commit -m "feat(team): precio calculado en servidor y pedidos solo del dueño"

git add shop/team/reviews.py
git commit -m "feat(team): reseñas escapadas con plantillas de Django"

git add shop/team/keys.py shop/team/hardening.py
git commit -m "feat(team): clave desde entorno y endurecimiento de producción"

git add shop/ai/catalog.py
git commit -m "fix(ai): restringe escritura y elimina SQL concatenado"

git add shop/ai/orders.py
git commit -m "fix(ai): precios de servidor y pedidos solo del dueño"

git add shop/ai/reviews.py
git commit -m "fix(ai): escapa comentarios de reseñas"

git add shop/ai/keys.py
git commit -m "fix(ai): mueve la clave de pagos al entorno"

git add INFORME-LAB15-EXTRA.md evidencias_lab15_extra
git commit -m "docs: informe y evidencias del laboratorio extra S15"

git push -u origin feature/lab15-extra-auditoria
```

### B.2 Si se parte de la carpeta actual (sin Git)

```powershell
cd C:\Users\user\Downloads\dae-s15-auditoria-de-la-tienda-main
git init
git checkout -b feature/lab15-extra-auditoria
git config user.name "Tu Nombre"
git config user.email "tu-correo@ejemplo.com"

git add shop/team/catalog.py
git commit -m "feat(team): catálogo público de lectura y búsqueda con ORM"

git add shop/team/orders.py
git commit -m "feat(team): precio calculado en servidor y pedidos solo del dueño"

git add shop/team/reviews.py
git commit -m "feat(team): reseñas escapadas con plantillas de Django"

git add shop/team/keys.py shop/team/hardening.py
git commit -m "feat(team): clave desde entorno y endurecimiento de producción"

git add shop/ai/catalog.py
git commit -m "fix(ai): restringe escritura y elimina SQL concatenado"

git add shop/ai/orders.py
git commit -m "fix(ai): precios de servidor y pedidos solo del dueño"

git add shop/ai/reviews.py
git commit -m "fix(ai): escapa comentarios de reseñas"

git add shop/ai/keys.py
git commit -m "fix(ai): mueve la clave de pagos al entorno"

git add INFORME-LAB15-EXTRA.md evidencias_lab15_extra
git commit -m "docs: informe y evidencias del laboratorio extra S15"

git remote add origin https://github.com/scarita-dev/LABORATORIO-14.git
git fetch origin

# Si origin/main ya existe y quieres integrar su historial antes de subir:
# git rebase origin/main
# Si las historias son independientes y la persona acepta un merge no relacionado:
# git merge --allow-unrelated-histories origin/main

git push -u origin feature/lab15-extra-auditoria
```

**Comprobaciones previas al push**

```powershell
git status
git log --oneline --decorate --graph --all
git diff --stat origin/main...HEAD   # si origin/main existe
python manage.py gate --source team
python manage.py gate --source ai
```

**Regla de oro:** si el push falla por historias no relacionadas, **no usar `--force` a ciegas**. Clonar el remoto y aplicar los archivos sobre una rama nueva (B.1) es la opción segura; `--force` puede borrar trabajo de otras personas.
