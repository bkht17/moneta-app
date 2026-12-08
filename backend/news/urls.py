from django.urls import path

from .views import FeaturedNewsView, NewsView, YahooNewsView

urlpatterns = [
    path("", NewsView.as_view(), name="news"),
    path("featured/", FeaturedNewsView.as_view(), name="news-featured"),
    path("yahoo/", YahooNewsView.as_view(), name="news-yahoo"),
]
