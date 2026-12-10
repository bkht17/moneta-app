from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from django.utils import translation

from .feed import (
    MAX_FEATURED,
    LIST_MAX,
    MAX_ITEMS,
    get_featured,
    get_headlines,
    get_yahoo_headlines,
    news_language,
)

DEFAULT_LIMIT = 10


class NewsItemSerializer(serializers.Serializer):
    id = serializers.CharField()
    title = serializers.CharField()
    source = serializers.CharField()
    published_at = serializers.DateTimeField(allow_null=True)
    url = serializers.URLField()
    lang = serializers.ChoiceField(
        ["en", "kk", "ru"], help_text="Language the headline is written in."
    )
    image = serializers.URLField(
        allow_null=True,
        required=False,
        help_text="Small preview, or null when there is none.",
    )


class YahooItemSerializer(NewsItemSerializer):
    image = serializers.URLField(
        allow_null=True,
        help_text="Preview on s.yimg.com, 140x140; null when there is none.",
    )


class YahooNewsSerializer(serializers.Serializer):
    items = YahooItemSerializer(many=True)
    available = serializers.BooleanField()
    fetched_at = serializers.DateTimeField()
    lang = serializers.ChoiceField(["en"])


class NewsSerializer(serializers.Serializer):
    items = NewsItemSerializer(many=True)
    available = serializers.BooleanField()
    fetched_at = serializers.DateTimeField()
    lang = serializers.ChoiceField(
        ["en", "kk", "ru"], help_text="The app language the news was picked for."
    )


class FeaturedItemSerializer(NewsItemSerializer):
    published_at = serializers.DateTimeField()
    summary = serializers.CharField(allow_blank=True)
    image = serializers.URLField(help_text="Thumbnail on www.bing.com, 640x360.")


class FeaturedSerializer(NewsSerializer):
    items = FeaturedItemSerializer(many=True)


def _lang(request):
    # LocaleMiddleware has picked the language from Accept-Language, which the frontend
    # sets to the language chosen in MONETA.
    return news_language(translation.get_language())


def _limit(value, default=DEFAULT_LIMIT, most=MAX_ITEMS):
    try:
        return min(max(int(value), 1), most)
    except (TypeError, ValueError):
        return default


class NewsView(APIView):
    """Finance headlines: title, source, time and link only. Not financial advice."""

    @extend_schema(
        parameters=[
            OpenApiParameter(
                "limit",
                OpenApiTypes.INT,
                description=f"Headlines to return, 1–{LIST_MAX} (default "
                f"{DEFAULT_LIMIT}).",
            )
        ],
        responses=NewsSerializer,
    )
    def get(self, request):
        news = get_headlines(_lang(request))
        limit = _limit(request.query_params.get("limit", DEFAULT_LIMIT), most=LIST_MAX)
        return Response({**news, "items": news["items"][:limit]})


FEATURED_DEFAULT_LIMIT = 3


class FeaturedNewsView(APIView):
    """A few recent finance headlines with a picture and a one-line summary, for the
    Overview. Not financial advice."""

    @extend_schema(
        parameters=[
            OpenApiParameter(
                "limit",
                OpenApiTypes.INT,
                description=f"Headlines to return, 1–{MAX_FEATURED} (default "
                f"{FEATURED_DEFAULT_LIMIT}).",
            )
        ],
        responses=FeaturedSerializer,
    )
    def get(self, request):
        news = get_featured(_lang(request))
        limit = _limit(
            request.query_params.get("limit", FEATURED_DEFAULT_LIMIT),
            FEATURED_DEFAULT_LIMIT,
            MAX_FEATURED,
        )
        return Response({**news, "items": news["items"][:limit]})


class YahooNewsView(APIView):
    """Market headlines from Yahoo Finance, in English. Not financial advice."""

    @extend_schema(
        parameters=[
            OpenApiParameter(
                "limit",
                OpenApiTypes.INT,
                description=f"Headlines to return, 1–{MAX_ITEMS} (default "
                f"{DEFAULT_LIMIT}).",
            )
        ],
        responses=YahooNewsSerializer,
    )
    def get(self, request):
        news = get_yahoo_headlines()
        limit = _limit(request.query_params.get("limit", DEFAULT_LIMIT))
        return Response({**news, "items": news["items"][:limit]})
