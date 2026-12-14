from django.urls import path
from rest_framework.routers import DefaultRouter

from .activity_csv import activity_csv
from .cron import DailyActivityCronView
from .views import (
    ActivityStatsView,
    BankAccountViewSet,
    CategoryListView,
    EventView,
    FlagResolveView,
    PassView,
    ReviewViewSet,
    TransactionCategoryView,
    TransactionOwnTransferView,
)

router = DefaultRouter()
router.register("accounts", BankAccountViewSet, basename="account")
router.register("reviews", ReviewViewSet, basename="review")

urlpatterns = [
    path("flags/<uuid:pk>/resolve/", FlagResolveView.as_view(), name="flag-resolve"),
    path(
        "transactions/<uuid:pk>/",
        TransactionCategoryView.as_view(),
        name="transaction-category",
    ),
    path(
        "transactions/<uuid:pk>/own-transfer/",
        TransactionOwnTransferView.as_view(),
        name="transaction-own-transfer",
    ),
    path(
        "cron/daily-activity/",
        DailyActivityCronView.as_view(),
        name="cron-daily-activity",
    ),
    path("events/", EventView.as_view(), name="events"),
    path("pass/", PassView.as_view(), name="pass"),
    path("stats/activity/", ActivityStatsView.as_view(), name="stats-activity"),
    path("stats/activity.csv", activity_csv, name="stats-activity-csv"),
    path("categories/", CategoryListView.as_view(), name="categories"),
    *router.urls,
]
