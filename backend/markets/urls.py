from django.urls import path

from .views import HistoryView, MarketsView

urlpatterns = [
    path("", MarketsView.as_view(), name="markets"),
    path("<slug:instrument>/history/", HistoryView.as_view(), name="markets-history"),
]
