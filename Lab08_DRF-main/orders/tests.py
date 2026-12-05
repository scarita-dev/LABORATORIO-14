from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from catalog.models import Category, Product

User = get_user_model()


class AuthAndOrdersApiTests(APITestCase):
    def setUp(self):
        self.category = Category.objects.create(name='Test category')
        self.product = Product.objects.create(
            name='Last unit product',
            description='Only one unit available.',
            price='10.00',
            stock=1,
            category=self.category,
        )
        self.user = User.objects.create_user(
            username='ana',
            password='Lab14Demo!2026',
            first_name='Ana',
            last_name='Torres',
        )
        self.other_user = User.objects.create_user(
            username='carlos',
            password='Lab14Demo!2026',
            first_name='Carlos',
            last_name='Ruiz',
        )

    def login(self, username='ana', password='Lab14Demo!2026'):
        return self.client.post(
            '/api/auth/login/',
            {'username': username, 'password': password},
            format='json',
        )

    def authenticate(self):
        response = self.login()
        token = response.data['token']
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token}')
        return token

    def test_login_returns_identity_and_token(self):
        response = self.login()

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('token', response.data)
        self.assertEqual(response.data['user']['username'], 'ana')
        self.assertEqual(response.data['user']['name'], 'Ana Torres')

    def test_login_with_wrong_password_returns_401(self):
        response = self.login(password='wrong-password')

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(
            response.data['detail'],
            'Invalid username or password.',
        )

    def test_orders_require_authentication(self):
        response = self.client.get('/api/orders/')

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_order_calculates_total_and_decrements_stock(self):
        self.authenticate()

        response = self.client.post(
            '/api/orders/',
            {'items': [{'product_id': self.product.id, 'quantity': 1}]},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['total'], '10.00')
        self.assertEqual(response.data['status'], 'pending')
        self.assertEqual(response.data['items'][0]['unit_price'], '10.00')
        self.assertEqual(response.data['items'][0]['subtotal'], '10.00')

        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 0)

    def test_second_order_for_last_unit_returns_409(self):
        self.authenticate()
        payload = {'items': [{'product_id': self.product.id, 'quantity': 1}]}

        first = self.client.post('/api/orders/', payload, format='json')
        second = self.client.post('/api/orders/', payload, format='json')

        self.assertEqual(first.status_code, status.HTTP_201_CREATED)
        self.assertEqual(second.status_code, status.HTTP_409_CONFLICT)
        self.assertIn('Only 0 unit(s)', second.data['detail'])
        self.assertEqual(str(second.data['available']), '0')
        self.assertEqual(Product.objects.get(pk=self.product.pk).stock, 0)

    def test_orders_only_list_the_authenticated_user(self):
        own_order = self.client.post(
            '/api/auth/login/',
            {'username': 'carlos', 'password': 'Lab14Demo!2026'},
            format='json',
        )
        self.assertEqual(own_order.status_code, status.HTTP_200_OK)

        self.authenticate()
        self.client.post(
            '/api/orders/',
            {'items': [{'product_id': self.product.id, 'quantity': 1}]},
            format='json',
        )

        response = self.client.get('/api/orders/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(response.data['results'][0]['items'][0]['product_name'], self.product.name)
