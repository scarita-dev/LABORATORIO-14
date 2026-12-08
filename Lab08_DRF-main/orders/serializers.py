from decimal import Decimal

from django.db import transaction
from django.db.models import F
from rest_framework import serializers, status
from rest_framework.exceptions import APIException

from catalog.models import Product

from .models import Order, OrderItem


class InsufficientStock(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = 'There is not enough stock to confirm the order.'
    default_code = 'insufficient_stock'


class OrderItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_image = serializers.SerializerMethodField()
    subtotal = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            'id',
            'product',
            'product_name',
            'product_image',
            'quantity',
            'unit_price',
            'subtotal',
        ]

    def get_product_image(self, obj):
        if not obj.product.image:
            return None
        request = self.context.get('request')
        url = obj.product.image.url
        return request.build_absolute_uri(url) if request else url

    def get_subtotal(self, obj):
        return f'{obj.unit_price * obj.quantity:.2f}'


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    status_display = serializers.CharField(
        source='get_status_display',
        read_only=True,
    )
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            'id',
            'status',
            'status_display',
            'created_at',
            'total',
            'item_count',
            'items',
        ]
        read_only_fields = fields

    def get_item_count(self, obj):
        return sum(item.quantity for item in obj.items.all())


class OrderLineInputSerializer(serializers.Serializer):
    product_id = serializers.IntegerField(min_value=1)
    quantity = serializers.IntegerField(min_value=1)


class OrderCreateSerializer(serializers.Serializer):
    """The client sends product ids and quantities, never prices or totals.

    Only ``items`` is declared, so any extra key such as ``total``,
    ``unit_price``, ``status`` or ``user`` is silently discarded by DRF
    before validation. The real total is recomputed inside ``create`` from
    the current ``Product.price`` values in the database.
    """

    items = OrderLineInputSerializer(many=True, allow_empty=False)

    def validate(self, attrs):
        # Explicit reminder: ownership, status and money are server-managed.
        return attrs

    def validate_items(self, value):
        merged = {}
        for line in value:
            product_id = line['product_id']
            merged[product_id] = merged.get(product_id, 0) + line['quantity']
        return [
            {'product_id': product_id, 'quantity': quantity}
            for product_id, quantity in merged.items()
        ]

    def create(self, validated_data):
        user = self.context['request'].user
        lines = validated_data['items']

        with transaction.atomic():
            product_ids = [line['product_id'] for line in lines]
            products = {
                product.id: product
                for product in Product.objects.select_for_update().filter(
                    id__in=product_ids
                )
            }

            missing_ids = [
                product_id
                for product_id in product_ids
                if product_id not in products
            ]
            if missing_ids:
                raise serializers.ValidationError(
                    {
                        'items': (
                            'Unknown product id(s): '
                            f'{", ".join(str(item) for item in missing_ids)}.'
                        )
                    }
                )

            order = Order.objects.create(user=user, total=Decimal('0.00'))
            total = Decimal('0.00')

            for line in lines:
                product = products[line['product_id']]
                quantity = line['quantity']

                # Conditional update: the database only decrements when the
                # requested units are still available. A second request for the
                # last unit updates zero rows and never leaves negative stock.
                updated = Product.objects.filter(
                    pk=product.pk,
                    stock__gte=quantity,
                ).update(stock=F('stock') - quantity)

                if not updated:
                    available = Product.objects.values_list(
                        'stock', flat=True
                    ).get(pk=product.pk)
                    raise InsufficientStock(
                        {
                            'detail': (
                                f'Only {available} unit(s) of '
                                f'"{product.name}" left in stock.'
                            ),
                            'product_id': product.pk,
                            'available': available,
                        }
                    )

                OrderItem.objects.create(
                    order=order,
                    product=product,
                    quantity=quantity,
                    unit_price=product.price,
                )
                total += product.price * quantity

            order.total = total
            order.save(update_fields=['total'])

        return order
