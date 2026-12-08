from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """Identity returned to the client after a successful login."""

    name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'first_name',
            'last_name',
            'name',
            'is_staff',
        ]
        read_only_fields = fields

    def get_name(self, obj):
        return obj.get_full_name() or obj.username


class UserTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Add private claims and the user profile to the token response.

    The response keeps the standard ``access`` / ``refresh`` pair so tools
    such as Postman or the SimpleJWT documentation remain valid, and adds the
    ``user`` object the React client needs to render the session.
    """

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['username'] = user.username
        token['is_staff'] = user.is_staff
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data['user'] = UserSerializer(self.user).data
        return data
