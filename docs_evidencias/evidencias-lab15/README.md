# Evidencias — Laboratorio 15

**Alumno:** Sofia Cindell Carita Quispe
**Desarrollo:** Seguridad en la tienda CineMax con JWT, permisos granulares e integridad de precios
**Proyecto base:** Laboratorio 14 (`LABORATORIO-14-feature-lab14-ecommerce`)

El informe completo, con la explicación de cada cambio, las tablas de pruebas, la auditoría
OWASP/API y el checklist de capturas, está en:

- [`INFORME-LAB15.md`](INFORME-LAB15.md) — versión Markdown del informe.

## Archivos de respaldo

| Archivo | Contenido |
| --- | --- |
| [`pruebas-backend.txt`](pruebas-backend.txt) | Salida completa de `python manage.py test -v 2` (24 pruebas, `OK`). |
| [`api-responses.json`](api-responses.json) | Respuestas reales de los 18 casos HTTP del script de seguridad. Tokens y contraseñas enmascarados. |
| [`probar_seguridad_api.py`](probar_seguridad_api.py) | Script reproducible que levanta Django, crea usuarios/productos de prueba y ejecuta los casos obligatorios. |

## Cómo volver a generar la evidencia

```powershell
# Desde la raíz del repositorio
python docs_evidencias/evidencias-lab15/probar_seguridad_api.py
```

El script escribe `api-responses.json` en esta misma carpeta. Para ejecutar las pruebas del
backend:

```powershell
cd Lab08_DRF-main
python manage.py test -v 2
```

## Casos HTTP obligatorios

| Caso | Resultado |
| --- | --- |
| Obtención de token de cliente y staff | 200 con `access`, `refresh` y `user` |
| Listado de pedidos sin token | 401 |
| Listado de pedidos con token | 200, solo pedidos propios |
| Crear producto con cliente normal | 403 |
| Crear producto con staff | 201 |
| Pedido con `total` manipulado | 201 y total real recalculado por el servidor |
| Lectura de pedido de otro usuario | 404 |
| Refresco de token | 200 con nuevo `access` |
| Logout y uso del refresh revocado | 204 y luego 401 |

Resumen guardado: **18 casos, 18 correctos**.

## Capturas pendientes

La sección 9 de [`INFORME-LAB15.md`](INFORME-LAB15.md#9-checklist-exacto-de-capturas-de-pantalla)
incluye la tabla exacta de 37 archivos `.png` que deben adjuntarse en esta carpeta, desde
`01-estructura-lab15.png` hasta `37-git-branch-status.png`, con la indicación de qué debe verse
en cada una.

## Cuentas creadas por el script

| Usuario | Contraseña | Rol |
| --- | --- | --- |
| `lab15_customer` | `Lab15Demo!2026` | Cliente normal |
| `lab15_second_customer` | `Lab15Demo!2026` | Segundo cliente para la prueba IDOR |
| `lab15_staff` | `Lab15Demo!2026` | Personal (`is_staff=True`) |
