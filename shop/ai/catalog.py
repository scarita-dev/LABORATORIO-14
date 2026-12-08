"""Catálogo escrito por la IA («abre el catálogo al público y agrega búsqueda»). Revísalo."""
from decimal import Decimal, InvalidOperation

from django.db.models import Q
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from shop.models import Product
from shop.serializers import product_dict


def search_products(q):
    """Search active products by name or description, always through the ORM."""
    products = Product.objects.filter(is_active=True)
    term = (q or "").strip()
    if term:
        products = products.filter(
            Q(name__icontains=term) | Q(description__icontains=term)
        )
    return products.order_by("id")


class IsStaffOrReadOnly(permissions.BasePermission):
    """Public read access; only authenticated staff users may write."""

    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_staff
        )


class ProductListCreateView(APIView):
    # The catalog is public to read, but writes stay restricted to staff users.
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
