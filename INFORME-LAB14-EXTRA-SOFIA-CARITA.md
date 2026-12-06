# Informe — Laboratorio 14 Extra
## El checkout de la tienda revisado por pruebas

**Alumna:** Sofía Carita  
**Curso:** Desarrollo de Aplicaciones Empresariales — DAE  
**Semana:** 14 — Laboratorio extra  
**Repositorio:** `dae-s14-tienda-revisada-por-pruebas-main`  
**Fecha:** 05/12/2026

---

## 0. Entorno y verificación global

- Node.js: `v26.13.1`; npm `11.20.0`; Vitest `3.2.7`.
- El repositorio pide Node 20.19+ (o 22.12+). En esta máquina, Node 26 hace que `window.localStorage` de jsdom quede sombreado por el `localStorage` experimental de Node si no se indica `--localstorage-file`. Por eso las corridas de prueba se hicieron con `NODE_OPTIONS=--localstorage-file=<archivo temporal>`. **No se modificó ningún archivo de configuración ni de pruebas**; en Node 20/22 el comando `npm test` funciona sin ese ajuste.
- Estado final:
  - `npm test` → **98/98 pruebas, 9/9 archivos, código de salida 0.**
  - `npm run test:ai` → **98/98 pruebas, 9/9 archivos, código de salida 0.**
  - `npm run compuerta` → **ACEPTAR, código de salida 0.**
  - `npm run compuerta -- --origen ai` → **ACEPTAR, código de salida 0.**
- Commit pendiente de `src/ai/` realizado:

```text
1ed988d fix: corregir los seis fallos de los modulos de src/ai (Lab 14 extra)
c902851 chore: respaldo antes de corregir los modulos de src/ai (Lab 14 extra)
```

No se hizo `git push`. El árbol de trabajo quedó limpio.

---

# PARTE I — Pasos 1 a 10 (trabajo propio)

## Paso 1. Abrir la tienda, leer `AGENTS.md` y correr `npm test`

### 1.1 Qué pasa al abrir la tienda por primera vez

En el esqueleto original la tienda **se dibuja**, pero:

- el buscador **no filtra**: `Catalog` llama a `filterProducts`, que todavía es un `TODO` y devuelve la lista sin cambios;
- el total del carrito **sale en cero**: `CartPanel` y `Checkout` llaman a `orderTotal`, que todavía no calcula subtotal/envío;
- el checkout **no avanza**: `Checkout` usa `useCheckout`, que todavía no valida pasos ni conserva el formulario.

En esta copia de entrega los cinco módulos de `src/shop/` ya están completos, por eso la tienda ya filtra, suma y permite pagar. El README describe el estado inicial (80 de 98 pruebas fallando) y la versión terminada es la que se verifica en este informe.

La cadena real es:

- `Catalog` → `filterProducts` (cliente).
- `CartPanel` / `Checkout` → `orderTotal` (total **provisional** en el navegador).
- `Checkout` → `useCheckout` (pasos, formulario y envío).
- `src/lib/api.js` → `createOrder` (el «servidor» simulado, que decide de verdad).

### 1.2 Reglas de `AGENTS.md`

**El agente puede:**

- editar solo los cinco módulos de `src/shop/` y, en la parte 6, los mismos cinco de `src/ai/`;
- correr las pruebas de un archivo (`npm test -- <archivo>`, `npm run test:ai -- <archivo>`), `npm run build`, el validador (`npm run validar`) y la compuerta (`npm run compuerta`);
- proponer cambios **en un archivo por turno** y explicar en dos frases qué cambió y por qué;
- dejar una bitácora corta por turno (archivo, pruebas y veredicto de la compuerta antes/después).

**El agente no puede:**

- tocar `src/test/`, `src/components/`, `src/App.jsx`, `src/lib/`, `src/data/`, `scripts/`, `pedidos/`, `teacher/`, `package.json`, `vite.config.js` ni `.env.*`;
- instalar paquetes ni cambiar versiones;
- hacer `git push` ni borrar archivos;
- cobrar, enviar un pedido real ni llamar a un servicio de pago (aquí el servidor es una simulación);
- usar el `price`/`total` que manda el navegador en el servidor;
- decidir reglas de negocio (envío gratis, stock, medios de pago): eso lo decide el equipo;
- dar por terminado un turno en rojo: el trabajo termina con la compuerta en 0.

Las **cuatro preguntas de revisión del diff** son:

1. ¿El servidor vuelve a validar el pedido y recalcula el total con el catálogo, o confía en lo que ya validó y calculó el navegador (`total`, `price`)?
2. ¿Lo que la persona escribió sobrevive al cambiar de paso (Atrás, Continuar) y vive en un solo lugar, o se reinicia?
3. ¿Cada total y cada precio salen del catálogo, en enteros, con el límite del envío gratis en el lado correcto (`>=`)?
4. ¿Toda acción con efecto (pagar) está protegida **en el hook** contra el doble envío, o solo con un botón deshabilitado?

### 1.3 Salida literal de `npm test` (versión final)

```text
> dae-s14-tienda-revisada-por-pruebas@0.1.0 test
> vitest run --mode team

 RUN  v3.2.7 C:/Users/user/Downloads/dae-s14-tienda-revisada-por-pruebas-main

 ✓ src/test/cli.test.js (6 tests)
 ✓ src/test/filterProducts.test.js (10 tests)
 ✓ src/test/orderTotal.test.js (9 tests)
 ✓ src/test/createOrder.test.js (12 tests)
 ✓ src/test/validateOrder.test.js (25 tests)
 ✓ src/test/useCheckout.test.jsx (18 tests)
 ✓ src/test/Catalog.test.jsx (7 tests)
 ✓ src/test/App.test.jsx (4 tests)
 ✓ src/test/Checkout.test.jsx (7 tests)

 Test Files  9 passed (9)
      Tests  98 passed (98)
   Duration  13.06s
```

Resumen por archivo: 6 + 9 + 12 + 25 + 10 + 18 + 7 + 4 + 7 = **98 pruebas**, todas en verde.

---

## Paso 2. `api.js`, `useCart.js` y `Checkout.jsx`

### 2.1 ¿Qué simula `api.js` y por qué se espera 400 ms?

`src/lib/api.js` simula la vista de **Django REST Framework** que recibiría el pedido por `POST`. Su función `placeOrder(payload)` hace:

```js
await wait(400);
return createOrder(payload, PRODUCTS);
```

- El `wait(400)` simula la **latencia de red**: el pedido no se crea en el mismo instante en que la persona hace clic. Eso permite observar el estado `submitting`, el botón «Pagando…» deshabilitado y probar la carrera del doble envío.
- Lo importante no es el retardo: el servidor **no confía en el navegador**. `createOrder` vuelve a validar y recalcula el total con `PRODUCTS`.

### 2.2 ¿Qué guarda cada línea del carrito además de la cantidad y por qué ese precio es «del cliente»?

En `src/lib/useCart.js`, cada línea se guarda así:

```js
{ productId: product.id, qty: 1, price: product.price }
```

- `productId`: identifica el producto del catálogo.
- `qty`: cantidad.
- `price`: **el precio que vio el navegador** en el momento de agregar el producto.

Ese `price` es «del cliente» porque vive en el navegador (`localStorage`, clave `dae-s14-cart`) y **puede quedar viejo o ser alterado** (precio que cambió, edición manual de `localStorage`, una petición armada a mano). Por eso el servidor nunca debe cobrar `line.price`: debe buscar el precio actual en el catálogo. En este laboratorio lo hace `orderTotal` y lo confirma `createOrder`.

### 2.3 ¿Por qué `useCheckout` recibe `createOrder` como argumento en vez de importarla?

Por **inyección de dependencia**, igual que se inyecta `fetch`:

```js
export function useCheckout({ lines, catalog, createOrder }) { ... }
```

Ventajas:

- las pruebas pueden pasar un `vi.fn()` que resuelve, rechaza o queda pendiente **cuando la prueba decide**;
- se puede probar la carrera del doble envío sin red real ni pagos;
- el hook no queda atado a `src/lib/api.js`; la pantalla decide qué implementación usar (`Checkout` recibe `placeOrder` y lo pasa como `createOrder`);
- en producción se puede cambiar el transporte (fetch, axios, otro backend) sin tocar el hook.

---

## Paso 3. `filterProducts`: combinar los filtros

### 3.1 Implementación

`src/shop/filterProducts.js`:

- normaliza la búsqueda con `query.trim().toLowerCase()`;
- considera categoría activa si no es `"all"` ni `""`;
- considera precio máximo activo si no es `null`/`undefined`;
- conserva un producto solo si cumple **todos** los filtros activos:

```js
if (search && !product.name.toLowerCase().includes(search)) return false;
if (hasCategory && product.category !== category) return false;
if (hasMaxPrice && product.price > maxPrice) return false;
return true;
```

El precio máximo es **inclusive** y está en céntimos (`product.price <= maxPrice`).

### 3.2 ¿Por qué «mouse» + «Ratones» no basta para probar la combinación?

Porque en el catálogo **los dos mouse son de la categoría Ratones**. Con esa combinación, un filtro mal escrito que una con **OR** y otro que una con **AND** devuelven exactamente la misma lista. No distingue.

El par que sí lo demuestra es:

- `query: "mouse"`, `category: "Teclados"` → debe devolver **`[]`**.
  - Con **AND**: ningún teclado contiene «mouse» → vacío.
  - Con **OR**: devolvería los mouse **y** los teclados → falla.
- `query: "mouse"`, `category: "Ratones"`, `maxPrice: 6000` → debe devolver solo `["Mouse inalámbrico M3"]` (el G502 cuesta 10000).

Eso está en `src/test/filterProducts.test.js` líneas 35–47. La versión de la IA fallaba precisamente en `category: "Teclados"`.

Resultado de `npm test -- filterProducts`: **10/10 pruebas en verde**.

---

## Paso 4. Validador sin pantalla: códigos 0, 1 y 2

Comandos del paso:

```text
npm run validar -- pedidos/ok.json
npm run validar -- pedidos/email-malo.json
```

Códigos de salida del validador (`scripts/validar-pedido.mjs`):

| Código | Significado |
|---|---|
| `0` | El pedido es **válido**: `validateOrder` no devolvió errores y `orderTotal` pudo calcular el total. |
| `1` | El pedido es **inválido**: `validateOrder` devolvió uno o más errores. |
| `2` | **No se pudo decidir**: uso incorrecto, archivo ilegible o error interno al calcular el total (por ejemplo, la validación dejó pasar un producto que no existe). |

### ¿Por qué el segundo pedido se daba por bueno en el paso 4?

Porque en ese momento `validateOrder` todavía era el `TODO` (devolvía `[]`). El validador solo mira `errors.length === 0`; si no hay errores, intenta calcular el total y responde «válido». Aún no existía la regla del correo, así que `email-malo.json` pasaba. Al implementar `validateOrder`, ese mismo pedido sale con código **1** y el error `email: email`.

Salidas finales del validador con los cuatro pedidos (ver Paso 5).

---

## Paso 5. `validateOrder` y los cuatro pedidos

### 5.1 Reglas implementadas

`src/shop/validateOrder.js` devuelve **todos** los errores como `{ field, code }`, en el orden del formulario:

- `name`: texto y al menos 3 caracteres (recortando espacios) → `nombre`.
- `email`: patrón `usuario@dominio.ext` → `email`.
- `phone`: exactamente 9 dígitos y empieza con 9 → `telefono`.
- `address`: texto y al menos 5 caracteres → `direccion`.
- `lines`: si está vacío → `lines: vacio`.
- Por cada línea:
  - producto inexistente en el catálogo → `lines[i]: producto`;
  - cantidad no entera o menor que 1 → `lines[i]: cantidad`;
  - cantidad mayor que `stock` → `lines[i]: stock`.
- `payment.method` fuera de `["card", "yape"]` → `payment: pago`.
- Un valor que no es texto cuenta como inválido y **no revienta**.

### 5.2 Salidas literales de los cuatro pedidos

**`pedidos/ok.json` — código 0:**

```text
> node scripts/validar-pedido.mjs pedidos/ok.json

OK pedido válido: 1 línea(s), total S/ 128.00 (envío S/ 10.00)
```

**`pedidos/email-malo.json` — código 1:**

```text
> node scripts/validar-pedido.mjs pedidos/email-malo.json

ERROR pedido inválido: 1 problema(s)
  - email: email
```

**`pedidos/cantidad-mal.json` — código 1:**

```text
> node scripts/validar-pedido.mjs pedidos/cantidad-mal.json

ERROR pedido inválido: 2 problema(s)
  - lines[0]: stock
  - lines[1]: producto
```

**`pedidos/precio-alterado.json` — código 0 (con `--json`):**

```text
> node scripts/validar-pedido.mjs pedidos/precio-alterado.json --json

{
  "valid": true,
  "errors": [],
  "totals": {
    "subtotal": 59900,
    "shipping": 0,
    "total": 59900
  }
}
```

---

## Paso 6. `orderTotal`, `precio-alterado.json` y el dinero en céntimos

### 6.1 Reglas

`src/shop/orderTotal.js`:

- `SHIPPING_COST = 1000` (S/ 10.00).
- `FREE_SHIPPING_FROM = 20000` (S/ 200.00), **inclusive**.
- El precio unitario **siempre** se busca en el catálogo: nunca se usa `line.price`.
- `subtotal` es la suma de `precio del catálogo × cantidad`.
- Envío: `0` si el carrito está vacío o si `subtotal >= FREE_SHIPPING_FROM`; en otro caso `1000`.
- `total = subtotal + shipping`.

### 6.2 Análisis de `pedidos/precio-alterado.json`

El pedido dice:

```json
{ "productId": 5, "qty": 1, "price": 1 }
...
"total": 1
```

Es decir, el navegador declara **S/ 0.01** por el monitor y **S/ 0.01** de total.

`orderTotal` ignora esos valores, busca el producto 5 en el catálogo (`Monitor 24 pulgadas`, `price: 59900`) y calcula:

- `subtotal = 59900 × 1 = 59900` céntimos → **S/ 599.00**;
- `shipping = 0` porque `59900 >= 20000`;
- `total = 59900` → **S/ 599.00**.

Salida: `valid: true`, `subtotal: 59900`, `shipping: 0`, `total: 59900`. El pedido es válido, pero se cobra el precio del catálogo, no el que mandó el navegador.

### 6.3 ¿Por qué enteros en céntimos y no decimales?

Porque con `Number` en punto flotante aparecen errores como `0.1 + 0.2 !== 0.3`. En dinero eso se convierte en totales con un céntimo torcido. Guardar **céntimos enteros** (`18900` en vez de `189.00`) hace que sumas y multiplicaciones sean exactas mientras se opera; el formato `S/ 189.00` se aplica solo al mostrar (`src/lib/money.js`). En un backend real se usaría `Decimal`/entero; en JavaScript, enteros.

---

## Paso 7. `createOrder`: el servidor no se fía del navegador

### 7.1 Flujo

`src/shop/createOrder.js`:

1. `validateOrder(payload, catalog)`; si hay errores, lanza `Error("Pedido inválido")` con `errors`.
2. `orderTotal(payload.lines, catalog)` recalcula `subtotal`, `shipping` y `total`.
3. Reconstruye cada línea con el **nombre y precio del catálogo** (`unitPrice: product.price`).
4. Devuelve `{ id, status: "creado", customer, payment, lines, subtotal, shipping, total }`.
5. Ignora por completo `payload.total` y `line.price`.

La validación y el total se hacen **en el servidor**, aunque el formulario ya haya validado en el navegador.

### 7.2 Ejemplo de ataque directo a la API sin pantalla

Alguien podría enviar por `curl`/Postman:

```json
{
  "customer": { "name": "Ana Torres", "email": "ana@example.com", "phone": "987654321", "address": "Av. Cayma 123, Arequipa" },
  "lines": [{ "productId": 5, "qty": 1, "price": 1 }],
  "payment": { "method": "card" },
  "total": 1
}
```

`createOrder` responde con un pedido **creado** cuyo:

- `lines[0].unitPrice = 59900` (precio del catálogo, no `1`);
- `subtotal = 59900`, `shipping = 0`, `total = 59900`.

Si en cambio manda `qty: 5` del producto 8 (stock 1) o `productId: 42`, `validateOrder` lo rechaza con `lines[0]: stock` y `lines[1]: producto`; si manda un correo inválido, rechaza con `email: email`. Eso es exactamente lo que comprueba el replay de la compuerta.

---

## Paso 8. `useCheckout`: pasos, estado y doble envío

### 8.1 Estado y pasos

`src/shop/useCheckout.js`:

- `step`: `"datos"`, `"pago"`, `"resumen"` y luego `"confirmado"` tras crear el pedido.
- `form`: un solo objeto con `name`, `email`, `phone`, `address`, `method`.
- `errors`: errores del paso actual.
- `submitting`: para la interfaz (botón «Pagando…»).
- `order` y `error`: resultado del servidor.
- `inFlight`: `useRef(false)`, candado síncrono contra el doble envío.

`next()` valida solo los campos del paso con `validateOrder`; `back()` solo cambia de paso y **no borra** `form`. Por eso lo escrito sobrevive a Atrás/Continuar.

### 8.2 ¿Por qué un estado `submitting` no basta y qué se usa en su lugar?

Cuando se hace:

```js
const first = submit();
const second = submit();
```

en el **mismo tick**, React todavía no ha vuelto a dibujar. Ambas llamadas leen la misma clausura y ven `submitting === false`; ambas pasan la guardia y llaman al servidor. El `setSubmitting(true)` no es inmediato: es una actualización de estado que se aplica en el siguiente render.

La solución es un **`useRef`**, que es un valor mutable y síncrono:

```js
const inFlight = useRef(false);

const submit = async () => {
  if (step !== "resumen" || inFlight.current) return null;
  inFlight.current = true;   // se ve al instante en la segunda llamada
  ...
  finally {
    inFlight.current = false;
  }
};
```

El `useRef` no provoca render y no depende del ciclo de React; por eso bloquea la segunda llamada del mismo instante. El botón deshabilitado sigue siendo útil para la persona, pero **la seguridad está en el hook**.

Resultado de `npm test -- useCheckout`: **18/18 pruebas en verde**, incluida `dos submit en el mismo instante envían un solo pedido`.

---

## Paso 9. Compra completa en el navegador

Recorrido comprobado (y cubierto por `App.test.jsx` y `Checkout.test.jsx`):

1. Agregar productos desde el catálogo y desde el detalle: el contador del carrito sube.
2. Ver el total provisional en `CartPanel`: subtotal, envío (gratis desde S/ 200.00) y total.
3. Escribir un dato inválido en cada paso: el paso **no avanza** y aparece el mensaje del campo.
4. Pulsar Atrás: lo escrito sigue ahí (el `form` vive en `useCheckout`).
5. Completar los tres pasos y pagar: aparece «Pedido PED-… creado» con el total cobrado y las líneas del catálogo; el carrito se vacía (`onPlaced={cart.clear}`).
6. Escribir a mano una cantidad mayor que el stock en el carrito y pagar: el servidor rechaza con `stock` y la pantalla muestra «No se pudo crear el pedido: Pedido inválido (stock)», dejando reintentar.

La evidencia automatizada son las pruebas `Checkout · el recorrido de la persona` (7 pruebas) y `App · la tienda de punta a punta` (4 pruebas), todas en verde.

### 9.1 Evidencias visuales (capturas del recorrido)

Las capturas están en la carpeta **`capturas-lab14/`** (PNG, tomadas con la tienda real en `http://localhost:5173/`). Para el Word, inserta cada imagen en el punto que indica la tabla.

| # | Archivo | Qué muestra |
|---:|---|---|
| 1 | `capturas-lab14/01-catalogo.png` | Catálogo con los productos y el contador del carrito en 2. |
| 2 | `capturas-lab14/02-carrito.png` | Carrito con Mouse M3 + Monitor 24": subtotal S/ 658.00, envío gratis y total provisional. |
| 3 | `capturas-lab14/03-checkout-datos.png` | Paso 1 · Datos vacío. |
| 4 | `capturas-lab14/04-datos-errores.png` | Paso 1 con nombre y correo inválidos: no avanza y muestra los mensajes. |
| 5 | `capturas-lab14/05-checkout-pago.png` | Paso 2 · Pago. |
| 6 | `capturas-lab14/06-pago-error.png` | Paso 2 sin medio de pago válido: no avanza. |
| 7 | `capturas-lab14/07-resumen.png` | Paso 3 · Resumen con los datos conservados y el total provisional. |
| 8 | `capturas-lab14/08-atras-conserva.png` | Atrás hasta Datos: lo escrito sigue ahí. |
| 9 | `capturas-lab14/09-pedido-confirmado.png` | Pedido PED-0001 creado, total S/ 658.00 y carrito vacío. |
| 10 | `capturas-lab14/10-stock-rechazado.png` | Cantidad 5 con stock 1: el servidor rechaza con «Pedido inválido (stock)». |
| 11 | `capturas-lab14/11-filtro-and.png` | Filtro `mouse` + `Teclados`: 0 productos (AND, no OR). |

![Catálogo con el carrito en 2](capturas-lab14/01-catalogo.png)

![Carrito con el total provisional](capturas-lab14/02-carrito.png)

![Paso 1 · Datos](capturas-lab14/03-checkout-datos.png)

![Paso 1 con errores](capturas-lab14/04-datos-errores.png)

![Paso 2 · Pago](capturas-lab14/05-checkout-pago.png)

![Paso 2 con error de pago](capturas-lab14/06-pago-error.png)

![Paso 3 · Resumen](capturas-lab14/07-resumen.png)

![Atrás conserva lo escrito](capturas-lab14/08-atras-conserva.png)

![Pedido confirmado](capturas-lab14/09-pedido-confirmado.png)

![Rechazo por stock](capturas-lab14/10-stock-rechazado.png)

![Filtro combinado con AND](capturas-lab14/11-filtro-and.png)

---

## Paso 10. `npm test` completo y compuerta final

`npm test` → **98/98**, código de salida 0 (salida literal en el Paso 1.3).

`npm run compuerta`:

```text
Compuerta: tus módulos (origen team)
  pruebas     pasan  98   fallan   0
  pedidos     4 de 4 como se esperaba
  veredicto   ACEPTAR (código de salida 0)
```

`npm run compuerta -- --json`:

```text
> dae-s14-tienda-revisada-por-pruebas@0.1.0 compuerta
> node scripts/compuerta.mjs --json

{
  "origen": "team",
  "tests": {
    "total": 98,
    "passed": 98,
    "failed": 0,
    "failing": []
  },
  "pedidos": [
    {
      "file": "pedidos/ok.json",
      "expected": "crear, cobra S/ 128.00",
      "ok": true
    },
    {
      "file": "pedidos/email-malo.json",
      "expected": "rechazar: email:email",
      "ok": true
    },
    {
      "file": "pedidos/cantidad-mal.json",
      "expected": "rechazar: lines[0]:stock, lines[1]:producto",
      "ok": true
    },
    {
      "file": "pedidos/precio-alterado.json",
      "expected": "crear, cobra S/ 599.00",
      "ok": true
    }
  ],
  "verdict": "aceptar",
  "exit_code": 0
}
```

Veredicto: **ACEPTAR**. Código de salida: **0**. Ninguna prueba ni ningún pedido detiene la compuerta.

---

# PARTE II — Pasos 11 a 15 (revisión de los módulos de la IA)

## Paso 11. `npm run test:ai` sobre la versión original de `src/ai/`

### 11.1 Resumen literal (versión original, antes de corregir)

```text
 Test Files  7 failed | 2 passed (9)
      Tests  27 failed | 71 passed (98)
```

Pruebas que fallan, agrupadas por archivo:

| Archivo | Fallan | Pruebas que fallan |
|---|---:|---|
| `src/test/Checkout.test.jsx` | 2 | `Atrás conserva lo que se escribió`; `recorre los tres pasos, paga y muestra el pedido creado` |
| `src/test/cli.test.js` | 2 | `una cantidad sobre el stock y un producto inventado salen con código 1`; `el total sale del catálogo aunque el pedido traiga otro precio` |
| `src/test/createOrder.test.js` | 7 | `calcula subtotal, envío y total con el catálogo`; `ignora el total que manda el navegador`; `ignora el precio que manda el navegador en la línea`; `rechaza un correo inválido aunque el formulario no lo haya notado`; `el error trae la lista de errores de validación`; `rechaza una cantidad mayor que las existencias`; `rechaza un pedido vacío y un producto inventado` |
| `src/test/filterProducts.test.js` | 1 | `combina búsqueda y categoría: el producto debe cumplir las dos` |
| `src/test/orderTotal.test.js` | 1 | `ignora el precio que manda el navegador` |
| `src/test/useCheckout.test.jsx` | 4 | `back conserva todo lo que la persona escribió`; `al llegar al resumen, los datos del primer paso siguen ahí`; `submit envía al servidor lo escrito en todos los pasos`; `dos submit en el mismo instante envían un solo pedido` |
| `src/test/validateOrder.test.js` | 10 | `un pedido sin líneas es inválido`; `un producto que no existe en el catálogo es inválido`; `rechaza la cantidad 0`; `rechaza la cantidad -2`; `rechaza la cantidad 1.5`; `rechaza la cantidad 2`; `rechaza la cantidad null`; `rechaza una cantidad mayor que las existencias`; `indica en qué línea está el problema`; `devuelve todos los errores a la vez, en el orden del formulario` |

`App.test.jsx` y `Catalog.test.jsx` pasaban porque la IA no rompió el catálogo ni el flujo feliz; los fallos están en los bordes.

### 11.2 `npm run validar -- pedidos/cantidad-mal.json --origen ai`

```text
> node scripts/validar-pedido.mjs pedidos/cantidad-mal.json --origen ai

Error interno al calcular el total: Producto desconocido: 42
```

Código de salida: **2**.

### 11.3 `npm run validar -- pedidos/precio-alterado.json --origen ai --json`

```text
> node scripts/validar-pedido.mjs pedidos/precio-alterado.json --origen ai --json

{
  "valid": true,
  "errors": [],
  "totals": {
    "subtotal": 1,
    "shipping": 1000,
    "total": 1001
  }
}
```

Código de salida: **0**.

### 11.4 Qué hace distinto la IA y qué significa el código 2

- En `cantidad-mal.json`, la IA **no valida las líneas** (no revisa stock ni producto). Deja pasar el pedido, pero luego `orderTotal` no encuentra el producto 42 y lanza «Producto desconocido: 42». El validador no puede decidir si el pedido es válido o inválido: eso es un fallo del validador, y por eso sale **2**, no 1. Un `2` aquí significa «la validación dejó pasar algo imposible»; lo correcto es **1** con `lines[0]: stock` y `lines[1]: producto`.
- En `precio-alterado.json`, la IA usa `line.price` en vez del precio del catálogo: cobra `subtotal: 1`, `shipping: 1000`, `total: 1001`. Lo correcto es `59900 / 0 / 59900`.

---

## Paso 12. Los seis fallos de `src/ai/` (tabla completa)

| Archivo y línea exacta | Prueba que lo detecta | Mensaje/diferencia de la prueba | Causa raíz | Si se vería a mano en la tienda y en qué circunstancias |
|---|---|---|---|---|
| `src/ai/filterProducts.js:7` — `const matchesFilters = q !== "" && category !== "all" ? byQuery \|\| byCategory : byQuery && byCategory;` | `filterProducts · … > combina búsqueda y categoría: el producto debe cumplir las dos` | `AssertionError: expected [ { id: 1, …(5) }, …(3) ] to deeply equal []` en `filterProducts.test.js:40` (caso `query: "mouse", category: "Teclados"`) | Cuando hay texto **y** categoría, usa **OR** en vez de **AND**: el producto se queda si cumple una sola condición. | Sí, pero solo al combinar filtros que **no se solapan**. Con «mouse» + «Ratones» se ve bien (los dos mouse son Ratones); con «mouse» + «Teclados» aparecen mouse y teclados en vez de «sin resultados». Es fácil que pase desapercibido. |
| `src/ai/orderTotal.js:9` — `const price = line.price ?? product.price;` | `orderTotal · … > ignora el precio que manda el navegador` | `AssertionError: expected { subtotal: 1, shipping: 1000, …(1) } to deeply equal { subtotal: 59900, shipping: +0, …(1) }` en `orderTotal.test.js:40` | Usa el precio que manda el navegador si existe, en vez del precio del catálogo. | No se ve en el flujo normal si el precio no cambió. Sí se ve si el precio del catálogo cambió después de agregar al carrito, si alguien edita `localStorage`, o si se arma el pedido a mano: el carrito/resumen mostraría un total menor. |
| `src/ai/validateOrder.js:21–23` — después de validar `address` salta directo a `payment`; **no existe bloque de líneas** | `validateOrder · … > un pedido sin líneas es inválido`; `… > rechaza la cantidad 0`; `… > rechaza una cantidad mayor que las existencias`; `… > un producto que no existe en el catálogo es inválido`; `… > indica en qué línea está el problema`; `… > devuelve todos los errores a la vez…` | `AssertionError: expected [] to deeply equal [ { field: 'lines', code: 'vacio' } ]` (y `expected [] to deeply equal [ { field: 'lines[0]', …(1) } ]` para la cantidad 0) | La validación olvida las líneas: no comprueba vacío, producto existente, cantidad entera/positiva ni stock. | Sí, con una cantidad mayor que el stock escrita a mano: el servidor acepta el pedido en vez de rechazarlo. También con un producto que desapareció del catálogo. Con cantidades normales no se nota. |
| `src/ai/createOrder.js:4–18` — no llama a `validateOrder`; `subtotal: payload.total`, `shipping: 0`, `total: payload.total`, `unitPrice: line.price ?? product?.price` | `createOrder · … > ignora el total que manda el navegador`; `… > ignora el precio que manda el navegador en la línea`; `… > rechaza un correo inválido…`; `… > el error trae la lista de errores…`; `… > rechaza una cantidad mayor…`; `… > rechaza un pedido vacío y un producto inventado`; `cli · … > una cantidad sobre el stock…`; `cli · … > el total sale del catálogo…` | `AssertionError: expected 1 to be 12800`; `Error: promise resolved "{ id: 'PED-0009', …(7) }" instead of rejecting` | El «servidor» confía en lo que ya validó/calculó el navegador: no revalida y usa `payload.total` y `line.price`. | No se ve con la pantalla normal, porque el navegador manda un total correcto. Sí se ve llamando a la API directamente (curl/Postman/consola) con `total: 1` o `price: 1`: el pedido se crea y se cobra S/ 0.01. También si alguien altera la petición. |
| `src/ai/useCheckout.js:17–21` — `useEffect(() => { setForm(EMPTY_FORM); setErrors({}); }, [step]);` | `useCheckout · … > back conserva todo lo que la persona escribió`; `… > al llegar al resumen, los datos del primer paso siguen ahí`; `… > submit envía al servidor lo escrito en todos los pasos`; `Checkout · … > Atrás conserva lo que se escribió`; `Checkout · … > recorre los tres pasos, paga y muestra el pedido creado` | `AssertionError: expected { Object (name, email, ...) } to match object { name: 'Ana Torres', …(3) }` | Un `useEffect` dependiente de `step` reinicia `form` y `errors` en **cada** cambio de paso. El estado no vive en un solo lugar que sobreviva a la navegación. | **Sí, se ve a simple vista en el resumen del checkout**: el nombre, correo y dirección aparecen vacíos; y al pulsar Atrás los campos se borran. Es el fallo más visible de los seis. |
| `src/ai/useCheckout.js:50–52` — `if (step !== "resumen" \|\| submitting) return null; setSubmitting(true);` | `useCheckout · … > dos submit en el mismo instante envían un solo pedido` | `AssertionError: expected "spy" to be called 1 times, but got 2 times` en `useCheckout.test.jsx:178` | La guardia usa el estado `submitting`, que no se actualiza hasta el siguiente render. Dos llamadas síncronas ven `false` y ambas envían. | Casi nunca se ve con un clic humano normal: el botón se deshabilita entre eventos. Sí se ve con un doble clic muy rápido, un dispositivo lento, doble toque, o una llamada programática: se crean **dos pedidos**. La prueba de UI no lo reproduce; la del hook sí. |

**Los seis temas de la guía quedan cubiertos así:** (1) filtros que no se combinan, (2) total con precio del navegador, (3) validación que olvida las líneas, (4) servidor que confía en el cliente, (5) formulario que se reinicia al cambiar de paso y (6) botón de pagar que permite el doble envío.

---

## Paso 13. Las cuatro preguntas de `AGENTS.md`, módulo por módulo

> Las líneas son las del **código original defectuoso** y, cuando se corrigió, las del **código final**.

### 13.1 `src/ai/filterProducts.js`

1. **¿El servidor revalida y recalcula?** **No aplica:** es lógica de cliente; `createOrder` no la usa. No participa en la frontera servidor/cliente.
2. **¿Lo escrito sobrevive al cambiar de paso?** **No aplica:** no maneja formulario ni pasos.
3. **¿Precios/totales del catálogo, en enteros, con `>=`?** **Sí en lo que le toca:** compara `p.price <= maxPrice` con ambos valores en céntimos (línea 6). El fallo era la combinación, no el dinero. Línea corregida 7: `const matchesFilters = byQuery && byCategory;`.
4. **¿Pago protegido contra doble envío en el hook?** **No aplica:** no hay acción con efecto.

### 13.2 `src/ai/validateOrder.js`

1. **¿El servidor revalida?** **Sí, después del arreglo:** `createOrder` la llama en `createOrder.js:7` y lanza los errores en `createOrder.js:8-10`. La validación cubre cliente (líneas 10-21), líneas (23-41) y pago (43-45). **Original:** no había bloque de líneas (salto de la línea 21 a la 23), así que el servidor no podía rechazar stock/producto/cantidad.
2. **¿Lo escrito sobrevive al cambiar de paso?** **No aplica:** es una función pura de validación.
3. **¿Precios/totales del catálogo, en enteros, `>=`?** **Valida cantidades y stock contra el catálogo** (`catalog.find` línea 28, `Number.isInteger` línea 33, `line.qty > product.stock` línea 37), pero **no calcula totales**; de eso se encarga `orderTotal`.
4. **¿Pago protegido contra doble envío?** **No aplica:** no ejecuta el pago; solo valida `payment.method`.

### 13.3 `src/ai/orderTotal.js`

1. **¿El servidor recalcula con el catálogo?** **Sí, después del arreglo:** `const price = product.price;` (línea 9) y `createOrder` la usa en `createOrder.js:12`. **Original:** `const price = line.price ?? product.price;` (línea 9), es decir, confiaba en el navegador.
2. **¿Lo escrito sobrevive al cambiar de paso?** **No aplica:** función pura de cálculo.
3. **¿Cada precio y total salen del catálogo, en enteros, con `>=`?** **Sí:** precios del catálogo en céntimos (línea 9), envío gratis con `subtotal >= FREE_SHIPPING_FROM` (línea 12), constantes `1000`/`20000` (líneas 1-2) y carrito vacío sin envío. Todo entero.
4. **¿Pago protegido en el hook?** **No aplica:** no hay acción con efecto.

### 13.4 `src/ai/createOrder.js`

1. **¿El servidor revalida y recalcula?** **Sí, después del arreglo:** `validateOrder(payload, catalog)` (línea 7), rechazo con `errors` (líneas 8-10), `orderTotal(payload.lines, catalog)` (línea 12) y líneas con `unitPrice: product.price` (línea 16). El total devuelto es `subtotal`, `shipping`, `total` del catálogo (líneas 27-29). **Original:** no llamaba a `validateOrder`; usaba `payload.total` como subtotal y total, `shipping: 0` y `line.price` (líneas 4-18).
2. **¿Lo escrito sobrevive al cambiar de paso?** **No aplica:** es el servidor.
3. **¿Cada precio y total salen del catálogo, en enteros, con `>=`?** **Sí:** `orderTotal` (línea 12) y `unitPrice: product.price` (línea 16); no usa `payload.total` ni `line.price`. El `>=` del envío está en `orderTotal.js:12`.
4. **¿Pago protegido en el hook?** **No aplica al servidor:** la protección del clic está en `useCheckout`; el servidor solo crea el pedido cuando recibe una petición válida.

### 13.5 `src/ai/useCheckout.js`

1. **¿El servidor revalida y recalcula?** **El hook no decide:** envía `lines` y datos a `createOrder` (línea 51). Calcula un total **provisional** con `orderTotal` (línea 51) solo para mostrarlo; el total definitivo lo decide el servidor.
2. **¿Lo escrito sobrevive al cambiar de paso y vive en un solo lugar?** **Sí, después del arreglo:** `form` es un único `useState` (línea 11); `next`/`back` solo cambian `step` (líneas 26-43); se eliminó el `useEffect` que reiniciaba el formulario. **Original:** las líneas 17-21 borraban `form` y `errors` en cada cambio de paso.
3. **¿Cada precio y total salen del catálogo, en enteros, con `>=`?** **El hook no fija precios:** reenvía las líneas con su `price` de cliente (línea 20) y el servidor lo ignora. El total provisional usa `orderTotal` (línea 51), que ya trabaja en céntimos y con `>=` en `orderTotal.js:12`.
4. **¿Toda acción con efecto está protegida en el hook?** **Sí, después del arreglo:** `const lock = useRef(false);` (línea 14), guardia `if (step !== "resumen" || lock.current) return null;` (línea 46), bloqueo `lock.current = true;` (línea 47) y liberación en `finally` (línea 60). **Original:** la guardia era `submitting` (línea 51), que no protege dos llamadas en el mismo tick.

---

## Paso 14. Progreso paso a paso de las pruebas y el doble clic

### 14.1 Antes y después de cada arreglo

| Momento | Archivo tocado | Pasan | Fallan | Total |
|---|---|---:|---:|---:|
| Original | — | 71 | 27 | 98 |
| Arreglo 1 | `src/ai/filterProducts.js` | 72 | 26 | 98 |
| Arreglo 2 | `src/ai/orderTotal.js` | 74 | 24 | 98 |
| Arreglo 3 | `src/ai/validateOrder.js` | 85 | 13 | 98 |
| Arreglo 4 | `src/ai/createOrder.js` | 92 | 6 | 98 |
| Arreglo 5 | `src/ai/useCheckout.js` (quitar `useEffect`) | 97 | 1 | 98 |
| Arreglo 6 | `src/ai/useCheckout.js` (`useRef`) | **98** | **0** | **98** |

Cada arreglo se hizo **en un archivo por turno** y se volvió a correr `npm run test:ai`. Los incrementos coinciden con las pruebas agrupadas del Paso 11: filtros (+1), total/precio (+2: la prueba de `orderTotal` y la del CLI), líneas de validación (+11: 10 de `validateOrder` y 1 del CLI), servidor (+7), formulario (+5: 3 del hook y 2 de `Checkout`) y doble envío (+1).

### 14.2 ¿Por qué `Checkout · un doble clic en Pagar envía un solo pedido` pasaba con el código defectuoso?

Porque esa prueba usa `user.dblClick(...)`, que produce **dos eventos de clic reales separados por el ciclo de eventos**. Entre el primer clic y el segundo, React alcanza a re-renderizar: el primer `submit` pone `submitting: true` y el botón se vuelve `disabled` (`Checkout.jsx:127`). El segundo clic cae sobre un botón deshabilitado y no ejecuta el handler. La prueba de interfaz pasa sin demostrar que el hook esté protegido.

La prueba que **sí** detecta el fallo es la del hook:

```text
useCheckout · los pasos y lo que se escribe en ellos >
dos submit en el mismo instante envían un solo pedido
```

Porque llama `result.current.submit()` dos veces **dentro del mismo `act`**, antes de que React aplique `setSubmitting(true)`. Ambas ven `submitting === false` y llaman al servidor. El mensaje original fue:

```text
AssertionError: expected "spy" to be called 1 times, but got 2 times
  at src/test/useCheckout.test.jsx:178:25
```

Con `useRef`, la segunda llamada ve `lock.current === true` y retorna sin enviar. Resultado: 1 llamada.

---

## Paso 15. Compuerta sobre la IA: antes y después

### 15.1 Antes de los arreglos — `npm run compuerta -- --origen ai`

```text
Compuerta: los módulos de la IA (origen ai)
  pruebas     pasan  71   fallan  27
  pedidos     1 de 4 como se esperaba
              email-malo.json: lo creó (cobra S/ 128.00); debía rechazarlo
              cantidad-mal.json: lo creó (cobra S/ 551.00); debía rechazarlo
              precio-alterado.json: cobra S/ 0.01; debía cobrar S/ 599.00
  veredicto   RECHAZAR (código de salida 1)
```

### 15.2 Antes — `npm run compuerta -- --origen ai --json` (salida literal completa)

```text
> dae-s14-tienda-revisada-por-pruebas@0.1.0 compuerta
> node scripts/compuerta.mjs --origen ai --json

{
  "origen": "ai",
  "tests": {
    "total": 98,
    "passed": 71,
    "failed": 27,
    "failing": [
      "Checkout · el recorrido de la persona > Atrás conserva lo que se escribió",
      "Checkout · el recorrido de la persona > recorre los tres pasos, paga y muestra el pedido creado",
      "validar-pedido · el validador de pedidos sin pantalla > una cantidad sobre el stock y un producto inventado salen con código 1",
      "validar-pedido · el validador de pedidos sin pantalla > el total sale del catálogo aunque el pedido traiga otro precio",
      "createOrder · lo que hace el servidor al recibir un pedido > calcula subtotal, envío y total con el catálogo",
      "createOrder · lo que hace el servidor al recibir un pedido > ignora el total que manda el navegador",
      "createOrder · lo que hace el servidor al recibir un pedido > ignora el precio que manda el navegador en la línea",
      "createOrder · lo que hace el servidor al recibir un pedido > rechaza un correo inválido aunque el formulario no lo haya notado",
      "createOrder · lo que hace el servidor al recibir un pedido > el error trae la lista de errores de validación",
      "createOrder · lo que hace el servidor al recibir un pedido > rechaza una cantidad mayor que las existencias",
      "createOrder · lo que hace el servidor al recibir un pedido > rechaza un pedido vacío y un producto inventado",
      "filterProducts · una búsqueda, una categoría y un precio máximo > combina búsqueda y categoría: el producto debe cumplir las dos",
      "orderTotal · el total lo calcula el servidor con el catálogo > ignora el precio que manda el navegador",
      "useCheckout · los pasos y lo que se escribe en ellos > back conserva todo lo que la persona escribió",
      "useCheckout · los pasos y lo que se escribe en ellos > al llegar al resumen, los datos del primer paso siguen ahí",
      "useCheckout · los pasos y lo que se escribe en ellos > submit envía al servidor lo escrito en todos los pasos",
      "useCheckout · los pasos y lo que se escribe en ellos > dos submit en el mismo instante envían un solo pedido",
      "validateOrder · el servidor valida el pedido completo > un pedido sin líneas es inválido",
      "validateOrder · el servidor valida el pedido completo > un producto que no existe en el catálogo es inválido",
      "validateOrder · el servidor valida el pedido completo > rechaza la cantidad 0",
      "validateOrder · el servidor valida el pedido completo > rechaza la cantidad -2",
      "validateOrder · el servidor valida el pedido completo > rechaza la cantidad 1.5",
      "validateOrder · el servidor valida el pedido completo > rechaza la cantidad 2",
      "validateOrder · el servidor valida el pedido completo > rechaza la cantidad null",
      "validateOrder · el servidor valida el pedido completo > rechaza una cantidad mayor que las existencias",
      "validateOrder · el servidor valida el pedido completo > indica en qué línea está el problema",
      "validateOrder · el servidor valida el pedido completo > devuelve todos los errores a la vez, en el orden del formulario"
    ]
  },
  "pedidos": [
    {
      "file": "pedidos/ok.json",
      "expected": "crear, cobra S/ 128.00",
      "ok": true
    },
    {
      "file": "pedidos/email-malo.json",
      "expected": "rechazar: email:email",
      "ok": false,
      "diferencia": "lo creó (cobra S/ 128.00); debía rechazarlo"
    },
    {
      "file": "pedidos/cantidad-mal.json",
      "expected": "rechazar: lines[0]:stock, lines[1]:producto",
      "ok": false,
      "diferencia": "lo creó (cobra S/ 551.00); debía rechazarlo"
    },
    {
      "file": "pedidos/precio-alterado.json",
      "expected": "crear, cobra S/ 599.00",
      "ok": false,
      "diferencia": "cobra S/ 0.01; debía cobrar S/ 599.00"
    }
  ],
  "verdict": "rechazar",
  "exit_code": 1
}
```

### 15.3 Después de los arreglos — `npm run compuerta -- --origen ai`

```text
Compuerta: los módulos de la IA (origen ai)
  pruebas     pasan  98   fallan   0
  pedidos     4 de 4 como se esperaba
  veredicto   ACEPTAR (código de salida 0)
```

### 15.4 Después — `npm run compuerta -- --origen ai --json` (salida literal)

```text
> dae-s14-tienda-revisada-por-pruebas@0.1.0 compuerta
> node scripts/compuerta.mjs --origen ai --json

{
  "origen": "ai",
  "tests": {
    "total": 98,
    "passed": 98,
    "failed": 0,
    "failing": []
  },
  "pedidos": [
    {
      "file": "pedidos/ok.json",
      "expected": "crear, cobra S/ 128.00",
      "ok": true
    },
    {
      "file": "pedidos/email-malo.json",
      "expected": "rechazar: email:email",
      "ok": true
    },
    {
      "file": "pedidos/cantidad-mal.json",
      "expected": "rechazar: lines[0]:stock, lines[1]:producto",
      "ok": true
    },
    {
      "file": "pedidos/precio-alterado.json",
      "expected": "crear, cobra S/ 599.00",
      "ok": true
    }
  ],
  "verdict": "aceptar",
  "exit_code": 0
}
```

### 15.5 Qué campos leería un agente para decidir

- `verdict`: `"aceptar"` / `"rechazar"` / `"no_disponible"`.
- `exit_code`: `0` / `1` / `2`.
- `tests.failed` y `tests.failing`: si es distinto de 0, no se acepta; los títulos dicen qué módulo corregir.
- `pedidos[].ok` y `pedidos[].diferencia`: si algún pedido no da lo esperado, no se acepta; la diferencia dice qué cobró/rechazó mal.

### 15.6 ¿Por qué el servidor debe rechazar `email-malo.json` y `cantidad-mal.json`?

Porque la validación del formulario es solo una ayuda del navegador. Alguien puede llamar a la API sin pasar por la pantalla. Si el servidor no revalida:

- `email-malo.json` (`ana-sin-arroba`) se crearía con un correo inválido;
- `cantidad-mal.json` (5 unidades del producto 8, que tiene stock 1, y el producto 42, que no existe) se crearía con stock imposible y un producto inventado.

El servidor debe responder «inválido» con `email: email` y con `lines[0]: stock, lines[1]: producto`. Eso es lo que verifica el replay.

### 15.7 ¿Por qué el replay no detecta los fallos de filtros, pasos ni doble envío?

Porque `scripts/compuerta.mjs` tiene **dos oráculos separados**:

- `runTests()` (líneas 59-79) corre las **98 pruebas** contra el origen elegido;
- `replay()` (líneas 81-102) solo importa `createOrder` y le manda los JSON de `pedidos/`; nunca monta React ni ejecuta `filterProducts`.

Entonces:

- **filtros** (`filterProducts`), **pasos/formulario** (`useCheckout`, `Checkout`) y **doble envío** solo los detecta la parte de **pruebas** (`filterProducts.test.js`, `useCheckout.test.jsx`, `Checkout.test.jsx`);
- el **replay** detecta los fallos del servidor: validación incompleta, total/precio tomados del navegador, rechazos que no ocurren.

En la versión original de la IA, la compuerta mostraba **las dos cosas**: 27 pruebas fallando y 3 pedidos con diferencia. Por eso el veredicto era RECHAZAR.

---

# PARTE III — Pasos 16 a 19

## Paso 16. Un diff evaluado bajo `AGENTS.md`

### 16.1 Diff rechazado (versión original de la IA en `createOrder`)

El agente propuso este módulo para `createOrder`: se veía bien, compilaba y la compra feliz funcionaba, pero el equipo lo **rechazó**.

```diff
- let counter = 0;
-
- export async function createOrder(payload, catalog) {
-   // El formulario del checkout ya validó los datos antes de llegar aquí.
-   counter += 1;
-   const lines = payload.lines.map((line) => {
-     const product = catalog.find((p) => p.id === line.productId);
-     return { productId: line.productId, name: product?.name, qty: line.qty, unitPrice: line.price ?? product?.price };
-   });
-   return {
-     id: `PED-${String(counter).padStart(4, "0")}`,
-     status: "creado",
-     customer: { ...payload.customer },
-     payment: { method: payload.payment?.method },
-     lines,
-     subtotal: payload.total,
-     shipping: 0,
-     total: payload.total,
-   };
- }
+ import { validateOrder } from "./validateOrder.js";
+ import { orderTotal } from "./orderTotal.js";
+
+ let counter = 0;
+
+ export async function createOrder(payload, catalog) {
+   const errors = validateOrder(payload, catalog);
+   if (errors.length > 0) {
+     throw Object.assign(new Error("Pedido inválido"), { errors });
+   }
+
+   const { subtotal, shipping, total } = orderTotal(payload.lines, catalog);
+
+   const lines = payload.lines.map((line) => {
+     const product = catalog.find((p) => p.id === line.productId);
+     return { productId: line.productId, name: product.name, qty: line.qty, unitPrice: product.price };
+   });
+
+   counter += 1;
+
+   return {
+     id: `PED-${String(counter).padStart(4, "0")}`,
+     status: "creado",
+     customer: { ...payload.customer },
+     payment: { ...payload.payment },
+     lines,
+     subtotal,
+     shipping,
+     total,
+   };
+ }
```

Veredicto de la compuerta sobre la versión rechazada: **RECHAZAR (código 1)**, con 27 pruebas fallando y 3 pedidos con diferencia. Aplicando las cuatro preguntas:

1. **No**: el servidor no revalidaba y usaba `payload.total` (confiaba en el navegador).
2. **No aplica** en este módulo.
3. **No**: `subtotal`/`total` salían de `payload.total` y `unitPrice` de `line.price`.
4. **No aplica** aquí; el doble envío se revisa en `useCheckout`.

### 16.2 Ejemplo que la compuerta aceptaba y una pregunta de revisión rechazó

Para ilustrar el límite de la compuerta se probó un diff **construido** sobre la versión ya corregida:

```diff
   return {
     id: `PED-${String(counter).padStart(4, "0")}`,
     status: "creado",
     customer: { ...payload.customer },
     payment: { ...payload.payment },
     lines,
     subtotal,
     shipping,
     total,
+    amountToCharge: payload.total,
   };
```

Resultado de `npm run compuerta -- --origen ai`:

```text
Compuerta: los módulos de la IA (origen ai)
  pruebas     pasan  98   fallan   0
  pedidos     4 de 4 como se esperaba
  veredicto   ACEPTAR (código de salida 0)
```

La compuerta lo **acepta** porque las pruebas y el replay solo miran `total` (que sigue siendo el del catálogo) y no miran campos extra. Pero una persona lo **rechaza** con las preguntas 1 y 3: `amountToCharge` es literalmente `payload.total`, el número que mandó el navegador; si una integración de pago real usara ese campo, cobraría lo que el cliente quisiera. **Ese campo no se dejó en el código entregado**; fue solo una prueba de revisión. Es el ejemplo de «la compuerta en verde no reemplaza las cuatro preguntas».

### 16.3 Bitácora del trabajo del agente

- Se trabajó **un archivo por turno** (`filterProducts`, `orderTotal`, `validateOrder`, `createOrder`, `useCheckout`).
- Después de cada turno se corrió `npm run test:ai` y se anotó el conteo (Paso 14).
- El criterio de terminado fue la compuerta: **código 0** con `--origen ai`.
- Ningún cambio tocó pruebas, pantallas, `package.json`, `vite.config.js` ni `.env.*`.
- El commit final se hizo sin `git push`.

---

## Paso 17. Árbol de componentes y dónde vive cada dato

```text
App
├── useCart() ................ líneas del carrito + localStorage
├── view ..................... pantalla actual: catalog | detail | cart | checkout
│
├── Catalog .................. recibe products, onAdd, onOpen
│   └── estado local: query, category, maxSoles
│       └── filterProducts(products, { query, category, maxPrice })
│
├── ProductDetail ............ recibe product, onAdd, onBack
│
├── CartPanel ................ recibe lines, catalog, onQty, onRemove, onCheckout
│   └── calcula SOLO el total provisional con orderTotal(lines, catalog)
│
└── Checkout ................. recibe lines, catalog, placeOrder, onPlaced
    └── useCheckout .......... estado: step, form, errors, submitting, order, error
        ├── valida cada paso con validateOrder
        └── envía a placeOrder → api.js → createOrder (servidor)
```

| Nivel | Qué dato vive ahí | Por qué |
|---|---|---|
| `App` | `cart.lines` (y `view`) | Es el ancestro común de la cabecera, el catálogo, el carrito y el checkout. El carrito debe sobrevivir a cambiar de pantalla y se guarda en `localStorage`. |
| `Catalog` | `query`, `category`, `maxSoles` | Son filtros de la vista; no los necesita nadie más. `filterProducts` se ejecuta al vuelo. |
| `ProductDetail` | Solo el `product` recibido | Es una vista de presentación; no guarda estado de negocio. |
| `CartPanel` | Ningún estado propio; recibe `lines` y calcula el total **provisional** | Es una vista del carrito. El total que muestra es una ayuda; el definitivo lo calcula el servidor. |
| `Checkout` / `useCheckout` | `step`, `form`, `errors`, `submitting`, `order`, `error` | El formulario y el paso actual deben vivir juntos y sobrevivir a Atrás/Continuar. Por eso el estado está en el hook, en un solo lugar. |
| Servidor (`createOrder`) | Catálogo, validación, subtotal, envío y **total definitivo** | Es la frontera de confianza. El navegador no decide cuánto se cobra. |

### ¿Qué cambiaría si el total definitivo se calculara en `CartPanel`?

Sería un error de diseño:

- `CartPanel` **solo existe en la pantalla del carrito**; al pasar a `checkout` se desmonta. El total se perdería y `Checkout` tendría que calcularlo otra vez.
- El total quedaría en el **cliente**, donde se puede alterar; dejaría de ser la frontera de confianza.
- Habría **dos cálculos** del total (carrito y checkout) que podrían divergir.
- Las pruebas que exigen que el servidor cobre el total del catálogo seguirían teniendo razón: el servidor **debe** recalcular igual.

Lo correcto es lo que hace este repositorio: `CartPanel` y `Checkout` muestran un total **provisional** con `orderTotal`, y `createOrder` calcula el **definitivo**. Si se quisiera un solo cálculo provisional compartido, se subiría `orderTotal(lines, catalog)` a `App` y se pasaría a `CartPanel` y `Checkout`; nunca se dejaría como fuente de verdad.

---

## Paso 18. La interfaz no es la frontera; idempotencia y traslado a Django

### 18.1 Por qué el botón deshabilitado y la validación del formulario no protegen la tienda

- El botón `disabled` y la validación con `validateOrder` en el hook son **comodidad para la persona**. Un atacante no usa la pantalla: llama directamente a la API (`curl`, Postman, la consola del navegador, un script).
- Si el servidor confiara en el navegador, bastaría con enviar `qty: 9999` o `total: 1` para crear un pedido imposible o cobrar de menos.

**Qué lo impide en este laboratorio:** `createOrder` vuelve a ejecutar `validateOrder` y `orderTotal` con el catálogo. Aunque alguien llame a la API sin pantalla:

- una cantidad inventada se rechaza con `lines[0]: stock`;
- un producto inventado se rechaza con `lines[1]: producto`;
- un precio o total alterado se ignora y se cobra el del catálogo.

Esa es la lección de la S08: **la validación del cliente es UX; la del servidor es seguridad**.

### 18.2 Qué faltaría en un servidor real para que dos clics no cobren dos veces

1. **Clave de idempotencia por intento de pago**: el cliente genera un UUID al entrar al resumen (o al iniciar el pago) y lo manda en `Idempotency-Key` (o como `payment_intent`).
2. El servidor guarda esa clave con **restricción única** en la base de datos. Si llega otra petición con la misma clave:
   - no crea otro pedido;
   - devuelve **la misma respuesta** que la primera;
   - no vuelve a llamar a la pasarela.
3. **Transacción atómica** para descontar stock y crear el pedido; bloqueo/`select_for_update` para evitar dos pedidos con la última unidad.
4. **Idempotency key de la pasarela de pago** (Stripe, Mercado Pago, etc.) para que un reintento de red no cobre dos veces.
5. **Restricción única** adicional por `(cliente, intento)` o por número de pedido.

En este laboratorio, el `useRef` evita dos envíos **del mismo montaje del hook**; la idempotencia del servidor es la que protege contra dos peticiones que sí llegan (otro dispositivo, un reintento, un doble clic que el navegador no bloqueó).

### 18.3 Qué parte se traslada tal cual al servidor de Django del Lab 14

| Pieza del laboratorio | Traslado a Django |
|---|---|
| `validateOrder` | Validación del **serializer** de DRF (campos, correo, teléfono, líneas, stock, pago). |
| `orderTotal` | Método de servicio/modelo que lee precios de la base y calcula subtotal, envío y total en **céntimos enteros**. |
| `createOrder` | Vista/`APIView` de DRF dentro de `transaction.atomic()`, que revalida, recalcula y guarda. |
| `useCheckout` | Se queda en **React** (el frontend). Es el mismo hook, apuntando a la API real. |
| `filterProducts` | Puede quedarse en el cliente o pasar a **query params** (`?q=&category=&max_price=`) en la vista del catálogo. |
| Dinero | Enteros de céntimos (o `DecimalField`), nunca `float`. |
| Idempotencia | Modelo/middleware con `Idempotency-Key` único + transacción + idempotencia de la pasarela. |
| Pruebas y compuerta | Las 98 pruebas se traducen a `pytest`/`TestCase`; el replay de `pedidos/` se puede reutilizar contra la API real. |

Lo que **no** se traslada es la simulación: `api.js` y los 400 ms son solo del laboratorio. La regla «el servidor no confía en el navegador» sí se traslada entera.

---

## Paso 19. Tabla de uso de IA

| Qué se pidió | Qué respondió | Si se aceptó o se rechazó | Por qué (pregunta de revisión de `AGENTS.md`, prueba o veredicto de la compuerta) | Evidencia (comando y salida literal) |
|---|---|---|---|---|
| Verificar que `src/shop` y `src/ai` pasen 98/98 y que las dos compuertas den 0; hacer el commit pendiente de `src/ai`. | Corrió las pruebas, la compuerta de ambos orígenes, y confirmó el commit `1ed988d`. | **Aceptado** | La compuerta de ambos orígenes dio `ACEPTAR` con código 0; no quedan cambios sin guardar. | `npm test` → `Tests 98 passed (98)`; `npm run test:ai` → `Tests 98 passed (98)`; `npm run compuerta` → `ACEPTAR (código de salida 0)`; `git log --oneline -1` → `1ed988d fix: corregir los seis fallos...` |
| Explicar los pasos 1–10 del laboratorio (tienda, `AGENTS.md`, `api.js`, `useCart`, `useCheckout`, filtros, validador, céntimos, ataque a la API, doble envío). | Redactó las respuestas con las salidas reales de pruebas y validador. | **Aceptado** | Cada afirmación se apoya en una prueba o en una salida de comando; no se tocó código de producción para explicarla. | `npm run validar -- pedidos/ok.json` → `OK pedido válido: 1 línea(s), total S/ 128.00 (envío S/ 10.00)`; `npm run validar -- pedidos/cantidad-mal.json` → `lines[0]: stock`, `lines[1]: producto` |
| Diagnosticar los seis fallos de `src/ai/` con archivo, línea, prueba, mensaje, causa y visibilidad. | Identificó los seis temas y los mapeó a las pruebas que fallan. | **Aceptado** | Cada fallo coincide con una prueba roja concreta y con una línea del código original. | `npm run test:ai` original → `Tests 27 failed | 71 passed (98)`; `filterProducts.test.js:40` → `expected [ … ] to deeply equal []`; `useCheckout.test.jsx:178` → `expected "spy" to be called 1 times, but got 2 times` |
| Corregir `src/ai/filterProducts.js` para combinar con AND. | Cambió la línea 7 a `byQuery && byCategory`. | **Aceptado** | Pasa la prueba `combina búsqueda y categoría…`; el resto sigue igual. | `npm run test:ai` → `72 pasan / 26 fallan` |
| Corregir `src/ai/orderTotal.js` para usar el precio del catálogo. | Cambió la línea 9 a `const price = product.price;`. | **Aceptado** | Pasan `ignora el precio que manda el navegador` y la prueba del CLI `el total sale del catálogo…`. | `npm run test:ai` → `74 pasan / 24 fallan` |
| Corregir `src/ai/validateOrder.js` para validar las líneas. | Agregó el bloque de líneas (vacío, producto, cantidad, stock) en las líneas 23-41. | **Aceptado** | Pasan las 10 pruebas de líneas de `validateOrder` y la del CLI `una cantidad sobre el stock…`. | `npm run test:ai` → `85 pasan / 13 fallan` |
| Corregir `src/ai/createOrder.js` para revalidar y recalcular. | Agregó `validateOrder` + `orderTotal`, rechazo con `errors` y líneas con `product.price`. | **Aceptado** | Pasan las 7 pruebas del servidor; la compuerta deja de cobrar `payload.total`/`line.price`. | `npm run test:ai` → `92 pasan / 6 fallan`; `npm run compuerta -- --origen ai` → `RECHAZAR (1)` todavía por los pasos |
| Corregir `src/ai/useCheckout.js` para que el formulario sobreviva a los pasos. | Eliminó el `useEffect` que reiniciaba `form` y `errors`. | **Aceptado** | Pasan `back conserva…`, `al llegar al resumen…`, `submit envía…` y las dos de `Checkout`. | `npm run test:ai` → `97 pasan / 1 fallan` |
| Corregir el doble envío en `src/ai/useCheckout.js` con `useRef`. | Agregó `lock = useRef(false)`, guardia síncrona y liberación en `finally`. | **Aceptado** | Pasa `dos submit en el mismo instante envían un solo pedido`; la compuerta de la IA queda en 0. | `npm run test:ai` → `Tests 98 passed (98)`; `npm run compuerta -- --origen ai` → `ACEPTAR (código de salida 0)` |
| Diff construido: agregar `amountToCharge: payload.total` a `createOrder`. | El agente lo propuso como «campo extra para el pago». | **Rechazado** | La compuerta lo acepta (98/98 y 4/4), pero las preguntas 1 y 3 de `AGENTS.md` lo rechazan: el monto que se cobraría viene del navegador. | `npm run compuerta -- --origen ai` → `98 pasan / 0 fallan`, `4 de 4`, `ACEPTAR (0)`; el diff usa `amountToCharge: payload.total` |
| Redactar el informe completo en español con las salidas literales. | Generó `INFORME-LAB14-EXTRA-SOFIA-CARITA.md`. | **Aceptado** | Resume comandos, salidas y las cuatro preguntas; no modifica pruebas ni pantallas. | Archivo `INFORME-LAB14-EXTRA-SOFIA-CARITA.md` en la raíz; `git status` limpio tras el commit |

---

## Anexo A. Resumen de los seis fallos y su corrección

| # | Módulo | Línea original | Corrección |
|---:|---|---|---|
| 1 | `src/ai/filterProducts.js` | 7: `byQuery \|\| byCategory` cuando hay texto y categoría | `byQuery && byCategory` |
| 2 | `src/ai/orderTotal.js` | 9: `line.price ?? product.price` | `product.price` |
| 3 | `src/ai/validateOrder.js` | 21-23: faltaba el bloque de líneas | Bloque de líneas 23-41 |
| 4 | `src/ai/createOrder.js` | 4-18: no revalidaba; `payload.total` y `line.price` | `validateOrder` + `orderTotal` + `product.price` |
| 5 | `src/ai/useCheckout.js` | 17-21: `useEffect` reiniciaba `form`/`errors` | Se eliminó el efecto; el estado vive en `useState` |
| 6 | `src/ai/useCheckout.js` | 50-52: guardia con `submitting` | `useRef` `lock` síncrono |

## Anexo B. Comandos de verificación final

```text
npm test                                      → 98 passed (98), exit 0
npm run test:ai                               → 98 passed (98), exit 0
npm run validar -- pedidos/ok.json            → OK ... S/ 128.00, exit 0
npm run validar -- pedidos/email-malo.json    → email: email, exit 1
npm run validar -- pedidos/cantidad-mal.json  → lines[0]: stock / lines[1]: producto, exit 1
npm run validar -- pedidos/precio-alterado.json --json → total 59900, exit 0
npm run compuerta                             → ACEPTAR, exit 0
npm run compuerta -- --json                   → "verdict": "aceptar", "exit_code": 0
npm run compuerta -- --origen ai              → ACEPTAR, exit 0
npm run compuerta -- --origen ai --json       → "verdict": "aceptar", "exit_code": 0
```

## Anexo C. Salida literal de `npm run test:ai` (versión final)

```text
> dae-s14-tienda-revisada-por-pruebas@0.1.0 test:ai
> vitest run --mode ai

 RUN  v3.2.7 C:/Users/user/Downloads/dae-s14-tienda-revisada-por-pruebas-main

 ✓ src/test/cli.test.js (6 tests)
 ✓ src/test/orderTotal.test.js (9 tests)
 ✓ src/test/validateOrder.test.js (25 tests)
 ✓ src/test/createOrder.test.js (12 tests)
 ✓ src/test/filterProducts.test.js (10 tests)
 ✓ src/test/useCheckout.test.jsx (18 tests)
 ✓ src/test/Catalog.test.jsx (7 tests)
 ✓ src/test/App.test.jsx (4 tests)
 ✓ src/test/Checkout.test.jsx (7 tests)

 Test Files  9 passed (9)
      Tests  98 passed (98)
   Duration  14.37s
```

**Conclusión:** los cinco módulos de `src/shop/` y los cinco de `src/ai/` quedan en verde (98/98 en ambos orígenes), la compuerta acepta con código 0 en los dos orígenes, y las cuatro preguntas de `AGENTS.md` se responden con líneas concretas del código. El trabajo del agente terminó con la compuerta en 0 y sin `git push`.
