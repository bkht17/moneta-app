import re

from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from rest_framework_simplejwt.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from moneta_backend.i18n import tr

from .models import User


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "full_name",
            "pending_email",
            "date_joined",
            "is_staff",
        )
        read_only_fields = (
            "id",
            "email",
            "pending_email",
            "date_joined",
            "is_staff",
        )

    def validate_full_name(self, value):
        """A10-P06: a name is 1-150 characters once it is edited."""
        value = " ".join(value.split())
        if not value:
            raise serializers.ValidationError(tr("Enter your name."))
        return value


SOURCE_MAX = User._meta.get_field("signup_source").max_length


def clean_source(value):
    """A13 L5: keep a link tag such as "kbtu-chat" as letters, digits, "-" and "_".

    A malformed tag never blocks a sign-up: it is cleaned, and nothing usable becomes
    an empty source."""
    return re.sub(r"[^a-z0-9_-]+", "-", (value or "").strip().lower()).strip("-")[
        :SOURCE_MAX
    ]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    # The ?src= tag of the link the student opened first, kept by the frontend.
    source = serializers.CharField(
        write_only=True, required=False, allow_blank=True, max_length=200
    )

    class Meta:
        model = User
        fields = ("email", "full_name", "password", "source")

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError(
                tr("An account with this email already exists.")
            )
        return value

    def validate_password(self, value):
        password_validation.validate_password(value)
        return value

    def create(self, validated_data):
        source = clean_source(validated_data.pop("source", ""))
        return User.objects.create_user(signup_source=source, **validated_data)


class EmailChangeSerializer(serializers.Serializer):
    new_email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate_new_email(self, value):
        value = value.lower()
        user = self.context["request"].user
        if value == user.email:
            raise serializers.ValidationError(tr("This is already your email."))
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError(
                tr("An account with this email already exists.")
            )
        return value

    def validate_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError(tr("The password is not correct."))
        return value


class EmailConfirmSerializer(serializers.Serializer):
    token = serializers.CharField()


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)

    def validate_current_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError(
                tr("The current password is not correct.")
            )
        return value

    def validate(self, attrs):
        user = self.context["request"].user
        if attrs["new_password"] == attrs["current_password"]:
            raise serializers.ValidationError(
                {
                    "new_password": tr(
                        "Choose a password different from the current one."
                    )
                }
            )
        try:
            password_validation.validate_password(attrs["new_password"], user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": list(exc.messages)})
        return attrs


class RefreshSerializer(TokenRefreshSerializer):
    """Refresh that answers 401 when the token's user has been deleted.

    simplejwt 5.5.1 looks the user up with ``objects.get`` and lets
    ``User.DoesNotExist`` escape as a 500. That happens when "Delete my data" or
    ``seed_demo`` removes an account while a browser still holds its refresh token.
    The body matches what ``JWTAuthentication`` returns on every other endpoint
    for an access token whose user is gone.
    """

    def validate(self, attrs):
        try:
            return super().validate(attrs)
        except User.DoesNotExist as exc:
            raise AuthenticationFailed("User not found", code="user_not_found") from exc


def tokens_for(user):
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True)
