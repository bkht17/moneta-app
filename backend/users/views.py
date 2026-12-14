from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from ledger.services import activity

from . import email_change, password_reset
from .serializers import (
    EmailChangeSerializer,
    EmailConfirmSerializer,
    PasswordChangeSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    UserSerializer,
    tokens_for,
)


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = (permissions.AllowAny,)
    authentication_classes = ()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            {"user": UserSerializer(user).data, **tokens_for(user)},
            status=status.HTTP_201_CREATED,
        )


class MeView(generics.RetrieveUpdateDestroyAPIView):
    """GET/PATCH the current user. DELETE is "Delete my data" (NFR1): the account and
    every account label, statement record, transaction and review cascade away."""

    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user

    def retrieve(self, request, *args, **kwargs):
        # The frontend asks for the user on every load: that counts as a visit (DAU).
        activity.record(request.user)
        return super().retrieve(request, *args, **kwargs)


class EmailChangeView(APIView):
    """A10-P07: ask to change the login email. Needs the current password; the new
    address must be confirmed from the link sent to it."""

    @extend_schema(request=EmailChangeSerializer, responses=OpenApiTypes.OBJECT)
    def post(self, request):
        data = EmailChangeSerializer(data=request.data, context={"request": request})
        data.is_valid(raise_exception=True)
        new_email = data.validated_data["new_email"]
        email_change.request_change(request.user, new_email)
        return Response({"pending_email": new_email}, status=status.HTTP_202_ACCEPTED)


class EmailConfirmView(APIView):
    """A10-P07: apply the change from the emailed link. The signed token identifies
    the user, so the link works even when the student is logged out."""

    permission_classes = (permissions.AllowAny,)
    authentication_classes = ()

    @extend_schema(request=EmailConfirmSerializer, responses=UserSerializer)
    def post(self, request):
        data = EmailConfirmSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            user = email_change.confirm_change(data.validated_data["token"])
        except email_change.EmailChangeError as exc:
            return Response(
                {"errors": [{"code": exc.code, "message": str(exc)}]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(UserSerializer(user).data)


class PasswordChangeView(APIView):
    """A10-P08: change the password with the current one and get fresh tokens."""

    @extend_schema(request=PasswordChangeSerializer, responses=OpenApiTypes.OBJECT)
    def post(self, request):
        data = PasswordChangeSerializer(data=request.data, context={"request": request})
        data.is_valid(raise_exception=True)
        user = request.user
        user.set_password(data.validated_data["new_password"])
        user.save(update_fields=["password"])
        return Response(tokens_for(user))


class PasswordResetRequestView(APIView):
    """Ask for a reset link. Always answers the same way, so it cannot show which
    emails have an account."""

    permission_classes = (permissions.AllowAny,)
    authentication_classes = ()

    @extend_schema(
        request=PasswordResetRequestSerializer, responses=OpenApiTypes.OBJECT
    )
    def post(self, request):
        data = PasswordResetRequestSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        password_reset.request_reset(data.validated_data["email"])
        return Response({"detail": "sent"}, status=status.HTTP_202_ACCEPTED)


class PasswordResetConfirmView(APIView):
    """Set a new password from the emailed link. Works signed out."""

    permission_classes = (permissions.AllowAny,)
    authentication_classes = ()

    @extend_schema(
        request=PasswordResetConfirmSerializer, responses=OpenApiTypes.OBJECT
    )
    def post(self, request):
        data = PasswordResetConfirmSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            password_reset.confirm_reset(
                data.validated_data["uid"],
                data.validated_data["token"],
                data.validated_data["new_password"],
            )
        except password_reset.PasswordResetError as exc:
            return Response(
                {"errors": [{"code": exc.code, "message": str(exc)}]},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({"detail": "changed"})
