from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import UserSerializer, UserTokenObtainPairSerializer


class LoginView(TokenObtainPairView):
    """Issue an access/refresh JWT pair plus the authenticated identity."""

    serializer_class = UserTokenObtainPairSerializer


class MeView(APIView):
    """Return the identity behind the bearer token."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class LogoutView(APIView):
    """Revoke the refresh token that belongs to the current session.

    Access tokens are short lived and cannot be revoked individually, but the
    refresh token is added to the blacklist so the session cannot be renewed.
    """

    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get('refresh')
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                if str(token['user_id']) == str(request.user.pk):
                    token.blacklist()
            except TokenError:
                # Expired, malformed or already blacklisted: nothing to do.
                pass
        return Response(status=status.HTTP_204_NO_CONTENT)
