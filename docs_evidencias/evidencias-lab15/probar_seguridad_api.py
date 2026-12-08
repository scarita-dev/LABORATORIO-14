"""End-to-end security probe for the Lab 15 e-commerce API.

The script is self-contained:

1. Prepares and seeds the SQLite database with three users (customer, second
   customer and staff) plus a product owned by the test scenario.
2. Starts ``manage.py runserver`` on port 8015 when no external API is given.
3. Executes the mandatory security cases over real HTTP.
4. Writes every request/response pair to ``api-responses.json`` with tokens
   and passwords redacted.

Usage (PowerShell, from the repository root):

    python docs_evidencias/evidencias-lab15/probar_seguridad_api.py

To reuse an already running server:

    python docs_evidencias/evidencias-lab15/probar_seguridad_api.py \
        --base-url http://127.0.0.1:8000/api

The script uses only the Python standard library plus the project's Django
dependencies, so it does not need ``requests``.
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import time
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

EVIDENCE_DIR = Path(__file__).resolve().parent
REPOSITORY_ROOT = EVIDENCE_DIR.parents[1]
BACKEND_DIR = REPOSITORY_ROOT / 'Lab08_DRF-main'
OUTPUT_FILE = EVIDENCE_DIR / 'api-responses.json'

DEFAULT_HOST = '127.0.0.1:8015'
DEFAULT_BASE_URL = f'http://{DEFAULT_HOST}/api'

PASSWORD = 'Lab15Demo!2026'
CUSTOMER = 'lab15_customer'
SECOND_CUSTOMER = 'lab15_second_customer'
STAFF = 'lab15_staff'
CATEGORY_NAME = 'Lab 15 Security'
PRODUCT_NAME = 'Lab 15 Security Product'
PRODUCT_PRICE = Decimal('25.50')
PRODUCT_STOCK = 50

REDACTED = '***redacted***'
SENSITIVE_KEYS = {'access', 'refresh', 'token', 'password'}


def redact(value):
    """Return a copy of ``value`` without credentials."""
    if isinstance(value, dict):
        return {
            key: REDACTED if key.lower() in SENSITIVE_KEYS else redact(item)
            for key, item in value.items()
        }
    if isinstance(value, list):
        return [redact(item) for item in value]
    return value


def seed_database():
    """Create the users and product required by the security scenarios."""
    sys.path.insert(0, str(BACKEND_DIR))
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
    os.chdir(BACKEND_DIR)

    import django

    django.setup()

    from django.contrib.auth import get_user_model
    from django.core.management import call_command

    from catalog.models import Category, Product
    from orders.models import Order

    call_command('migrate', interactive=False, verbosity=0)

    User = get_user_model()
    for username in (CUSTOMER, SECOND_CUSTOMER):
        user, _ = User.objects.get_or_create(username=username)
        user.is_staff = False
        user.set_password(PASSWORD)
        user.save()

    staff, _ = User.objects.get_or_create(username=STAFF)
    staff.is_staff = True
    staff.is_active = True
    staff.set_password(PASSWORD)
    staff.save()

    # Reset previous scenario data so the script can run many times.
    Order.objects.filter(
        user__username__in=[CUSTOMER, SECOND_CUSTOMER, STAFF]
    ).delete()
    Product.objects.filter(name__startswith='Lab 15 Security').delete()

    category, _ = Category.objects.get_or_create(
        name=CATEGORY_NAME,
        defaults={'description': 'Resources for the Lab 15 API audit.'},
    )
    product = Product.objects.create(
        name=PRODUCT_NAME,
        description='Fixed price product used to detect total tampering.',
        price=PRODUCT_PRICE,
        stock=PRODUCT_STOCK,
        category=category,
    )
    return category, product


def http_request(base_url, method, path, body=None, access_token=None):
    """Send one JSON request and return ``(status, payload)``."""
    url = f'{base_url}{path}'
    data = None
    headers = {'Accept': 'application/json'}
    if body is not None:
        data = json.dumps(body).encode('utf-8')
        headers['Content-Type'] = 'application/json'
    if access_token:
        headers['Authorization'] = f'Bearer {access_token}'

    request = Request(url, data=data, headers=headers, method=method)
    try:
        with urlopen(request, timeout=20) as response:
            status = response.status
            raw_body = response.read().decode('utf-8')
    except HTTPError as error:
        status = error.code
        raw_body = error.read().decode('utf-8')
    except URLError as error:
        raise RuntimeError(f'Cannot reach {url}: {error}') from error

    if not raw_body:
        return status, None
    try:
        return status, json.loads(raw_body)
    except json.JSONDecodeError:
        return status, raw_body


class Probe:
    def __init__(self, base_url):
        self.base_url = base_url
        self.results = []

    def run(
        self,
        case,
        description,
        method,
        path,
        body=None,
        access_token=None,
        expected_status=200,
        check=None,
    ):
        status, payload = http_request(
            self.base_url,
            method,
            path,
            body=body,
            access_token=access_token,
        )
        passed = status == expected_status
        observations = []
        if check:
            check_passed, observation = check(payload)
            observations.append(observation)
            passed = passed and check_passed

        self.results.append(
            {
                'case': case,
                'description': description,
                'request': {
                    'method': method,
                    'url': f'{self.base_url}{path}',
                    'body': redact(body),
                },
                'expected_status': expected_status,
                'status': status,
                'passed': passed,
                'observations': observations,
                'response': redact(payload),
            }
        )
        marker = 'PASS' if passed else 'FAIL'
        print(f'[{marker}] {case:<46} HTTP {status} (expected {expected_status})')
        return status, payload


def start_server():
    """Start ``runserver`` and wait until the catalog endpoint answers."""
    process = subprocess.Popen(
        [
            sys.executable,
            'manage.py',
            'runserver',
            DEFAULT_HOST,
            '--noreload',
        ],
        cwd=BACKEND_DIR,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    deadline = time.time() + 40
    while time.time() < deadline:
        if process.poll() is not None:
            raise RuntimeError('The Django development server stopped.')
        try:
            status, _ = http_request(DEFAULT_BASE_URL, 'GET', '/products/')
            if status in (200, 401, 403):
                return process
        except RuntimeError:
            pass
        time.sleep(0.6)

    process.terminate()
    raise RuntimeError('The Django development server did not start in time.')


def stop_server(process):
    if process is None:
        return
    process.terminate()
    try:
        process.wait(timeout=10)
    except subprocess.TimeoutExpired:
        process.kill()


def build_findings(probe, category, product, customer_tokens, staff_tokens,
                   second_tokens):
    created_product = None
    category_id = category.pk
    product_id = product.pk

    # ------------------------------------------------------------------
    # 1. Token obtainment and authentication
    # ------------------------------------------------------------------
    probe.run(
        '01_obtain_token_customer',
        'Customer obtains an access/refresh JWT pair.',
        'POST',
        '/auth/login/',
        body={'username': CUSTOMER, 'password': PASSWORD},
        expected_status=200,
        check=lambda data: (
            bool(data.get('access') and data.get('refresh')),
            'Response includes access and refresh tokens.',
        ),
    )
    probe.run(
        '02_obtain_token_staff',
        'Staff user obtains an access/refresh JWT pair.',
        'POST',
        '/auth/token/',
        body={'username': STAFF, 'password': PASSWORD},
        expected_status=200,
        check=lambda data: (
            data.get('user', {}).get('is_staff') is True,
            'The staff identity is returned with is_staff=true.',
        ),
    )
    probe.run(
        '03_login_wrong_password',
        'Wrong password is rejected.',
        'POST',
        '/auth/login/',
        body={'username': CUSTOMER, 'password': 'wrong-password'},
        expected_status=401,
    )

    customer_access = customer_tokens['access']
    staff_access = staff_tokens['access']
    second_access = second_tokens['access']
    customer_refresh = customer_tokens['refresh']

    # ------------------------------------------------------------------
    # 2. Orders: authentication and listing
    # ------------------------------------------------------------------
    probe.run(
        '04_orders_without_token',
        'Order list requires authentication.',
        'GET',
        '/orders/',
        expected_status=401,
    )
    probe.run(
        '05_orders_with_customer_token',
        'Order list is available to an authenticated customer.',
        'GET',
        '/orders/',
        access_token=customer_access,
        expected_status=200,
    )

    # ------------------------------------------------------------------
    # 3. Catalog permissions
    # ------------------------------------------------------------------
    probe.run(
        '06_products_public_read',
        'Anyone can read the catalog without a token.',
        'GET',
        '/products/',
        expected_status=200,
    )
    probe.run(
        '07_product_create_customer_forbidden',
        'A customer token cannot create a product.',
        'POST',
        '/products/',
        body={
            'name': 'Forbidden customer product',
            'description': 'Must not be created.',
            'price': '1.00',
            'stock': 1,
            'category_id': category_id,
        },
        access_token=customer_access,
        expected_status=403,
    )

    status, created_product = probe.run(
        '08_product_create_staff',
        'A staff token can create a product.',
        'POST',
        '/products/',
        body={
            'name': 'Lab 15 Security Created Product',
            'description': 'Temporary product created by the staff test.',
            'price': '15.00',
            'stock': 2,
            'category_id': category_id,
        },
        access_token=staff_access,
        expected_status=201,
    )
    temporary_product_id = (created_product or {}).get('id')

    if temporary_product_id:
        probe.run(
            '09_product_update_customer_forbidden',
            'A customer token cannot update the staff-created product.',
            'PATCH',
            f'/products/{temporary_product_id}/',
            body={'price': '0.01'},
            access_token=customer_access,
            expected_status=403,
        )
        probe.run(
            '10_product_delete_customer_forbidden',
            'A customer token cannot delete a product.',
            'DELETE',
            f'/products/{temporary_product_id}/',
            access_token=customer_access,
            expected_status=403,
        )
        probe.run(
            '11_product_delete_staff',
            'A staff token can delete the temporary product.',
            'DELETE',
            f'/products/{temporary_product_id}/',
            access_token=staff_access,
            expected_status=204,
        )

    # ------------------------------------------------------------------
    # 4. Price integrity: the client sends a fake total
    # ------------------------------------------------------------------
    manipulated_body = {
        'items': [{'product_id': product_id, 'quantity': 2}],
        # All of these fields must be ignored by the server.
        'total': '0.01',
        'subtotal': '0.01',
        'unit_price': '0.01',
        'price': '0.01',
        'status': 'paid',
    }
    expected_total = f'{PRODUCT_PRICE * 2:.2f}'
    probe.run(
        '12_order_total_tampering_ignored',
        'The server ignores a manipulated total and recalculates it.',
        'POST',
        '/orders/',
        body=manipulated_body,
        access_token=customer_access,
        expected_status=201,
        check=lambda data: (
            str(data.get('total')) == expected_total
            and data.get('status') == 'pending'
            and str(data.get('items', [{}])[0].get('unit_price'))
            == f'{PRODUCT_PRICE:.2f}',
            f'Server total={data.get("total")} '
            f'(expected {expected_total}); status={data.get("status")}.',
        ),
    )

    # ------------------------------------------------------------------
    # 5. IDOR: reading another customer's order
    # ------------------------------------------------------------------
    _, second_order = probe.run(
        '13_second_customer_creates_order',
        'The second customer creates an order used for the IDOR test.',
        'POST',
        '/orders/',
        body={'items': [{'product_id': product_id, 'quantity': 1}]},
        access_token=second_access,
        expected_status=201,
    )
    second_order_id = (second_order or {}).get('id')

    if second_order_id:
        probe.run(
            '14_idor_read_foreign_order',
            'Reading another customer order returns 404, not the object.',
            'GET',
            f'/orders/{second_order_id}/',
            access_token=customer_access,
            expected_status=404,
        )

    probe.run(
        '15_customer_order_list_isolation',
        'The customer list only contains their own orders.',
        'GET',
        '/orders/',
        access_token=customer_access,
        expected_status=200,
        check=lambda data: (
            all(
                order.get('id') != second_order_id
                for order in (
                    data.get('results')
                    if isinstance(data, dict) and 'results' in data
                    else data
                )
            ),
            f'Listed {data.get("count")} own order(s); the second customer '
            'order is not present.',
        ),
    )

    # ------------------------------------------------------------------
    # 6. Refresh and logout
    # ------------------------------------------------------------------
    _, refreshed = probe.run(
        '16_refresh_access_token',
        'A valid refresh token returns a new access token.',
        'POST',
        '/auth/token/refresh/',
        body={'refresh': customer_refresh},
        expected_status=200,
        check=lambda data: (
            bool(data.get('access')),
            'A new access token was issued.',
        ),
    )
    latest_access = (refreshed or {}).get('access', customer_access)
    latest_refresh = (refreshed or {}).get('refresh', customer_refresh)

    probe.run(
        '17_logout_blacklists_refresh',
        'Logout revokes the refresh token.',
        'POST',
        '/auth/logout/',
        body={'refresh': latest_refresh},
        access_token=latest_access,
        expected_status=204,
    )
    probe.run(
        '18_blacklisted_refresh_is_rejected',
        'The revoked refresh token can no longer be used.',
        'POST',
        '/auth/token/refresh/',
        body={'refresh': latest_refresh},
        expected_status=401,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        '--base-url',
        default=None,
        help='Reuse an already running API instead of starting Django.',
    )
    args = parser.parse_args()

    if not (BACKEND_DIR / '.env').exists():
        raise SystemExit(
            'Lab08_DRF-main/.env is missing. Copy .env.example and try again.'
        )

    print('Seeding users and products...')
    category, product = seed_database()

    server = None
    base_url = args.base_url.rstrip('/') if args.base_url else DEFAULT_BASE_URL
    if not args.base_url:
        print(f'Starting Django on {DEFAULT_BASE_URL}...')
        server = start_server()

    try:
        probe = Probe(base_url)

        print('Obtaining tokens...')
        _, customer_tokens = http_request(
            base_url,
            'POST',
            '/auth/login/',
            body={'username': CUSTOMER, 'password': PASSWORD},
        )
        _, staff_tokens = http_request(
            base_url,
            'POST',
            '/auth/login/',
            body={'username': STAFF, 'password': PASSWORD},
        )
        _, second_tokens = http_request(
            base_url,
            'POST',
            '/auth/login/',
            body={'username': SECOND_CUSTOMER, 'password': PASSWORD},
        )
        for name, tokens in (
            ('customer', customer_tokens),
            ('staff', staff_tokens),
            ('second customer', second_tokens),
        ):
            if not tokens or not tokens.get('access'):
                raise RuntimeError(f'Could not obtain a token for {name}.')

        build_findings(
            probe,
            category,
            product,
            customer_tokens,
            staff_tokens,
            second_tokens,
        )

        passed = sum(1 for result in probe.results if result['passed'])
        failed = len(probe.results) - passed
        document = {
            'laboratory': 'Laboratorio 15 - Seguridad en una aplicacion de comercio electronico',
            'generated_at': datetime.now(timezone.utc).isoformat(),
            'base_url': base_url,
            'credentials_used': {
                'customer': CUSTOMER,
                'second_customer': SECOND_CUSTOMER,
                'staff': STAFF,
                'password': REDACTED,
            },
            'note': (
                'Access tokens, refresh tokens and passwords are redacted. '
                'A 401/403 is the expected secure answer in negative cases.'
            ),
            'summary': {
                'total': len(probe.results),
                'passed': passed,
                'failed': failed,
            },
            'results': probe.results,
        }
        OUTPUT_FILE.write_text(
            json.dumps(document, indent=2, ensure_ascii=False),
            encoding='utf-8',
        )

        print()
        print(f'Results written to {OUTPUT_FILE}')
        print(f'{passed} passed, {failed} failed.')
        if failed:
            return 1
        return 0
    finally:
        stop_server(server)


if __name__ == '__main__':
    raise SystemExit(main())
