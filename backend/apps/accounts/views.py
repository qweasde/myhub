from allauth.account.adapter import get_adapter
from django.core.exceptions import ValidationError as DjangoValidationError
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.generics import RetrieveAPIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from .serializers import MeSerializer, UsernameCheckSerializer


class MeView(RetrieveAPIView):
    serializer_class = MeSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user


class UsernameCheckThrottle(AnonRateThrottle):
    scope = "username_check"


class UsernameCheckView(APIView):
    """Is this username free? Same rules as sign-up (format, reserved names, taken)."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [UsernameCheckThrottle]

    @extend_schema(
        parameters=[OpenApiParameter("username", str, required=True)],
        responses=UsernameCheckSerializer,
    )
    def get(self, request):
        username = request.query_params.get("username", "").strip()
        available, reason = True, ""
        if not 3 <= len(username) <= 32:
            available, reason = False, "От 3 до 32 символов."
        else:
            try:
                get_adapter().clean_username(username)
            except DjangoValidationError as exc:
                available, reason = False, exc.messages[0]
        data = {"username": username.lower(), "available": available, "reason": reason}
        return Response(UsernameCheckSerializer(data).data)
