from rest_framework.permissions import SAFE_METHODS, BasePermission


class IsAdminOrReadOnly(BasePermission):
    """Allow public reads while restricting writes to staff users.

    GET, HEAD and OPTIONS are open so anonymous visitors can browse the
    catalog. Creating, updating or deleting requires an authenticated staff
    account (``is_staff``), which rejects regular customers with HTTP 403.
    """

    message = 'Only staff users can modify this resource.'

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_staff
        )
