from django.urls import path

from .views import FeaturedNewsView, NewsView

urlpatterns = [
    path("", NewsView.as_view(), name="news"),
    path("featured/", FeaturedNewsView.as_view(), name="news-featured"),
]
