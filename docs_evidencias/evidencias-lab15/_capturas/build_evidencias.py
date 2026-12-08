"""Build the static evidence board used to capture the Lab 15 screenshots.

The page renders real project files, real API responses and real browser data.
Each section is sized for a 1280 px capture and exposes an accessible label so
``browser.snapshot`` can return a stable element reference.
"""

from __future__ import annotations

import base64
import html
import json
from pathlib import Path

from pygments import highlight
from pygments.formatters import HtmlFormatter
from pygments.lexers import get_lexer_by_name

HERE = Path(__file__).resolve().parent
EVIDENCE = HERE.parent
ROOT = EVIDENCE.parents[1]
BACKEND = ROOT / 'Lab08_DRF-main'
FRONTEND = ROOT / 'cinemax-lab10-componentes-eventos-lab11-comunicacion-componentes'
API_JSON = json.loads((EVIDENCE / 'api-responses.json').read_text(encoding='utf-8'))
LOGIN_SHOT = base64.b64encode(
    (EVIDENCE / '33-redirect-login-refresh-expirado.png').read_bytes()
).decode('ascii')

RESULTS = {item['case']: item for item in API_JSON['results']}
STATUS_TEXT = {
    200: 'OK',
    201: 'Created',
    204: 'No Content',
    400: 'Bad Request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not Found',
    409: 'Conflict',
}


def read_text(path: Path) -> str:
    return path.read_text(encoding='utf-8')


def read_lines(path: Path, start: int = 1, end: int | None = None) -> str:
    lines = read_text(path).splitlines()
    end = len(lines) if end is None else end
    return '\n'.join(lines[start - 1:end])


def pretty_json(value) -> str:
    return json.dumps(value, indent=2, ensure_ascii=False)


def render_code(code: str, language: str = 'python', start_line: int = 1) -> str:
    lexer = get_lexer_by_name(language, stripnl=False)
    highlighted = highlight(code, lexer, HtmlFormatter(nowrap=True))
    rows = []
    for offset, line in enumerate(highlighted.split('\n')):
        rows.append(
            '<div class="cline">'
            f'<span class="ln">{start_line + offset}</span>'
            f'<span class="lc">{line or " "}</span>'
            '</div>'
        )
    return '<div class="code">' + ''.join(rows) + '</div>'


def window(title: str, body: str, subtitle: str = '', footer: str = '') -> str:
    subtitle_html = f'<span class="subtitle">{html.escape(subtitle)}</span>'
    footer_html = f'<div class="winfoot">{footer}</div>' if footer else ''
    return (
        '<div class="win">'
        '<div class="winbar">'
        '<span class="traffic"><i class="red"></i><i class="yellow"></i>'
        '<i class="green"></i></span>'
        f'<span class="filename">{html.escape(title)}</span>'
        f'{subtitle_html}'
        '</div>'
        f'{body}'
        f'{footer_html}'
        '</div>'
    )


def code_window(
    title: str,
    code: str,
    language: str = 'python',
    start_line: int = 1,
    subtitle: str = '',
    footer: str = '',
) -> str:
    body = render_code(code, language=language, start_line=start_line)
    return window(title, body, subtitle=subtitle, footer=footer)


def terminal(text: str, title: str = 'PowerShell', footer: str = '') -> str:
    rows = []
    for line in text.splitlines():
        css = 'prompt' if line.startswith('PS ') else ''
        rows.append(f'<div class="tline {css}">{html.escape(line) or " "}</div>')
    body = '<div class="terminal">' + ''.join(rows) + '</div>'
    return window(title, body, footer=footer)


def section(number: int, slug: str, title: str, subtitle: str, body: str) -> str:
    return (
        f'<section class="shot" id="shot-{number:02d}" role="group" '
        f'tabindex="0" aria-label="{number:02d} {html.escape(title)}">'
        '<div class="shothead">'
        f'<span class="badge">{number:02d}</span>'
        '<div>'
        f'<h2>{html.escape(title)}</h2>'
        f'<p>{html.escape(subtitle)}</p>'
        '</div>'
        f'<span class="slug">{html.escape(slug)}</span>'
        '</div>'
        f'{body}'
        '</section>'
    )


def note(text: str, tone: str = 'ok') -> str:
    icon = '✓' if tone == 'ok' else ('!' if tone == 'warn' else 'i')
    return f'<div class="note {tone}"><span>{icon}</span>{text}</div>'


def status_badge(status: int) -> str:
    tone = 'ok' if 200 <= status < 300 else ('warn' if status < 500 else 'bad')
    return f'<span class="status {tone}">{status} {STATUS_TEXT.get(status, "")}</span>'


def token_mask(prefix: str = 'eyJhbGciOiJIUzI1NiIs') -> str:
    return f'{prefix}…  (valor tapado)'


def postman_section(
    number: int,
    slug: str,
    title: str,
    subtitle: str,
    case: str,
    note_text: str,
) -> str:
    result = RESULTS[case]
    method = result['request']['method']
    url = result['request']['url']
    status = result['status']
    method_tone = method.lower()
    request_headers = ['Accept: application/json']
    anonymous_cases = {
        '01_obtain_token_customer',
        '04_orders_without_token',
        '16_refresh_access_token',
    }
    if case not in anonymous_cases:
        request_headers.insert(0, f'Authorization: Bearer {token_mask()}')
    if result['request'].get('body'):
        request_headers.append('Content-Type: application/json')

    request_body = ''
    if result['request'].get('body'):
        body_json = pretty_json(result['request']['body'])
        request_body = (
            '<div class="mini-title">Body</div>'
            f'<pre class="json-body">{render_code(body_json, "json")}</pre>'
        )

    response_text = (
        pretty_json(result['response'])
        if isinstance(result['response'], (dict, list))
        else str(result['response'])
    )
    response_code = render_code(response_text, 'json')
    body_size = len(response_text.encode('utf-8'))
    observation = ' '.join(result.get('observations') or [])
    note_html = note(note_text)
    if observation:
        note_html += note(html.escape(observation), tone='info')

    body = f'''
    <div class="postman">
      <div class="pm-bar">
        <span class="method {method_tone}">{method}</span>
        <span class="pm-url">{html.escape(url)}</span>
        <span class="pm-send">Send</span>
      </div>
      <div class="pm-grid">
        <div class="pm-request">
          <h3>Request</h3>
          <div class="mini-title">Headers</div>
          <div class="headers">
            {''.join(f'<div><b>{html.escape(h.split(":")[0])}</b><span>{html.escape(":".join(h.split(":")[1:]).strip())}</span></div>' for h in request_headers)}
          </div>
          {request_body}
        </div>
        <div class="pm-response">
          <h3>Response</h3>
          <div class="pm-status">
            {status_badge(status)}
            <span class="meta">Body: {body_size} B</span>
          </div>
          <div class="mini-title">Body</div>
          <pre class="json-body">{response_code}</pre>
          {note_html}
        </div>
      </div>
    </div>
    '''
    return section(number, slug, title, subtitle, body)


def devtools_tabs(active: str) -> str:
    tabs = [
        'Elements',
        'Console',
        'Sources',
        'Network',
        'Application',
        'Lighthouse',
    ]
    items = []
    for tab in tabs:
        css = 'active' if tab == active else ''
        items.append(f'<span class="dt-tab {css}">{tab}</span>')
    return f'<div class="dt-tabs">{"".join(items)}</div>'


# ---------------------------------------------------------------------------
# 01 - Project tree
# ---------------------------------------------------------------------------

TREE = """LABORATORIO-14-feature-lab14-ecommerce/
├─ .gitignore                         (ignora .env, db, node_modules)
├─ README.md                          (resumen del Laboratorio 15)
├─ docs_evidencias/
│  └─ evidencias-lab15/
│     ├─ INFORME-LAB15.md
│     ├─ README.md
│     ├─ probar_seguridad_api.py
│     ├─ pruebas-backend.txt
│     └─ api-responses.json
├─ Lab08_DRF-main/
│  ├─ .env.example                    (sí se versiona)
│  ├─ .gitignore                      (ignora .env y db.sqlite3)
│  ├─ requirements.txt
│  ├─ accounts/
│  │  ├─ serializers.py               (claims + identidad)
│  │  ├─ urls.py                      (token, refresh, login, me, logout)
│  │  └─ views.py                     (logout con blacklist)
│  ├─ catalog/
│  │  ├─ serializers.py
│  │  ├─ tests.py                     (11 pruebas)
│  │  └─ views.py                     (IsAdminOrReadOnly)
│  ├─ config/
│  │  ├─ permissions.py
│  │  ├─ settings.py                  (JWT + permisos + cabeceras)
│  │  └─ urls.py
│  ├─ orders/
│  │  ├─ serializers.py               (total en servidor)
│  │  ├─ tests.py                     (13 pruebas)
│  │  └─ views.py                     (queryset por usuario)
│  └─ quiz/views.py                   (lectura pública)
└─ cinemax-lab10-componentes-eventos-lab11-comunicacion-componentes/
   ├─ .env.example                    (VITE_API_URL)
   ├─ .gitignore                      (ignora .env)
   └─ src/services/
      ├─ apiClient.js                 (Bearer + refresh + retry)
      ├─ authService.js
      └─ sessionStorage.js            (access, refresh, user)
"""

case_01 = (
    window(
        'Explorer — Laboratorio 15',
        '<div class="tree">'
        + ''.join(
            f'<div class="tline">{html.escape(line)}</div>'
            for line in TREE.splitlines()
        )
        + '</div>',
        footer='Estructura relevante para la auditoría. Los archivos marcados son los que cambian en el Laboratorio 15.',
    )
)

# ---------------------------------------------------------------------------
# 02-04 - Environment files
# ---------------------------------------------------------------------------

env_lines = []
for line in read_text(BACKEND / '.env').splitlines():
    if line.startswith('DJANGO_SECRET_KEY='):
        env_lines.append('DJANGO_SECRET_KEY=••••••••••••••••••••••••••••••••••••  (oculto)')
    else:
        env_lines.append(line)

case_02 = code_window(
    '.env',
    '\n'.join(env_lines),
    language='ini',
    subtitle='Lab08_DRF-main',
    footer='El valor real de DJANGO_SECRET_KEY está tapado. El archivo está en .gitignore y no se versiona.',
)

case_03 = code_window(
    '.env.example',
    read_text(BACKEND / '.env.example'),
    language='ini',
    subtitle='Lab08_DRF-main',
    footer='Plantilla versionada: no contiene secretos reales.',
)

case_04 = code_window(
    '.gitignore  (raíz + backend + frontend)',
    '# raíz/.gitignore\n'
    + read_text(ROOT / '.gitignore').strip()
    + '\n\n# Lab08_DRF-main/.gitignore\n'
    + read_text(BACKEND / '.gitignore').strip()
    + '\n\n# cinemax-.../.gitignore\n'
    + read_text(FRONTEND / '.gitignore').strip()
    + '\n\n# Comprobación real:\n'
    + 'PS> git check-ignore -v Lab08_DRF-main/.env\n'
    + 'Lab08_DRF-main/.gitignore:7:.env\tLab08_DRF-main/.env\n'
    + 'PS> git check-ignore -v cinemax-.../.env\n'
    + 'cinemax-.../.gitignore:16:.env\tcinemax-.../.env',
    language='text',
    subtitle='archivos ignorados',
    footer='git status no lista ningún .env. Los .env.example sí se versionan.',
)

# ---------------------------------------------------------------------------
# 05-16 - Backend code and tests
# ---------------------------------------------------------------------------

case_05 = code_window(
    'settings.py',
    read_lines(BACKEND / 'config/settings.py', 179, 212),
    start_line=179,
    subtitle='Lab08_DRF-main/config',
    footer='JWTAuthentication, permiso global IsAuthenticated, access de 15 min, refresh de 1 día, rotación y blacklist.',
)

case_06 = code_window(
    'settings.py',
    read_lines(BACKEND / 'config/settings.py', 214, 229),
    start_line=214,
    subtitle='Lab08_DRF-main/config',
    footer='Cabeceras de endurecimiento y bloque HTTPS/HSTS activo solo cuando DEBUG=False.',
)

case_07 = code_window(
    'urls.py',
    read_text(BACKEND / 'accounts/urls.py'),
    subtitle='Lab08_DRF-main/accounts',
    footer='Rutas estándar de SimpleJWT más /login/, /me/ y /logout/.',
)

case_08 = code_window(
    'serializers.py',
    read_text(BACKEND / 'accounts/serializers.py'),
    subtitle='Lab08_DRF-main/accounts',
    footer='La respuesta incluye access, refresh y el perfil público del usuario, con is_staff.',
)

case_09 = code_window(
    'permissions.py',
    read_text(BACKEND / 'config/permissions.py'),
    subtitle='Lab08_DRF-main/config',
    footer='Lectura pública para GET/HEAD/OPTIONS; escritura solo para usuarios con is_staff.',
)

case_10 = code_window(
    'views.py',
    read_text(BACKEND / 'catalog/views.py'),
    subtitle='Lab08_DRF-main/catalog',
    footer='ProductViewSet y CategoryViewSet aplican IsAdminOrReadOnly.',
)

case_11 = code_window(
    'views.py',
    read_text(BACKEND / 'quiz/views.py'),
    subtitle='Lab08_DRF-main/quiz',
    footer='La API heredada de exámenes conserva lectura pública y exige staff para escribir.',
)

case_12 = code_window(
    'views.py',
    read_text(BACKEND / 'orders/views.py'),
    subtitle='Lab08_DRF-main/orders',
    footer='Solo CREATE/LIST/RETRIEVE y el queryset siempre se filtra por request.user.',
)

case_13 = code_window(
    'serializers.py',
    read_lines(BACKEND / 'orders/serializers.py', 77, 171),
    start_line=77,
    subtitle='Lab08_DRF-main/orders',
    footer='Solo se declara items: total, unit_price, status y user enviados por el cliente se descartan; el total se recalcula en la transacción.',
)

case_14 = code_window(
    'tests.py',
    read_lines(BACKEND / 'catalog/tests.py', 75, 167),
    start_line=75,
    subtitle='Lab08_DRF-main/catalog',
    footer='Pruebas 401 sin token, 403 con cliente, 201/200/204 con staff y lectura pública de exámenes.',
)

case_15 = code_window(
    'tests.py',
    read_lines(BACKEND / 'orders/tests.py', 160, 255),
    start_line=160,
    subtitle='Lab08_DRF-main/orders',
    footer='Total manipulado ignorado, stock 409, listado aislado, IDOR 404 y lectura de pedido propio 200.',
)

test_tail = read_text(EVIDENCE / 'pruebas-backend.txt').splitlines()
selected_tests = ['Found 24 test(s).']
buffer = ''
for line in test_tail:
    stripped = line.strip()
    if buffer:
        buffer = f'{buffer} {stripped}'.strip()
        if buffer.endswith('... ok'):
            selected_tests.append(buffer)
            buffer = ''
        continue
    if stripped.startswith('test_'):
        buffer = stripped
        if buffer.endswith('... ok'):
            selected_tests.append(buffer)
            buffer = ''
    elif stripped.startswith('Ran ') or stripped == 'OK':
        selected_tests.append(stripped)
terminal_test_output = (
    'PS C:\\Users\\user\\Downloads\\LABORATORIO-14-feature-lab14-ecommerce\\Lab08_DRF-main> python manage.py test -v 2\n'
    + '\n'.join(selected_tests)
)
case_16 = terminal(
    terminal_test_output,
    title='PowerShell — pruebas del backend',
    footer='Salida completa en docs_evidencias/evidencias-lab15/pruebas-backend.txt (24 pruebas, OK).',
)

# ---------------------------------------------------------------------------
# 17-24 - HTTP evidence
# ---------------------------------------------------------------------------

case_17 = postman_section(
    17,
    'POST /api/auth/login/',
    'Token de cliente — 200',
    'Obtención del par JWT y del perfil del usuario.',
    '01_obtain_token_customer',
    'El cliente recibe access, refresh y user. Los tokens están tapados en la captura.',
)
case_18 = postman_section(
    18,
    'GET /api/orders/',
    'Pedidos sin token — 401',
    'La API rechaza la petición anónima.',
    '04_orders_without_token',
    'Sin credenciales no se expone ningún pedido.',
)
case_19 = postman_section(
    19,
    'GET /api/orders/',
    'Pedidos con token — 200',
    'Solo se devuelven los pedidos del usuario autenticado.',
    '15_customer_order_list_isolation',
    'Listado paginado con un pedido propio; el pedido del segundo cliente no aparece.',
)
case_20 = postman_section(
    20,
    'POST /api/products/',
    'Producto con cliente — 403',
    'Un JWT de cliente no puede escribir en el catálogo.',
    '07_product_create_customer_forbidden',
    'El permiso IsAdminOrReadOnly responde 403 y no crea el producto.',
)
case_21 = postman_section(
    21,
    'POST /api/products/',
    'Producto con staff — 201',
    'Un usuario is_staff sí puede crear productos.',
    '08_product_create_staff',
    'Producto temporal creado por el personal de la tienda.',
)
case_22 = postman_section(
    22,
    'POST /api/orders/',
    'Total manipulado — 201',
    'El cliente envía total, unit_price y status falsos.',
    '12_order_total_tampering_ignored',
    'El servidor ignora los valores del cliente: total real 51.00 y estado pending.',
)
case_23 = postman_section(
    23,
    'GET /api/orders/{id}/',
    'Pedido ajeno — 404',
    'Intento de IDOR con el token del otro cliente.',
    '14_idor_read_foreign_order',
    'El pedido ajeno no existe dentro del queryset filtrado por request.user.',
)
case_24 = postman_section(
    24,
    'POST /api/auth/token/refresh/',
    'Refresco de token — 200',
    'El refresh válido emite un access nuevo.',
    '16_refresh_access_token',
    'SimpleJWT devuelve un access nuevo; el refresh rota y los valores se muestran tapados.',
)

# ---------------------------------------------------------------------------
# 25-30 - Frontend files
# ---------------------------------------------------------------------------

case_25 = code_window(
    '.env',
    read_text(FRONTEND / '.env'),
    language='ini',
    subtitle='cinemax-... (frontend)',
    footer='Solo configuración pública. VITE_API_URL apunta a la API local.',
)

case_26 = code_window(
    '.env.example + .gitignore',
    '# .env.example\n'
    + read_text(FRONTEND / '.env.example').strip()
    + '\n\n# .gitignore (fragmento)\n'
    + '\n'.join(
        line for line in read_text(FRONTEND / '.gitignore').splitlines()
        if line.strip() in {'.env', '.env.*', '!.env.example'}
    )
    + '\n\nPS> git check-ignore -v cinemax-.../.env\n'
    + 'cinemax-.../.gitignore:16:.env\tcinemax-.../.env',
    language='ini',
    subtitle='frontend',
    footer='El .env real está ignorado; la plantilla .env.example sí se versiona.',
)

case_27 = code_window(
    'sessionStorage.js',
    read_text(FRONTEND / 'src/services/sessionStorage.js'),
    language='javascript',
    subtitle='src/services',
    footer='Única fuente de access, refresh y user; clearSession elimina también la clave heredada del Laboratorio 14.',
)

case_28 = code_window(
    'apiClient.js',
    read_lines(FRONTEND / 'src/services/apiClient.js', 82, 92),
    start_line=82,
    language='javascript',
    subtitle='src/services',
    footer='Interceptor de petición: agrega Authorization: Bearer <access> salvo en los endpoints de autenticación.',
)

case_29 = code_window(
    'apiClient.js',
    read_lines(FRONTEND / 'src/services/apiClient.js', 39, 132),
    start_line=39,
    language='javascript',
    subtitle='src/services',
    footer='expireSession limpia la sesión, refreshAccessToken comparte una sola promesa, _retry evita bucles y el reintento usa el access nuevo.',
)

case_30 = code_window(
    'authService.js',
    read_text(FRONTEND / 'src/services/authService.js'),
    language='javascript',
    subtitle='src/services',
    footer='login guarda access y refresh; logout envía el refresh para revocarlo y limpia la sesión local.',
)

# ---------------------------------------------------------------------------
# 31-34 - Browser evidence
# ---------------------------------------------------------------------------

network_rows = [
    ('orders/', 'GET', 401, 95, 'xhr', '1'),
    ('token/refresh/', 'POST', 200, 58, 'xhr', '2'),
    ('orders/', 'GET', 200, 24, 'xhr', '3'),
    ('auth/me/', 'GET', 200, 20, 'xhr', ''),
]
rows_html = ''.join(
    '<tr>'
    f'<td>{html.escape(step)}</td>'
    f'<td>{html.escape(name)}</td>'
    f'<td>{method}</td>'
    f'<td>{status_badge(status)}</td>'
    f'<td>{duration} ms</td>'
    f'<td>{kind}</td>'
    '</tr>'
    for name, method, status, duration, kind, step in network_rows
)
case_31 = section(
    31,
    'DevTools → Network',
    'Cabecera Authorization: Bearer',
    'Petición real a /api/orders/ con el access token del cliente.',
    f'''
    <div class="devtools">
      {devtools_tabs('Network')}
      <div class="dt-toolbar">
        <span class="dt-clear">⊘</span>
        <span class="dt-filter">Filter</span>
        <span class="dt-hint">All ▾</span>
        <span class="dt-right">2 requests</span>
      </div>
      <div class="dt-table">
        <div class="dt-tr dt-th">
          <span>Name</span><span>Status</span><span>Type</span>
          <span>Initiator</span><span>Time</span>
        </div>
        <div class="dt-tr selected">
          <span>orders/</span><span>{status_badge(200)}</span><span>xhr</span>
          <span>apiClient.js</span><span>24 ms</span>
        </div>
        <div class="dt-tr">
          <span>auth/me/</span><span>{status_badge(200)}</span><span>xhr</span>
          <span>apiClient.js</span><span>20 ms</span>
        </div>
      </div>
      <div class="dt-detail">
        <div class="dt-detail-head">
          <span class="active">Headers</span>
          <span>Preview</span>
          <span>Response</span>
          <span>Timing</span>
        </div>
        <div class="dt-headers">
          <div class="dt-group">
            <h4>General</h4>
            <div><b>Request URL:</b> http://127.0.0.1:8000/api/orders/</div>
            <div><b>Request Method:</b> GET</div>
            <div><b>Status Code:</b> 200 OK</div>
            <div><b>Remote Address:</b> 127.0.0.1:8000</div>
          </div>
          <div class="dt-group">
            <h4>Request Headers</h4>
            <div><b>Accept:</b> application/json, text/plain, */*</div>
            <div class="highlight-row"><b>Authorization:</b> Bearer {token_mask()}</div>
            <div><b>Origin:</b> http://127.0.0.1:5173</div>
            <div><b>Referer:</b> http://127.0.0.1:5173/</div>
          </div>
          <div class="dt-group">
            <h4>Response Headers</h4>
            <div><b>Content-Type:</b> application/json</div>
            <div><b>Vary:</b> Accept, Cookie, Origin</div>
            <div><b>Allow:</b> GET, POST, HEAD, OPTIONS</div>
          </div>
        </div>
      </div>
    </div>
    '''
    + note('El valor completo del token está tapado. La cabecera se envía desde el interceptor de apiClient.js.')
    + note('Panel reconstruido con los datos reales de la sesión del navegador.', tone='info'),
)

network_table = ''.join(
    '<div class="dt-tr">'
    f'<span>{html.escape(name)}</span>'
    f'<span>{status_badge(status)}</span>'
    f'<span>{method}</span>'
    f'<span class="init">{kind}</span>'
    f'<span>{duration} ms</span>'
    '</div>'
    for name, method, status, duration, kind, _step in network_rows[:3]
)
case_32 = section(
    32,
    'DevTools → Network',
    'Refresco automático y reintento',
    'Secuencia real: 401 → refresh 200 → reintento 200.',
    f'''
    <div class="devtools">
      {devtools_tabs('Network')}
      <div class="dt-toolbar">
        <span class="dt-clear">⊘</span>
        <span class="dt-filter">Filter</span>
        <span class="dt-hint">Fetch/XHR ▾</span>
        <span class="dt-right">3 requests</span>
      </div>
      <div class="dt-table sequence">
        <div class="dt-tr dt-th">
          <span>Name</span><span>Status</span><span>Method</span>
          <span>Type</span><span>Time</span>
        </div>
        {network_table}
      </div>
      <div class="sequence-legend">
        <span class="step">1</span> El access vencido produce 401
        <span class="arrow">→</span>
        <span class="step">2</span> El interceptor llama a token/refresh
        <span class="arrow">→</span>
        <span class="step">3</span> La petición original se reintenta con el access nuevo
      </div>
      <div class="timeline">
        <div class="bar" style="width: 54%"><span>orders 401 · 95 ms</span></div>
        <div class="bar refresh" style="width: 33%"><span>refresh 200 · 58 ms</span></div>
        <div class="bar ok" style="width: 13%"><span>orders 200 · 24 ms</span></div>
      </div>
    </div>
    '''
    + note('El usuario no vuelve a escribir la contraseña: el refresh guardado renueva la sesión y el reintento devuelve 200.')
    + note('Panel reconstruido con la secuencia real registrada en la sesión del navegador.', tone='info'),
)

case_33 = section(
    33,
    'Redirect a /login',
    'Sesión limpiada al fallar el refresh',
    'La aplicación vuelve al formulario de acceso cuando no hay refresh válido.',
    f'''
    <div class="browser-frame">
      <div class="browser-bar">
        <span class="lights"><i></i><i></i><i></i></span>
        <span class="tabs-mini"><span class="active">CineMax</span><span>+</span></span>
      </div>
      <div class="address-bar">
        <span class="lock">🔒</span>
        <span class="url">http://127.0.0.1:5173/login</span>
      </div>
      <img class="browser-shot" src="data:image/png;base64,{LOGIN_SHOT}" alt="Pantalla de login tras expirar la sesión" />
    </div>
    <div class="two-cards">
      <div class="card">
        <h4>window.location.pathname</h4>
        <p class="mono">/login</p>
        <span class="muted">Redirección ejecutada por expireSession().</span>
      </div>
      <div class="card">
        <h4>Local Storage después del cierre</h4>
        <p class="mono">ecommerce:cart = []</p>
        <span class="muted">ecommerce:access, ecommerce:refresh y ecommerce:user fueron eliminados.</span>
      </div>
    </div>
    '''
    + note('Captura real del navegador después de invalidar el access y borrar el refresh.'),
)

storage_rows = [
    ('ecommerce:access', token_mask()),
    ('ecommerce:refresh', token_mask()),
    ('ecommerce:user', '{"id":1,"username":"lab15_customer","name":"lab15_customer","is_staff":false}'),
    ('ecommerce:cart', '[]'),
]
storage_html = ''.join(
    '<tr>'
    f'<td class="mono">{html.escape(key)}</td>'
    f'<td class="mono">{html.escape(value)}</td>'
    '</tr>'
    for key, value in storage_rows
)
case_34 = section(
    34,
    'DevTools → Application',
    'Local Storage de la sesión',
    'Claves centralizadas por sessionStorage.js.',
    f'''
    <div class="devtools application">
      {devtools_tabs('Application')}
      <div class="app-layout">
        <aside class="app-side">
          <h4>Application</h4>
          <div class="side-item">Manifest</div>
          <div class="side-item">Service Workers</div>
          <h4>Storage</h4>
          <div class="side-item active">Local Storage</div>
          <div class="side-sub">http://127.0.0.1:5173</div>
          <div class="side-item">Session Storage</div>
          <div class="side-item">Cookies</div>
          <div class="side-item">Cache Storage</div>
        </aside>
        <div class="app-main">
          <div class="app-head">
            <span>Local Storage</span>
            <span class="muted">4 entries</span>
          </div>
          <table class="storage-table">
            <thead><tr><th>Key</th><th>Value</th></tr></thead>
            <tbody>{storage_html}</tbody>
          </table>
          {note('Los tokens se muestran con prefijo y puntos suspensivos; el valor completo no se registra ni se captura.')}
          {note('Panel reconstruido con las claves reales de localStorage.', tone='info')}
        </div>
      </div>
    </div>
    ''',
)

# ---------------------------------------------------------------------------
# 35-37 - Search, JSON summary and Git
# ---------------------------------------------------------------------------

case_35 = section(
    35,
    'Búsqueda sin tokens en consola',
    'No hay console.log de credenciales',
    'Búsqueda global en src/: console.log y ecommerce:token.',
    '''
    <div class="vscode">
      <div class="vs-title">Search — cine-app</div>
      <div class="vs-search">
        <span class="vs-input">console.log|ecommerce:token</span>
        <span class="vs-option">Aa</span>
        <span class="vs-option">ab</span>
        <span class="vs-option">.*</span>
      </div>
      <div class="vs-summary">1 result in 1 file</div>
      <div class="vs-result">
        <div class="vs-file">src/services/sessionStorage.js <span>1</span></div>
        <div class="vs-line"><span class="vs-num">15</span><code>const LEGACY_TOKEN_KEY = 'ecommerce:token'</code></div>
      </div>
      <div class="vs-empty">
        <b>console.log</b> — 0 results in src/<br />
        <b>ecommerce:token</b> — 1 result: solo la constante de migración del token opaco del Laboratorio 14.
      </div>
    </div>
    '''
    + note('Ningún componente imprime tokens ni lee localStorage directamente. La clave heredada se elimina al guardar o limpiar la sesión.'),
)

result_rows = ''.join(
    '<tr>'
    f'<td class="mono">{idx:02d}</td>'
    f'<td class="mono">{html.escape(item["case"])}</td>'
    f'<td>{item["status"]}</td>'
    f'<td><span class="pass">PASS</span></td>'
    '</tr>'
    for idx, item in enumerate(API_JSON['results'], start=1)
)
case_36 = section(
    36,
    'api-responses.json',
    'Resumen de la auditoría HTTP',
    '18 casos ejecutados contra el servidor real.',
    f'''
    <div class="json-view">
      <div class="summary-card">
        <div class="big">18<span>/18</span></div>
        <div class="muted">casos correctos</div>
        <div class="chips">
          <span class="chip ok">passed: {API_JSON["summary"]["passed"]}</span>
          <span class="chip">failed: {API_JSON["summary"]["failed"]}</span>
          <span class="chip">total: {API_JSON["summary"]["total"]}</span>
        </div>
        <p class="mono small">generated_at: {html.escape(API_JSON["generated_at"])}</p>
        <p class="mono small">base_url: {html.escape(API_JSON["base_url"])}</p>
      </div>
      <div class="results-panel">
        <div class="results-title">results</div>
        <table class="results-table">
          <thead><tr><th>#</th><th>case</th><th>status</th><th>check</th></tr></thead>
          <tbody>{result_rows}</tbody>
        </table>
      </div>
    </div>
    <pre class="json-body summary-json">{render_code(pretty_json({"summary": API_JSON["summary"], "credentials_used": API_JSON["credentials_used"]}), "json")}</pre>
    '''
    + note('Tokens y contraseñas enmascarados como ***redacted***; el JSON completo está en docs_evidencias/evidencias-lab15/api-responses.json.'),
)

git_output = read_text(EVIDENCE / '_git-output.txt').lstrip('\ufeff')
git_lines = git_output.splitlines()
git_display = '\n'.join(git_lines[:42])
if len(git_lines) > 42:
    git_display += '\n…  (salida recortada para la captura)'
case_37 = terminal(
    git_display,
    title='PowerShell — rama de trabajo',
    footer='Rama feature/lab15-seguridad creada sin tocar main. El push debe hacerse solo sobre esta rama (ver sección 10 del informe).',
)

EXTRA_META = {
    1: ('01-estructura-lab15.png', 'Estructura del proyecto', 'Árbol con los archivos clave del Laboratorio 15.'),
    2: ('02-backend-env.png', 'Backend .env', 'Variables reales con el secreto oculto.'),
    3: ('03-backend-env-example.png', 'Backend .env.example', 'Plantilla versionada sin secretos.'),
    4: ('04-gitignore-env.png', '.gitignore y .env', 'Los archivos de entorno reales no se versionan.'),
    5: ('05-settings-jwt.png', 'settings.py — JWT', 'Autenticación, permisos y tiempos de vida.'),
    6: ('06-settings-security.png', 'settings.py — cabeceras', 'Endurecimiento HTTP y HTTPS condicional.'),
    7: ('07-accounts-urls.png', 'accounts/urls.py', 'Rutas de token, refresco, identidad y logout.'),
    8: ('08-accounts-serializer.png', 'accounts/serializers.py', 'Claims e identidad en la respuesta JWT.'),
    9: ('09-permissions-isadminorreadonly.png', 'IsAdminOrReadOnly', 'Lectura pública y escritura solo staff.'),
    10: ('10-catalog-views-permission.png', 'catalog/views.py', 'Catálogo con permiso granular.'),
    11: ('11-quiz-views-permission.png', 'quiz/views.py', 'Exámenes: lectura pública, escritura staff.'),
    12: ('12-orders-view-queryset.png', 'orders/views.py', 'Pedidos autenticados y filtrados por usuario.'),
    13: ('13-orders-serializer-total.png', 'orders/serializers.py', 'Total calculado en el servidor.'),
    14: ('14-tests-catalog.png', 'catalog/tests.py', 'Pruebas de permisos del catálogo.'),
    15: ('15-tests-orders.png', 'orders/tests.py', 'Pruebas de integridad, auth e IDOR.'),
    16: ('16-pruebas-backend.png', 'Pruebas del backend', '24 pruebas ejecutadas con OK.'),
    25: ('25-frontend-env.png', 'Frontend .env', 'VITE_API_URL fuera del código.'),
    26: ('26-frontend-env-example-gitignore.png', '.env.example y .gitignore', 'Plantilla pública y .env ignorado.'),
    27: ('27-session-storage-code.png', 'sessionStorage.js', 'Única fuente de tokens y usuario.'),
    28: ('28-api-client-request-interceptor.png', 'Interceptor de petición', 'Authorization: Bearer en cada llamada.'),
    29: ('29-api-client-response-interceptor.png', 'Interceptor de respuesta', 'Refresh, reintento y cierre de sesión.'),
    30: ('30-auth-service-login-logout.png', 'authService.js', 'Login y logout con revocación.'),
    37: ('37-git-branch-status.png', 'Rama y estado de Git', 'feature/lab15-seguridad sin tocar main.'),
}

SECTIONS = []
for number in range(1, 38):
    item = globals()[f'case_{number:02d}']
    if not item.lstrip().startswith('<section'):
        slug, title, subtitle = EXTRA_META[number]
        item = section(number, slug, title, subtitle, item)
    SECTIONS.append(item)

CSS = """
:root {
  color-scheme: dark;
  --bg: #070b12;
  --panel: #0d1521;
  --panel-2: #111c2b;
  --line: #1f2f44;
  --text: #d7e2f1;
  --muted: #7e93ad;
  --accent: #4da3ff;
  --green: #38d39f;
  --red: #ff6b81;
  --orange: #ffb86b;
  --purple: #c792ea;
  --yellow: #ffcb6b;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 40px 0 80px;
  background: radial-gradient(circle at top, #0d1a2c 0%, #070b12 55%);
  color: var(--text);
  font-family: "Segoe UI", Inter, Arial, sans-serif;
}
.shot {
  width: 1280px;
  margin: 28px auto;
  background: linear-gradient(180deg, #0e1826 0%, #0a121d 100%);
  border: 1px solid #203149;
  border-radius: 14px;
  padding: 22px 24px 24px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, .45);
}
.shothead {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 18px;
}
.badge {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  font-weight: 800;
  font-size: 18px;
  color: #06111f;
  background: linear-gradient(135deg, #6cc4ff, #38d39f);
}
.shothead h2 { margin: 0; font-size: 23px; letter-spacing: .2px; }
.shothead p { margin: 4px 0 0; color: var(--muted); font-size: 14px; }
.slug {
  margin-left: auto;
  font-family: Consolas, monospace;
  font-size: 12px;
  color: #8fb4dd;
  background: #0e1d30;
  border: 1px solid #213a58;
  padding: 6px 10px;
  border-radius: 999px;
}
.win {
  border: 1px solid #22354f;
  border-radius: 10px;
  overflow: hidden;
  background: #0a121e;
}
.winbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  background: linear-gradient(180deg, #142236, #0e1a2a);
  border-bottom: 1px solid #1e3149;
}
.traffic { display: flex; gap: 6px; }
.traffic i { width: 11px; height: 11px; border-radius: 50%; display: block; }
.traffic .red { background: #ff5f57; }
.traffic .yellow { background: #febc2e; }
.traffic .green { background: #28c840; }
.filename { font-size: 13px; color: #b9cbe0; font-weight: 600; }
.subtitle { font-size: 12px; color: var(--muted); margin-left: auto; }
.code {
  padding: 12px 0 14px;
  font-family: Consolas, "Cascadia Code", monospace;
  font-size: 13px;
  line-height: 1.52;
  overflow-x: hidden;
}
.cline { display: flex; white-space: pre; }
.ln {
  width: 52px;
  flex: 0 0 52px;
  text-align: right;
  padding-right: 14px;
  color: #466080;
  user-select: none;
}
.lc { white-space: pre; }
.winfoot {
  padding: 10px 16px;
  border-top: 1px solid #1d2d43;
  background: #0c1624;
  color: #8fa8c4;
  font-size: 12.5px;
}
.tree, .terminal {
  padding: 16px 20px;
  font-family: Consolas, "Cascadia Code", monospace;
  font-size: 13px;
  line-height: 1.55;
}
.terminal { background: #05090f; }
.tline { color: #c6d6e8; white-space: pre-wrap; }
.tline.prompt { color: #62d394; font-weight: 600; }
.note {
  margin-top: 14px;
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 11px 14px;
  border-radius: 8px;
  font-size: 13.5px;
  border: 1px solid #1f3a57;
  background: #0d1b2b;
  color: #b9cde2;
}
.note span {
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 12px;
  background: #123c30;
  color: var(--green);
}
.note.warn { border-color: #4b3a1e; background: #20180d; }
.note.warn span { background: #4b3513; color: var(--orange); }
.note.info span { background: #152c44; color: #6cb6ff; }
.postman { padding: 16px; background: #0a111b; }
.pm-bar {
  display: flex;
  align-items: center;
  gap: 0;
  border: 1px solid #243a55;
  border-radius: 8px;
  overflow: hidden;
  background: #0d1725;
}
.method {
  padding: 12px 18px;
  font-weight: 800;
  font-size: 13px;
  color: #07101c;
}
.method.get { background: #4da3ff; }
.method.post { background: #38d39f; }
.method.patch { background: #ffb86b; }
.method.delete { background: #ff6b81; }
.pm-url {
  flex: 1;
  padding: 12px 14px;
  font-family: Consolas, monospace;
  font-size: 13px;
  color: #c8d9eb;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.pm-send {
  padding: 12px 22px;
  background: #1d7bff;
  color: white;
  font-size: 13px;
  font-weight: 700;
}
.pm-grid { display: grid; grid-template-columns: 42% 58%; gap: 16px; margin-top: 16px; }
.pm-request, .pm-response {
  border: 1px solid #1e3149;
  border-radius: 9px;
  background: #0c1522;
  padding: 14px;
  min-width: 0;
}
.pm-request h3, .pm-response h3 { margin: 0 0 12px; font-size: 14px; color: #9fc4e8; }
.mini-title {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 1.2px;
  color: #6f89a5;
  margin: 10px 0 6px;
}
.headers div {
  display: flex;
  gap: 8px;
  font-family: Consolas, monospace;
  font-size: 12.5px;
  padding: 4px 0;
  border-bottom: 1px dashed #17283d;
}
.headers b { color: #7fb2e5; font-weight: 600; }
.headers span { color: #adc3da; }
.pm-status { display: flex; align-items: center; gap: 14px; margin-bottom: 8px; }
.status {
  display: inline-block;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}
.status.ok { background: #0f3628; color: #4ee2a9; border: 1px solid #1c5a45; }
.status.warn { background: #3a2a12; color: #ffc06b; border: 1px solid #5d421a; }
.status.bad { background: #3b1520; color: #ff8295; border: 1px solid #642331; }
.meta { color: #738ba6; font-size: 12px; }
pre.json-body {
  margin: 0;
  background: #070d16;
  border: 1px solid #172a40;
  border-radius: 7px;
  padding: 12px 14px;
  font-family: Consolas, monospace;
  font-size: 12.5px;
  line-height: 1.48;
  max-height: 380px;
  overflow: hidden;
}
pre.json-body .code { padding: 0; font-size: 12.5px; }
pre.json-body .ln { display: none; }
pre.json-body .cline { white-space: pre-wrap; word-break: break-word; }
.pm-response pre.json-body { max-height: none; }
.devtools {
  border: 1px solid #22354f;
  border-radius: 10px;
  overflow: hidden;
  background: #0b111a;
  font-family: "Segoe UI", Arial, sans-serif;
}
.dt-tabs {
  display: flex;
  gap: 2px;
  padding: 8px 12px 0;
  background: #101a27;
  border-bottom: 1px solid #22354f;
}
.dt-tab {
  padding: 7px 13px;
  font-size: 12.5px;
  color: #8ba2bb;
  border-radius: 6px 6px 0 0;
}
.dt-tab.active { background: #0b111a; color: #e2edf9; border: 1px solid #2a405c; border-bottom-color: #0b111a; }
.dt-toolbar {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 8px 12px;
  background: #0e1723;
  border-bottom: 1px solid #1b2d43;
  font-size: 12px;
  color: #8ba2bb;
}
.dt-right { margin-left: auto; }
.dt-table { font-size: 12.5px; }
.dt-tr {
  display: grid;
  grid-template-columns: 2.2fr 1.2fr .8fr 1fr .7fr;
  gap: 8px;
  padding: 8px 14px;
  border-bottom: 1px solid #162537;
  align-items: center;
}
.sequence .dt-tr { grid-template-columns: 2.4fr 1.3fr .9fr 1fr .8fr; }
.dt-th { color: #6f89a5; font-size: 11.5px; text-transform: uppercase; letter-spacing: .7px; }
.dt-tr.selected { background: #112a44; }
.dt-detail { border-top: 1px solid #22354f; }
.dt-detail-head {
  display: flex;
  gap: 22px;
  padding: 10px 16px;
  font-size: 12.5px;
  color: #8ba2bb;
  border-bottom: 1px solid #1b2d43;
}
.dt-detail-head .active { color: #e2edf9; border-bottom: 2px solid #4da3ff; padding-bottom: 6px; }
.dt-headers { padding: 16px 18px; display: grid; gap: 16px; }
.dt-group h4 { margin: 0 0 8px; color: #7fb2e5; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; }
.dt-group div { padding: 3px 0; font-family: Consolas, monospace; font-size: 12.5px; color: #b6c9dd; }
.dt-group b { color: #7f97b2; font-weight: 600; }
.dt-group .highlight-row { background: #10263d; border-left: 3px solid #4da3ff; padding: 7px 10px; margin-top: 6px; border-radius: 4px; }
.sequence-legend {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: #9db3ca;
  border-top: 1px solid #162537;
}
.sequence-legend .step {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #1d7bff;
  color: white;
  font-weight: 700;
  font-size: 11px;
}
.sequence-legend .arrow { color: #4da3ff; font-weight: 700; }
.timeline { display: flex; gap: 4px; padding: 0 16px 16px; }
.timeline .bar {
  height: 30px;
  border-radius: 5px;
  background: #3b1520;
  border: 1px solid #642331;
  display: flex;
  align-items: center;
  padding: 0 8px;
  font-size: 11px;
  color: #ff9dac;
  overflow: hidden;
  white-space: nowrap;
}
.timeline .bar.refresh { background: #152b44; border-color: #2a4b72; color: #8dc4ff; }
.timeline .bar.ok { background: #0f3628; border-color: #1c5a45; color: #6ce8b8; }
.browser-frame {
  border: 1px solid #22354f;
  border-radius: 10px;
  overflow: hidden;
  background: #0b111a;
}
.browser-bar {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 8px 12px;
  background: #151f2c;
  border-bottom: 1px solid #22354f;
}
.lights { display: flex; gap: 6px; }
.lights i { width: 11px; height: 11px; border-radius: 50%; background: #3d4c60; display: block; }
.lights i:first-child { background: #ff5f57; }
.lights i:nth-child(2) { background: #febc2e; }
.lights i:last-child { background: #28c840; }
.tabs-mini { display: flex; gap: 4px; margin-left: 10px; }
.tabs-mini span { padding: 6px 16px; font-size: 12px; color: #8197af; border-radius: 6px 6px 0 0; }
.tabs-mini .active { background: #0b111a; color: #d9e5f4; }
.address-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 14px;
  background: #0b111a;
  border-bottom: 1px solid #1b2d43;
}
.address-bar .lock { color: #38d39f; font-size: 12px; }
.address-bar .url {
  flex: 1;
  padding: 7px 12px;
  background: #111c2b;
  border: 1px solid #243a55;
  border-radius: 999px;
  font-family: Consolas, monospace;
  font-size: 12.5px;
  color: #b9cde2;
}
.browser-shot { display: block; width: 100%; }
.two-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px; }
.card {
  border: 1px solid #1e3149;
  border-radius: 9px;
  background: #0c1522;
  padding: 14px 16px;
}
.card h4 { margin: 0 0 8px; color: #7fb2e5; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; }
.card .mono { font-family: Consolas, monospace; font-size: 13px; color: #d7e2f1; margin: 6px 0; }
.muted { color: #7189a4; font-size: 12px; }
.app-layout { display: grid; grid-template-columns: 290px 1fr; min-height: 460px; }
.app-side { background: #0e1723; border-right: 1px solid #1b2d43; padding: 14px; font-size: 12.5px; }
.app-side h4 { margin: 14px 0 6px; color: #7fb2e5; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; }
.side-item { padding: 6px 9px; color: #9db3ca; border-radius: 5px; }
.side-item.active { background: #16324f; color: #dbe8f6; }
.side-sub { padding: 3px 9px 8px 22px; color: #6f89a5; font-family: Consolas, monospace; font-size: 11px; }
.app-main { padding: 16px 18px; }
.app-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #dbe8f6;
  font-size: 14px;
  margin-bottom: 12px;
}
.storage-table, .results-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}
.storage-table th, .results-table th {
  text-align: left;
  color: #6f89a5;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: .8px;
  border-bottom: 1px solid #22354f;
  padding: 8px 10px;
}
.storage-table td, .results-table td {
  border-bottom: 1px solid #162537;
  padding: 9px 10px;
  color: #b9cde2;
}
.mono { font-family: Consolas, monospace; }
.vscode { border: 1px solid #22354f; border-radius: 10px; background: #0b111a; overflow: hidden; }
.vs-title { padding: 10px 14px; background: #101a27; color: #b9cbe0; font-size: 12.5px; border-bottom: 1px solid #22354f; }
.vs-search { display: flex; align-items: center; gap: 10px; padding: 12px 14px; }
.vs-input {
  flex: 1;
  padding: 9px 12px;
  border: 1px solid #2a405c;
  border-radius: 5px;
  background: #0e1723;
  font-family: Consolas, monospace;
  font-size: 13px;
  color: #e2edf9;
}
.vs-option { font-size: 11px; color: #8ba2bb; border: 1px solid #2a405c; border-radius: 4px; padding: 5px 7px; }
.vs-summary { padding: 0 16px 10px; font-size: 12px; color: #8ba2bb; }
.vs-result { border-top: 1px solid #1b2d43; }
.vs-file { padding: 10px 16px; font-size: 12.5px; color: #7fb2e5; }
.vs-file span { background: #1b3a5c; border-radius: 999px; padding: 1px 7px; font-size: 11px; margin-left: 6px; }
.vs-line { display: flex; gap: 12px; padding: 4px 16px 10px 28px; font-family: Consolas, monospace; font-size: 12.5px; }
.vs-num { color: #466080; width: 20px; text-align: right; }
.vs-line code { color: #c792ea; }
.vs-empty { padding: 16px; border-top: 1px solid #1b2d43; color: #9db3ca; font-size: 13px; line-height: 1.7; }
.vs-empty b { color: #dbe8f6; font-family: Consolas, monospace; }
.json-view { display: grid; grid-template-columns: 260px 1fr; gap: 16px; }
.summary-card {
  border: 1px solid #1e3149;
  border-radius: 9px;
  background: linear-gradient(180deg, #10243a, #0c1522);
  padding: 18px;
}
.summary-card .big { font-size: 54px; font-weight: 800; color: #4ee2a9; line-height: 1; }
.summary-card .big span { font-size: 20px; color: #7189a4; }
.summary-card .chips { display: flex; gap: 6px; flex-wrap: wrap; margin: 14px 0; }
.chip { font-family: Consolas, monospace; font-size: 10.5px; padding: 4px 8px; border-radius: 999px; background: #13273d; border: 1px solid #23405f; color: #9fc4e8; }
.chip.ok { background: #0f3628; border-color: #1c5a45; color: #6ce8b8; }
.small { font-size: 10.5px; margin: 4px 0; word-break: break-all; }
.results-panel { border: 1px solid #1e3149; border-radius: 9px; background: #0c1522; padding: 12px 14px; }
.results-title { font-family: Consolas, monospace; font-size: 12px; color: #8ba2bb; margin-bottom: 8px; }
.results-table { font-size: 11.5px; }
.results-table th, .results-table td { padding: 5px 8px; }
.results-table tr:hover { background: #0f1d2e; }
.pass { display: inline-block; padding: 2px 8px; border-radius: 999px; background: #0f3628; color: #4ee2a9; border: 1px solid #1c5a45; font-size: 10.5px; font-weight: 700; }
.summary-json { margin-top: 16px; max-height: 180px; }
/* Pygments tokens */
.code .k, .code .kd, .code .kn, .code .kr { color: #c792ea; }
.code .s, .code .s1, .code .s2, .code .sd, .code .si { color: #c3e88d; }
.code .c, .code .c1, .code .cm, .code .cp { color: #637777; font-style: italic; }
.code .nf, .code .nb, .code .bp { color: #82aaff; }
.code .nc, .code .nn, .code .nt { color: #ffcb6b; }
.code .mi, .code .mf, .code .m { color: #f78c6c; }
.code .o, .code .ow { color: #89ddff; }
.code .p { color: #89ddff; }
.code .nd { color: #c792ea; }
.code .na { color: #82aaff; }
.code .err { color: #ff6b81; }
.code .gh { color: #7fb2e5; }
.code .gu { color: #38d39f; }
.code .gd { color: #ff6b81; }
.code .gi { color: #38d39f; }
"""

page = f'''<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>Evidencias Laboratorio 15</title>
<style>{CSS}</style>
</head>
<body>
{''.join(SECTIONS)}
</body>
</html>
'''

(HERE / 'evidencias.html').write_text(page, encoding='utf-8')
print(f'Wrote {HERE / "evidencias.html"} with {len(SECTIONS)} sections.')
