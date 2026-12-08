"""Team orders (tasks 2 and 3): server-side pricing and owner-only access."""
from decimal import Decimal

from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from shop.models import Order, OrderItem, Product
from shop.serializers import order_dict

MAX_QUANTITY = 20


def _quantity_from(item):
    """Validate one client-provided quantity and return it as an int."""
    try:
        quantity = int(item.get("quantity"))
    except (TypeError, ValueError):
        raise ValidationError({"items": "quantity debe ser un entero"})
    if quantity < 1 or quantity > MAX_QUANTITY:
        raise ValidationError({"items": f"quantity debe estar entre 1 y {MAX_QUANTITY}"})
    return quantity


class OrderListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        orders = Order.objects.filter(owner=request.user).prefetch_related("items").order_by("id")
        return Response([order_dict(o) for o in orders])

    def post(self, request):
        """Create an order using only product ids and quantities from the client."""
        raw_items = request.data.get("items")
        if not isinstance(raw_items, list) or not raw_items:
            raise ValidationError({"items": "debe ser una lista no vacía"})

        with transaction.atomic():
            order = Order.objects.create(owner=request.user, total=Decimal("0"))
            total = Decimal("0")

            for item in raw_items:
                if not isinstance(item, dict):
                    raise ValidationError({"items": "cada ítem debe ser un objeto"})
                try:
                    product_id = int(item.get("product"))
                except (TypeError, ValueError):
                    raise ValidationError({"items": "product debe ser un id válido"})
                quantity = _quantity_from(item)

                # Lock the row so concurrent orders cannot over-sell the same stock.
                product = (
                    Product.objects.select_for_update()
                    .filter(pk=product_id, is_active=True)
                    .first()
                )
                if product is None:
                    raise ValidationError({"items": "producto inexistente o retirado"})
                if product.stock < quantity:
                    raise ValidationError({"items": f"sin stock suficiente de «{product.name}»"})

                # The client's price/total are ignored: the database price is authoritative.
                unit_price = product.price
                OrderItem.objects.create(
                    order=order,
                    product=product,
                    quantity=quantity,
                    unit_price=unit_price,
                )
                product.stock -= quantity
                product.save(update_fields=["stock"])
                total += unit_price * quantity

            order.total = total
            order.save(update_fields=["total"])

        return Response(order_dict(order), status=status.HTTP_201_CREATED)


class OrderDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        # Filter by owner first: another customer's order behaves as if it did not exist (404).
        order = get_object_or_404(
            Order.objects.filter(owner=request.user).prefetch_related("items"),
            pk=pk,
        )
        return Response(order_dict(order))
