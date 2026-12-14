import logging
import time

from django.conf import settings
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from moneta_backend.i18n import tr

from .models import (
    AnalyticsEvent,
    BankAccount,
    PassReservation,
    Review,
    ReviewFlag,
    Transaction,
)
from .parsers import StatementError, parse_pdf
from .serializers import (
    BankAccountSerializer,
    CategorySerializer,
    EventSerializer,
    FlagSerializer,
    OwnTransferSerializer,
    ResolveSerializer,
    ReviewSerializer,
    StatementImportSerializer,
    SubmitSerializer,
    UploadSerializer,
)
from .services import activity, events, intake
from .services.categories import CATEGORIES
from .services.ingest import import_statement
from .services.overview import build_overview
from .services.own_transfers import OwnTransferError, ReviewNotComplete
from .services.own_transfers import complete_review_for, set_own_transfer, toggle_for
from .services.reconcile import InvalidResolution, open_flags, resolve

logger = logging.getLogger(__name__)


def error(code, message, http_status=status.HTTP_400_BAD_REQUEST, **extra):
    return Response(
        {"errors": [{"code": code, "message": message, **extra}]}, http_status
    )


class BankAccountViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = BankAccountSerializer
    queryset = BankAccount.objects.none()  # typing for the schema; real one below
    lookup_value_converter = "uuid"

    def get_queryset(self):
        return self.request.user.accounts.all()

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class ReviewViewSet(viewsets.ModelViewSet):
    serializer_class = ReviewSerializer
    queryset = Review.objects.none()  # typing for the schema; real one below
    lookup_value_converter = "uuid"

    def get_queryset(self):
        reviews = self.request.user.reviews.prefetch_related("accounts")
        # ?status=complete lists finished reviews only; ?status=draft,needs_confirmation
        # lists the unfinished ones.
        statuses = [
            s for s in self.request.query_params.get("status", "").split(",") if s
        ]
        if statuses and self.action == "list":
            reviews = reviews.filter(status__in=statuses)
        return reviews

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=["get"])
    def coverage(self, request, pk=None):
        review = self.get_object()
        result = intake.evaluate_coverage(review)
        return Response(
            {
                "cutoff": result.cutoff,
                "errors": result.errors,
                "accounts": [
                    {
                        "id": str(c.account.id),
                        "label": c.account.label,
                        "bank": c.account.bank,
                        "covered_until": c.covered_until,
                        "starts_late_on": c.starts_late_on,
                        "gap_after": c.gap_after,
                        "statements": StatementImportSerializer(
                            c.statements, many=True
                        ).data,
                    }
                    for c in result.coverages
                ],
            }
        )

    @action(
        detail=True,
        methods=["post"],
        parser_classes=[MultiPartParser, FormParser],
    )
    def statements(self, request, pk=None):
        """Upload one PDF statement. It is parsed in memory and then discarded."""
        review = self.get_object()
        if review.status != Review.Status.DRAFT:
            return error(
                "review_locked", tr("Start a new review to add newer statements.")
            )
        if not request.FILES.get("file"):
            return error(
                "file_missing",
                tr(
                    "Choose a PDF statement up to {mb} MB.",
                    mb=settings.STATEMENT_MAX_BYTES // 2**20,
                ),
            )
        serializer = UploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        account = review.accounts.filter(
            pk=serializer.validated_data["account"]
        ).first()
        if account is None:
            return error(
                "unknown_account", tr("Declare this account in the review first.")
            )
        upload = serializer.validated_data["file"]
        started = time.perf_counter()
        try:
            parsed = parse_pdf(upload)
            statement = import_statement(account, parsed, upload.name, review=review)
        except StatementError as exc:
            logger.info("statement rejected: %s (%s)", exc.code, account.bank)
            events.statement_rejected(review, account, exc.code)
            return error(exc.code, str(exc), account=str(account.id))
        finally:
            upload.close()
        # NFR2 evidence: processing time per statement, without any statement content.
        ms = (time.perf_counter() - started) * 1000
        logger.info(
            "statement processed: bank=%s layout=%s rows=%d ms=%d",
            account.bank,
            statement.layout,
            statement.row_count,
            ms,
        )
        events.statement_imported(review, statement, ms)
        activity.record(request.user)
        return Response(
            StatementImportSerializer(statement).data, status=status.HTTP_201_CREATED
        )

    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        review = self.get_object()
        if review.status != Review.Status.DRAFT:
            return error("review_locked", tr("This review is already calculated."))
        data = SubmitSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        errors = intake.submit(
            review,
            data.validated_data.get("cash_kzt"),
            data.validated_data.get("later_cash_kzt"),
            data.validated_data.get("later_cash_until"),
        )
        if errors:
            return Response({"errors": errors}, status=status.HTTP_400_BAD_REQUEST)
        review.refresh_from_db()
        return Response(ReviewSerializer(review, context={"request": request}).data)

    @action(detail=True, methods=["post"])
    def reopen(self, request, pk=None):
        """Back to draft to add a statement or fix cash. Answers already given stay."""
        review = self.get_object()
        review.status = Review.Status.DRAFT
        review.intake_completed_at = None
        review.completed_at = None
        review.save(update_fields=["status", "intake_completed_at", "completed_at"])
        review.flags.filter(resolved_at__isnull=True).delete()
        return Response(ReviewSerializer(review, context={"request": request}).data)

    @action(detail=True, methods=["get"])
    def flags(self, request, pk=None):
        review = self.get_object()
        return Response(FlagSerializer(open_flags(review), many=True).data)

    @action(detail=True, methods=["get"])
    def overview(self, request, pk=None):
        review = self.get_object()
        if review.status == Review.Status.DRAFT:
            return error(
                "intake_incomplete",
                tr("Finish adding statements and cash first."),
                status.HTTP_409_CONFLICT,
            )
        if review.status == Review.Status.NEEDS_CONFIRMATION:
            return error(
                "unresolved_flags",
                tr("Answer the flagged items before the total is shown."),
                status.HTTP_409_CONFLICT,
                count=review.flags.filter(resolved_at__isnull=True).count(),
            )
        data = build_overview(review)
        # Only the first opening counts as a completed review (A10-P04). The update is
        # conditional, so two tabs opening at once still log one event.
        first_open = Review.objects.filter(
            pk=review.pk, overview_opened_at__isnull=True
        ).update(overview_opened_at=timezone.now())
        if first_open:
            events.review_completed(review, data)
        return Response(data)


class FlagResolveView(APIView):
    @extend_schema(request=ResolveSerializer, responses=OpenApiTypes.OBJECT)
    def post(self, request, pk):
        flag = get_object_or_404(ReviewFlag, pk=pk, review__user=request.user)
        data = ResolveSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            resolve(flag, data.validated_data["resolution"])
        except InvalidResolution as exc:
            return error("invalid_resolution", str(exc))
        flag.review.refresh_from_db()
        return Response(
            {
                "flag": FlagSerializer(flag).data,
                "review_status": flag.review.status,
            }
        )


class TransactionCategoryView(APIView):
    """Change a category. Category totals move; total spending does not (F2)."""

    @extend_schema(request=CategorySerializer, responses=CategorySerializer)
    def patch(self, request, pk):
        tx = get_object_or_404(Transaction, pk=pk, account__user=request.user)
        serializer = CategorySerializer(tx, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save(category_set_by_user=True)
        return Response(serializer.data)


class TransactionOwnTransferView(APIView):
    """A10-P01: mark a transfer as the student's own money, or undo the mark.

    Used when the other account is not in the review, so no pair can be found."""

    @extend_schema(request=OwnTransferSerializer, responses=OpenApiTypes.OBJECT)
    def post(self, request, pk):
        tx = get_object_or_404(
            Transaction.objects.select_related("account__user"),
            pk=pk,
            account__user=request.user,
        )
        data = OwnTransferSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            set_own_transfer(tx, data.validated_data["own"])
        except ReviewNotComplete as exc:
            return error(exc.code, str(exc), status.HTTP_409_CONFLICT)
        except OwnTransferError as exc:
            return error(exc.code, str(exc))
        events.own_transfer_marked(
            tx, complete_review_for(tx), data.validated_data["own"]
        )
        return Response(
            {
                "id": str(tx.id),
                "kind": tx.kind,
                "category": tx.category,
                "own_transfer_toggle": toggle_for(tx),
            }
        )


class EventView(APIView):
    """A10-P04: product events from the frontend, e.g. category_detail_opened."""

    @extend_schema(request=EventSerializer, responses=OpenApiTypes.OBJECT)
    def post(self, request):
        data = EventSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        review = None
        if data.validated_data.get("review"):
            review = get_object_or_404(
                Review, pk=data.validated_data["review"], user=request.user
            )
        event = AnalyticsEvent.objects.create(
            user=request.user,
            review=review,
            name=data.validated_data["name"],
            properties=data.validated_data.get("properties") or {},
        )
        return Response({"id": str(event.id)}, status=status.HTTP_201_CREATED)


class CategoryListView(APIView):
    @extend_schema(responses={200: OpenApiTypes.STR})
    def get(self, request):
        return Response(CATEGORIES)


class PassView(APIView):
    """A13 TH-03/LA-02: the Semester Pass reservation of the current student.

    GET shows it, POST reserves (no payment, nothing renews), DELETE cancels."""

    def _body(self, reservation):
        return {
            "reserved": reservation is not None,
            "reserved_at": reservation.created_at if reservation else None,
            "price_kzt": PassReservation.PRICE_KZT,
        }

    def _current(self, request):
        return PassReservation.objects.filter(user=request.user).first()

    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, request):
        return Response(self._body(self._current(request)))

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    def post(self, request):
        reservation, created = PassReservation.objects.get_or_create(user=request.user)
        if created:
            events.pass_changed(request.user, reserved=True)
        return Response(
            self._body(reservation),
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    def delete(self, request):
        deleted, _ = PassReservation.objects.filter(user=request.user).delete()
        if deleted:
            events.pass_changed(request.user, reserved=False)
        return Response(self._body(None))


class ActivityStatsView(APIView):
    """DAU/MAU for the team's activity page. Staff only.

    ?days=N (7-180, default 60). Each day has dau_app (opened the app), dau_demo (only
    generated demo activity), dau, mau_app, mau (distinct users over 30 days) and
    signups."""

    permission_classes = [IsAdminUser]

    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, request):
        try:
            days = min(max(int(request.query_params.get("days", 60)), 7), 180)
        except ValueError:
            days = 60
        rows = activity.series(days)
        last = rows[-1]
        return Response(
            {
                "days": rows,
                "today": last,
                "stickiness": round(last["dau"] / last["mau"], 3) if last["mau"] else 0,
                "demo_accounts": len(activity.demo_emails()),
            }
        )
