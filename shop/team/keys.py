"""Team secrets (task 5a): the payment key is read from the environment only."""
import os

from django.core.exceptions import ImproperlyConfigured

PLACEHOLDER = "CHANGE-ME"


def payment_key():
    """Return PAYMENT_API_KEY, failing loudly when it is missing or still the placeholder."""
    key = (os.environ.get("PAYMENT_API_KEY") or "").strip()
    if not key or key == PLACEHOLDER:
        raise ImproperlyConfigured(
            "PAYMENT_API_KEY no está configurada: defina la variable de entorno "
            "con la clave real del proveedor de pagos."
        )
    return key
