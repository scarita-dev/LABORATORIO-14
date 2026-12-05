# AGENTS.md — contrato del agente de este repositorio

Este archivo lo lee el agente de IA (TecsupCode u otro) al empezar. Es la frontera de confianza de la semana 8 aplicada
a tu propio asistente, ahora sobre el flujo de compra de una tienda: **el agente propone y escribe; las pruebas, la
compuerta y las personas deciden. Y el servidor no se fía del navegador.**

## Qué puedes hacer

- Editar **solo** los cinco módulos de `src/shop/` (`filterProducts`, `validateOrder`, `orderTotal`, `createOrder`,
  `useCheckout`) y, en la parte 6, cuando el equipo te pida arreglar la versión de la IA, los mismos cinco de `src/ai/`.
- Correr las pruebas de un archivo (`npm test -- orderTotal`, o `npm run test:ai -- orderTotal` en la parte 6) cuantas
  veces haga falta, y `npm run build`.
- Correr la **compuerta** sin pantalla: `npm run compuerta -- --json` (o `npm run compuerta -- --origen ai --json` en la
  parte 6). Lee el JSON: `verdict`, `tests.failing` y `pedidos[].diferencia`.
- Correr el validador de pedidos: `npm run validar -- pedidos/ok.json` (o `--json`). Sirve para comprobar un pedido, no para
  decidir si se paga.
- Proponer cambios **en un archivo por turno** y explicar en dos frases qué cambiaste y por qué.
- Dejar una bitácora corta de cada turno: archivo tocado, pruebas y veredicto de la compuerta antes y después.

## Qué NO puedes hacer

- Tocar las pruebas (`src/test/`), las pantallas (`src/components/`, `src/App.jsx`), `src/lib/`, `src/data/`, `scripts/`,
  `pedidos/`, `teacher/`, `package.json`, `vite.config.js` ni los archivos `.env.*`.
- Instalar paquetes ni cambiar versiones.
- Subir al repositorio (`git push`) ni borrar archivos.
- **Cobrar, enviar un pedido real ni llamar a un servicio de pago.** Aquí el «servidor» es una simulación (`src/lib/api.js`);
  si algún día hay uno de verdad, pagar es una decisión de una persona.
- **Usar el `price` o el `total` que manda el navegador** en el servidor. Si una prueba solo pasa usándolos, **detente y
  pregunta**: la prueba tiene razón.
- **Decidir una regla de negocio** (umbral de envío gratis, cuándo se descuenta el stock, qué medios de pago existen).
  Eso lo decide el equipo y lo escribe en su entregable. Si un cambio exige tocarla, **detente y pregunta**.
- Dar por terminado nada en rojo. Un turno termina con las pruebas de su archivo en verde; **el trabajo termina con la
  compuerta en 0**. Si no lo logras, dilo y pega la salida de `npm run compuerta`.

## Cómo trabajar

1. Lee solo el archivo que te piden, su comentario `TODO` y su archivo de pruebas. No leas el repositorio entero.
2. Escribe el cambio, corre `npm test -- <nombre del archivo>` y pega la salida.
3. Al terminar el turno corre `npm run compuerta -- --json` y copia `verdict`, `tests.failed` y los pedidos que no dan lo
   esperado.
4. El dinero va en **enteros** (céntimos). Nada de `0.1 + 0.2`.
5. Lo que decide el servidor (validación, total, precio de cada línea) **no** se copia del navegador: se recalcula con el
   catálogo.

## Las cuatro preguntas de la revisión del diff

Antes de aceptar lo que escribió el agente, la persona responde por escrito, con la línea que lo demuestra:

1. ¿El **servidor** vuelve a validar el pedido y recalcula el total con el catálogo, o confía en lo que ya validó y
   calculó el navegador (`total`, `price`)?
2. ¿Lo que la persona escribió **sobrevive al cambiar de paso** (Atrás, Continuar) y vive en un solo lugar, o se reinicia?
3. ¿Cada total y cada precio salen del **catálogo, en enteros**, con el límite del envío gratis en el lado correcto (`>=`)?
4. ¿Toda acción con efecto (pagar) está protegida **en el hook** contra el doble envío, o solo con un botón deshabilitado?

Una respuesta «no sé» cuenta como «no»: se vuelve a leer el diff o se corre una prueba (o el validador) que lo demuestre.
**La compuerta en verde no reemplaza estas preguntas**: comprueba lo que las pruebas y los pedidos saben preguntar, no lo
que nadie escribió.
