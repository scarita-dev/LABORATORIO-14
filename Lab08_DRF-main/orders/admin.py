from django.contrib import admin

from .models import Order, OrderItem


class OrderItemInline(admin.TabularInline):
    """Order lines are edited inside the order form, as a single block."""

    model = OrderItem
    extra = 0
    autocomplete_fields = ('product',)
    readonly_fields = ('unit_price',)


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'user',
        'created_at',
        'status',
        'total',
        'line_count',
    )
    list_filter = ('status', 'created_at')
    search_fields = ('user__username', 'user__email', 'user__first_name')
    list_select_related = ('user',)
    readonly_fields = ('created_at', 'total')
    inlines = [OrderItemInline]

    @admin.display(description='Lines')
    def line_count(self, obj):
        return obj.items.count()


@admin.register(OrderItem)
class OrderItemAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'order',
        'product',
        'quantity',
        'unit_price',
        'subtotal',
    )
    list_filter = ('order__status',)
    search_fields = ('order__user__username', 'product__name')
    list_select_related = ('order', 'product')

    @admin.display(description='Subtotal')
    def subtotal(self, obj):
        return obj.subtotal
