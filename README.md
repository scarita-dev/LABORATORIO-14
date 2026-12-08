# Laboratorio 15 — Seguridad en una aplicación de comercio electrónico

Rama acumulativa basada en el Laboratorio 14. Mantiene el catálogo, el carrito compartido, los
pedidos, la vista `Exams API` y el proyecto de películas en `/labs`, y agrega:

- Autenticación **JWT** con `djangorestframework-simplejwt` (access de 15 minutos, refresh de
  1 día, rotación y blacklist).
- Permisos granulares: catálogo de **lectura pública** y escritura solo para `is_staff`;
  pedidos solo para usuarios autenticados.
- **Total recalculado en el servidor** con los precios actuales de la base de datos.
- **Aislamiento de pedidos** por usuario (un pedido ajeno devuelve `404`).
- **Refresco automático** de tokens en Axios con reintento y cierre de sesión seguro.
- Secretos y URL de la API en `.env`, con `.env.example` versionado y `.env` ignorado.
- 24 pruebas automatizadas y un script de auditoría HTTP con 18 casos.

La evidencia completa está en
[`docs_evidencias/evidencias-lab15/INFORME-LAB15.md`](docs_evidencias/evidencias-lab15/INFORME-LAB15.md)
y sus respaldos en [`docs_evidencias/evidencias-lab15/`](docs_evidencias/evidencias-lab15/).

## Arquitectura de seguridad

### Servidor (`Lab08_DRF-main/`)

- `config/settings.py`
  - `JWTAuthentication` como único mecanismo.
  - `DEFAULT_PERMISSION_CLASSES = [IsAuthenticated]` (seguro por defecto).
  - `SIMPLE_JWT` con `ACCESS_TOKEN_LIFETIME`, `REFRESH_TOKEN_LIFETIME`,
    `ROTATE_REFRESH_TOKENS` y `BLACKLIST_AFTER_ROTATION`.
  - `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS` y `CORS_ALLOWED_ORIGINS` desde `.env`.
  - Cabeceras de seguridad y HTTPS/HSTS cuando `DEBUG=False`.
- `config/permissions.py`: `IsAdminOrReadOnly` (lectura pública, escritura staff).
- `accounts/`
  - `urls.py`: `/api/auth/token/`, `/api/auth/token/refresh/`, `/api/auth/login/`,
    `/api/auth/me/`, `/api/auth/logout/`.
  - `serializers.py`: `UserTokenObtainPairSerializer` agrega `user` e `is_staff` a la
    respuesta estándar de SimpleJWT.
  - `views.py`: `LoginView`, `MeView` y `LogoutView` (revoca el refresh en la blacklist).
- `catalog/views.py`: `CategoryViewSet` y `ProductViewSet` con `IsAdminOrReadOnly`.
- `quiz/views.py`: conserva lectura pública y restringe escritura al personal.
- `orders/views.py`: `IsAuthenticated` y `queryset` filtrado por `request.user`.
- `orders/serializers.py`: solo acepta `items`; calcula `unit_price` y `total` en el servidor
  dentro de `transaction.atomic()` y descuenta stock con `UPDATE` condicional.
- `catalog/tests.py` y `orders/tests.py`: 24 pruebas de autenticación, permisos, integridad y
  aislamiento.

### Cliente (`cinemax-lab10-componentes-eventos-lab11-comunicacion-componentes/`)

- `src/services/sessionStorage.js`: única fuente de verdad para `access`, `refresh` y `user`.
- `src/services/apiClient.js`:
  - request interceptor con `Authorization: Bearer <access>`;
  - response interceptor que detecta `401`, refresca con el `refresh`, reintenta la petición
    original y limpia la sesión + redirige a `/login` si el refresco falla.
  - una sola renovación simultánea (`refreshPromise`) y protección contra bucles (`_retry`).
- `src/services/authService.js`: login guarda el par JWT; logout revoca el refresh en el
  servidor y limpia el navegador.
- `src/components/AuthProvider/`: sesión global sin exponer tokens a los componentes.
- `.env` / `.env.example`: `VITE_API_URL` fuera del código.

## Endpoints

| Recurso | URL | Permiso |
| --- | --- | --- |
| Obtener token | `POST /api/auth/token/` o `/api/auth/login/` | Público |
| Refrescar token | `POST /api/auth/token/refresh/` | Refresh válido |
| Identidad | `GET /api/auth/me/` | Bearer |
| Cerrar sesión | `POST /api/auth/logout/` | Bearer + refresh |
| Catálogo | `GET /api/products/`, `GET /api/categories/` | Público |
| Crear/editar/borrar producto | `POST/PUT/PATCH/DELETE /api/products/` | `is_staff` |
| Pedidos | `GET/POST /api/orders/`, `GET /api/orders/{id}/` | Bearer, solo propios |
| Exámenes (laboratorio previo) | `GET /api/exams/` | Público; escritura staff |

`POST /api/orders/` recibe únicamente:

```json
{ "items": [{ "product_id": 1, "quantity": 2 }] }
```

Cualquier `total`, `unit_price`, `status` o `user` enviado por el cliente se descarta.

## Puesta en marcha

```powershell
# Backend
cd Lab08_DRF-main
python -m pip install -r requirements.txt
Copy-Item .env.example .env      # completar DJANGO_SECRET_KEY
python manage.py migrate
python manage.py seed_catalog    # opcional: catálogo de demostración
python manage.py createsuperuser # si aún no existe
python manage.py runserver 127.0.0.1:8000
```

```powershell
# Frontend (otra terminal)
cd cinemax-lab10-componentes-eventos-lab11-comunicacion-componentes
Copy-Item .env.example .env
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

La tienda se sirve en `http://127.0.0.1:5173/`. La API se configura con
`VITE_API_URL`; el valor por defecto de ejemplo es `http://127.0.0.1:8000/api`.

## Pruebas y evidencias

```powershell
cd Lab08_DRF-main
python manage.py test -v 2
```

Resultado: **24 pruebas, todas correctas**. Salida en
[`docs_evidencias/evidencias-lab15/pruebas-backend.txt`](docs_evidencias/evidencias-lab15/pruebas-backend.txt).

```powershell
# Desde la raíz, con el backend migrado
python docs_evidencias/evidencias-lab15/probar_seguridad_api.py
```

El script levanta Django en `127.0.0.1:8015`, crea los usuarios de prueba
(`lab15_customer`, `lab15_second_customer`, `lab15_staff`, contraseña `Lab15Demo!2026`) y
escribe [`api-responses.json`](docs_evidencias/evidencias-lab15/api-responses.json) con 18
casos y los tokens enmascarados.

## Auditoría y pendientes

La sección 8 del informe contiene la lista OWASP API Top 10 / OWASP Top 10 aplicada a la
tienda, con hallazgo, corrección y pendiente. Los pendientes principales para producción son:

1. HTTPS obligatorio y cookies `HttpOnly` + `Secure` + `SameSite` para el refresh.
2. Throttling y bloqueo progresivo en `/api/auth/login/`.
3. Corrección de SSRF en la descarga de `image_url` (bloquear rangos privados).
4. CSP, HSTS, proxy inverso y logs de seguridad.
5. Versionado `/api/v1/` y auditoría de dependencias en CI.

## Git

El laboratorio se entrega en una rama nueva, sin modificar `main`. Los comandos exactos están
en la sección 10 del informe y en la respuesta final de la entrega.
