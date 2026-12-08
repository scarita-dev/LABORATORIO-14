from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from catalog.models import Category, Product

User = get_user_model()

PASSWORD = 'Lab15Demo!2026'


class JWTAuthAndOrdersApiTests(APITestCase):
    """Security tests for JWT auth, price integrity and order isolation."""

    def setUp(self):
        self.category = Category.objects.create(name='Test category')
        self.product = Product.objects.create(
            name='Wireless keyboard',
            description='Standard product for order tests.',
            price='10.00',
            stock=5,
            category=self.category,
        )
        self.other_product = Product.objects.create(
            name='Limited edition mouse',
            description='Only one unit available.',
            price='25.50',
            stock=1,
            category=self.category,
        )
        self.user = User.objects.create_user(
            username='ana',
            password=PASSWORD,
            first_name='Ana',
            last_name='Torres',
        )
        self.other_user = User.objects.create_user(
            username='carlos',
            password=PASSWORD,
            first_name='Carlos',
            last_name='Ruiz',
        )
        self.staff_user = User.objects.create_user(
            username='store-staff',
            password=PASSWORD,
            is_staff=True,
        )

    def login(self, username='ana', password=PASSWORD):
        return self.client.post(
            '/api/auth/login/',
            {'username': username, 'password': password},
            format='json',
        )

    def get_tokens(self, username='ana', password=PASSWORD):
        response = self.login(username=username, password=password)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        return response.data

    def authenticate(self, access_token):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token}')

    # ------------------------------------------------------------------
    # Authentication
    # ------------------------------------------------------------------

    def test_login_returns_jwt_pair_and_identity(self):
        response = self.login()

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        self.assertEqual(response.data['user']['username'], 'ana')
        self.assertEqual(response.data['user']['name'], 'Ana Torres')
        self.assertFalse(response.data['user']['is_staff'])

    def test_login_with_wrong_password_returns_401(self):
        response = self.login(password='wrong-password')

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_token_refresh_returns_a_new_access_token(self):
        tokens = self.get_tokens()

        response = self.client.post(
            '/api/auth/token/refresh/',
            {'refresh': tokens['refresh']},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)

    def test_refresh_token_cannot_be_used_as_access_token(self):
        tokens = self.get_tokens()
        self.authenticate(tokens['refresh'])

        response = self.client.get('/api/orders/')

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_blacklists_the_refresh_token(self):
        tokens = self.get_tokens()
        self.authenticate(tokens['access'])

        logout = self.client.post(
            '/api/auth/logout/',
            {'refresh': tokens['refresh']},
            format='json',
        )
        self.assertEqual(logout.status_code, status.HTTP_204_NO_CONTENT)

        refresh = self.client.post(
            '/api/auth/token/refresh/',
            {'refresh': tokens['refresh']},
            format='json',
        )
        self.assertEqual(refresh.status_code, status.HTTP_401_UNAUTHORIZED)

    # ------------------------------------------------------------------
    # Access control
    # ------------------------------------------------------------------

    def test_orders_require_authentication(self):
        response = self.client.get('/api/orders/')

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_orders_reject_an_invalid_token(self):
        self.authenticate('not-a-real-token')

        response = self.client.get('/api/orders/')

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    # ------------------------------------------------------------------
    # Price integrity
    # ------------------------------------------------------------------

    def test_create_order_calculates_total_and_decrements_stock(self):
        tokens = self.get_tokens()
        self.authenticate(tokens['access'])

        response = self.client.post(
            '/api/orders/',
            {'items': [{'product_id': self.product.id, 'quantity': 2}]},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['total'], '20.00')
        self.assertEqual(response.data['status'], 'pending')
        self.assertEqual(response.data['items'][0]['unit_price'], '10.00')
        self.assertEqual(response.data['items'][0]['subtotal'], '20.00')

        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 3)

    def test_client_supplied_total_is_ignored(self):
        tokens = self.get_tokens()
        self.authenticate(tokens['access'])

        response = self.client.post(
            '/api/orders/',
            {
                'items': [{'product_id': self.product.id, 'quantity': 2}],
                # Every one of these values is controlled by the server.
                'total': '0.01',
                'subtotal': '0.01',
                'unit_price': '0.01',
                'price': '0.01',
                'status': 'paid',
                'user': self.other_user.id,
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['total'], '20.00')
        self.assertEqual(response.data['status'], 'pending')
        self.assertEqual(response.data['items'][0]['unit_price'], '10.00')

        order = self.user.orders.get()
        self.assertEqual(str(order.total), '20.00')
        self.assertEqual(order.status, 'pending')

    def test_second_order_for_last_unit_returns_409(self):
        tokens = self.get_tokens()
        self.authenticate(tokens['access'])
        payload = {
            'items': [
                {'product_id': self.other_product.id, 'quantity': 1},
            ],
        }

        first = self.client.post('/api/orders/', payload, format='json')
        second = self.client.post('/api/orders/', payload, format='json')

        self.assertEqual(first.status_code, status.HTTP_201_CREATED)
        self.assertEqual(second.status_code, status.HTTP_409_CONFLICT)
        self.assertIn('Only 0 unit(s)', second.data['detail'])
        self.other_product.refresh_from_db()
        self.assertEqual(self.other_product.stock, 0)

    # ------------------------------------------------------------------
    # Order isolation (IDOR)
    # ------------------------------------------------------------------

    def test_orders_only_list_the_authenticated_user(self):
        other_tokens = self.get_tokens(username='carlos')
        self.authenticate(other_tokens['access'])
        created = self.client.post(
            '/api/orders/',
            {'items': [{'product_id': self.product.id, 'quantity': 1}]},
            format='json',
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)

        ana_tokens = self.get_tokens()
        self.authenticate(ana_tokens['access'])
        response = self.client.get('/api/orders/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 0)

    def test_retrieving_another_users_order_returns_404(self):
        carlos_tokens = self.get_tokens(username='carlos')
        self.authenticate(carlos_tokens['access'])
        carlos_order = self.client.post(
            '/api/orders/',
            {'items': [{'product_id': self.product.id, 'quantity': 1}]},
            format='json',
        )
        self.assertEqual(carlos_order.status_code, status.HTTP_201_CREATED)

        ana_tokens = self.get_tokens()
        self.authenticate(ana_tokens['access'])
        response = self.client.get(f"/api/orders/{carlos_order.data['id']}/")

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_retrieving_own_order_returns_200(self):
        tokens = self.get_tokens()
        self.authenticate(tokens['access'])
        created = self.client.post(
            '/api/orders/',
            {'items': [{'product_id': self.product.id, 'quantity': 1}]},
            format='json',
        )

        response = self.client.get(f"/api/orders/{created.data['id']}/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['id'], created.data['id'])
