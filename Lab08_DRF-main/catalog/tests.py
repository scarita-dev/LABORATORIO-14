from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Category, Product

User = get_user_model()

PASSWORD = 'Lab15Demo!2026'


class CatalogPermissionTests(APITestCase):
    """Catalog reads are public and writes require a staff JWT."""

    def setUp(self):
        self.category = Category.objects.create(
            name='Electronics',
            description='Devices and accessories.',
        )
        self.product = Product.objects.create(
            name='USB-C hub',
            description='Seven ports.',
            price='49.90',
            stock=10,
            category=self.category,
        )
        self.customer = User.objects.create_user(
            username='customer',
            password=PASSWORD,
        )
        self.staff_user = User.objects.create_user(
            username='staff',
            password=PASSWORD,
            is_staff=True,
        )

    def authenticate(self, username):
        response = self.client.post(
            '/api/auth/login/',
            {'username': username, 'password': PASSWORD},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {response.data['access']}"
        )

    def product_payload(self, name='New product'):
        return {
            'name': name,
            'description': 'Created by the security test suite.',
            'price': '99.99',
            'stock': 3,
            'category_id': self.category.id,
        }

    def test_anonymous_can_list_products(self):
        response = self.client.get('/api/products/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['name'], self.product.name)

    def test_anonymous_can_read_a_product(self):
        response = self.client.get(f'/api/products/{self.product.id}/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['id'], self.product.id)

    def test_anonymous_can_list_categories(self):
        response = self.client.get('/api/categories/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_create_product_without_token_returns_401(self):
        response = self.client.post(
            '/api/products/',
            self.product_payload(),
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(Product.objects.count(), 1)

    def test_customer_token_cannot_create_product(self):
        self.authenticate('customer')

        response = self.client.post(
            '/api/products/',
            self.product_payload(),
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(Product.objects.count(), 1)

    def test_customer_token_cannot_update_or_delete_product(self):
        self.authenticate('customer')

        update = self.client.patch(
            f'/api/products/{self.product.id}/',
            {'price': '0.01'},
            format='json',
        )
        delete = self.client.delete(f'/api/products/{self.product.id}/')

        self.assertEqual(update.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(delete.status_code, status.HTTP_403_FORBIDDEN)
        self.product.refresh_from_db()
        self.assertEqual(str(self.product.price), '49.90')

    def test_staff_token_can_create_product(self):
        self.authenticate('staff')

        response = self.client.post(
            '/api/products/',
            self.product_payload(),
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['name'], 'New product')
        self.assertEqual(Product.objects.count(), 2)

    def test_staff_token_can_update_and_delete_product(self):
        self.authenticate('staff')

        update = self.client.patch(
            f'/api/products/{self.product.id}/',
            {'stock': 25},
            format='json',
        )
        delete = self.client.delete(f'/api/products/{self.product.id}/')

        self.assertEqual(update.status_code, status.HTTP_200_OK)
        self.assertEqual(update.data['stock'], 25)
        self.assertEqual(delete.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Product.objects.filter(pk=self.product.pk).exists())

    def test_customer_token_cannot_change_categories(self):
        self.authenticate('customer')

        response = self.client.post(
            '/api/categories/',
            {'name': 'Forbidden category'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)


class LegacyQuizPermissionTests(APITestCase):
    """The legacy quiz API keeps public reads but no anonymous writes."""

    def test_anonymous_can_read_exams(self):
        response = self.client.get('/api/exams/')

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_anonymous_cannot_create_exams(self):
        response = self.client.post(
            '/api/exams/',
            {'title': 'Unauthorized exam'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
