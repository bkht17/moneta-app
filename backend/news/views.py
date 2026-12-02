from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from .feed import MAX_ITEMS, get_headlines

DEFAULT_LIMIT = 10


class NewsItemSerializer(serializers.Serializer):
    id = serializers.CharField()
    title = serializers.CharField()
    source = serializers.CharField()
    published_at = serializers.DateTimeField(allow_null=True)
    url = serializers.URLField()


class NewsSerializer(serializers.Serializer):
    items = NewsItemSerializer(many=True)
    available = serializers.BooleanField()
    fetched_at = serializers.DateTimeField()


def _limit(value):
    try:
        return min(max(int(value), 1), MAX_ITEMS)
    except (TypeError, ValueError):
        return DEFAULT_LIMIT


class NewsView(APIView):
    """Finance headlines: title, source, time and link only. Not financial advice."""

    @extend_schema(
        parameters=[
            OpenApiParameter(
                "limit",
                OpenApiTypes.INT,
                description=f"Headlines to return, 1–{MAX_ITEMS} (default "
                f"{DEFAULT_LIMIT}).",
            )
        ],
        responses=NewsSerializer,
    )
    def get(self, request):
        news = get_headlines()
        limit = _limit(request.query_params.get("limit", DEFAULT_LIMIT))
        return Response({**news, "items": news["items"][:limit]})
