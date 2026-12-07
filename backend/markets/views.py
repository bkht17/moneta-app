from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from moneta_backend.i18n import tr

from .yahoo import INSTRUMENTS, RANGES, get_history, get_overview


class InstrumentSerializer(serializers.Serializer):
    id = serializers.CharField(help_text="MONETA's name for it: usd, btc, kspi, spx…")
    symbol = serializers.CharField(help_text="Yahoo Finance ticker.")
    currency = serializers.CharField()
    price = serializers.FloatField()
    change = serializers.FloatField(allow_null=True)
    change_pct = serializers.FloatField(allow_null=True)
    price_kzt = serializers.FloatField(allow_null=True)
    index = serializers.BooleanField(help_text="An index, in points rather than money.")
    spark = serializers.ListField(child=serializers.FloatField())


class GroupSerializer(serializers.Serializer):
    id = serializers.ChoiceField(["fx", "crypto", "kz", "world"])
    items = InstrumentSerializer(many=True)


class MarketsSerializer(serializers.Serializer):
    usd_kzt = serializers.FloatField(allow_null=True)
    groups = GroupSerializer(many=True)
    available = serializers.BooleanField()
    fetched_at = serializers.DateTimeField()


class PointSerializer(serializers.Serializer):
    t = serializers.DateTimeField()
    close = serializers.FloatField()


class HistorySerializer(serializers.Serializer):
    id = serializers.CharField()
    range = serializers.CharField()
    currency = serializers.CharField(allow_blank=True)
    points = PointSerializer(many=True)
    available = serializers.BooleanField()
    fetched_at = serializers.DateTimeField()


class MarketsView(APIView):
    """Currencies against the tenge, crypto, Kazakh and world stocks from Yahoo Finance.
    Prices can be delayed. Not financial advice."""

    @extend_schema(responses=MarketsSerializer)
    def get(self, request):
        return Response(get_overview())


class HistoryView(APIView):
    """Closing prices of one instrument over a range, for its chart."""

    @extend_schema(
        parameters=[
            OpenApiParameter(
                "range", OpenApiTypes.STR, enum=list(RANGES), description="Default 1mo."
            )
        ],
        responses=HistorySerializer,
    )
    def get(self, request, instrument):
        if instrument not in INSTRUMENTS:
            raise NotFound(tr("Unknown instrument."))
        range_ = request.query_params.get("range", "1mo")
        if range_ not in RANGES:
            raise ValidationError({"range": tr("Choose one of the offered periods.")})
        return Response(get_history(instrument, range_))
