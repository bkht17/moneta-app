import { LuCheck, LuClock3 } from "react-icons/lu";
import { Link } from "react-router";
import { toast } from "sonner";

import Notice from "../components/ui/Notice";
import Spinner from "../components/ui/Spinner";
import { t, tRich, type MessageKey } from "../i18n";
import { firstError } from "../lib/api";
import { formatDate, formatKzt } from "../lib/format";
import { useCancelPass, usePass, useReservePass } from "../lib/queries";

const SEMESTER_MONTHS = 5;

const FREE: MessageKey[] = ["pass.free1", "pass.free2", "pass.free3", "pass.free4"];
const PASS: MessageKey[] = ["pass.plus1", "pass.plus2", "pass.plus3"];

/**
 * A13 TH-03 / LA-02: what the Semester Pass adds to the free overview, and a way to
 * reserve it before payment exists. Reserving records pass_reserved; nothing is charged.
 * The ticket is the page's one bold element; everything around it stays plain.
 */
export default function Pass() {
  const pass = usePass();
  const reserve = useReservePass();
  const cancel = useCancelPass();

  if (pass.isPending) return <Spinner />;
  if (pass.isError) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <h1 className="page-title">{t("pass.title")}</h1>
        <Notice tone="error">{t("pass.loadError")}</Notice>
        <button type="button" className="btn-secondary" onClick={() => void pass.refetch()}>
          {t("pass.retry")}
        </button>
      </div>
    );
  }

  const { reserved, reserved_at, price_kzt } = pass.data;
  const busy = reserve.isPending || cancel.isPending;

  const onReserve = () =>
    reserve.mutate(undefined, {
      onSuccess: () => toast.success(t("pass.reservedToast")),
      onError: (err) => toast.error(firstError(err)),
    });
  const onCancel = () =>
    cancel.mutate(undefined, {
      onSuccess: () => toast.success(t("pass.cancelledToast")),
      onError: (err) => toast.error(firstError(err)),
    });

  return (
    <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-14">
      <div className="lg:order-2">
        <h1 className="page-title">{t("pass.title")}</h1>
        <p className="mt-2 max-w-[52ch] text-[1.0625rem] text-muted">{t("pass.lead")}</p>
      </div>

      <Ticket price={price_kzt} reservedAt={reserved ? reserved_at : null} />

      <div className="space-y-8 lg:order-2 lg:col-start-2">
        <div className="grid gap-6 sm:grid-cols-2">
          <section aria-labelledby="free-title">
            <h2 id="free-title" className="section-title">
              {t("pass.freeTitle")}
            </h2>
            <p className="mb-3 text-[0.8125rem] text-muted">{t("pass.freeHint")}</p>
            <ul className="space-y-2.5">
              {FREE.map((key) => (
                <li key={key} className="flex gap-2.5 text-[0.9375rem]">
                  <LuCheck className="mt-1 shrink-0 text-ok" aria-hidden="true" />
                  {t(key)}
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="plus-title">
            <h2 id="plus-title" className="section-title">
              {t("pass.plusTitle")}
            </h2>
            <p className="mb-3 text-[0.8125rem] text-muted">{t("pass.plusHint")}</p>
            <ul className="space-y-2.5">
              {PASS.map((key) => (
                <li key={key} className="flex gap-2.5 text-[0.9375rem]">
                  <LuClock3 className="mt-1 shrink-0 text-warn" aria-hidden="true" />
                  {t(key)}
                </li>
              ))}
            </ul>
          </section>
        </div>

        {reserved ? (
          <div className="space-y-4">
            <Notice tone="ok">
              {tRich("pass.reservedText", { date: <b>{formatDate(reserved_at)}</b> })}
            </Notice>
            <button type="button" className="btn-secondary" disabled={busy} onClick={onCancel}>
              {cancel.isPending ? t("pass.cancelling") : t("pass.cancel")}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <button type="button" className="btn-primary sm:w-auto" disabled={busy} onClick={onReserve}>
              {reserve.isPending ? t("pass.reserving") : t("pass.reserve")}
            </button>
            <p className="max-w-[56ch] text-[0.8125rem] text-muted">{t("pass.reserveNote")}</p>
          </div>
        )}

        <p className="text-[0.875rem]">
          <Link className="link" to="/faq">
            {t("pass.faqLink")}
          </Link>
        </p>
      </div>
    </div>
  );
}

/**
 * The Pass drawn as a semester ticket: price above the tear line, terms below. The two
 * notches are page-coloured circles on the tear line, so they follow it when the text
 * wraps or the browser text size grows.
 */
function Ticket({ price, reservedAt }: { price: number; reservedAt: string | null }) {
  const perMonth = Math.round(price / SEMESTER_MONTHS);

  return (
    <figure
      className="relative self-start overflow-hidden rounded-lg bg-night text-white lg:col-start-1 lg:row-span-2 lg:row-start-1"
      aria-label={t("pass.ticketLabel", { price: formatKzt(price) })}
    >
      <div className="px-7 pt-6 pb-6">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[0.9375rem] font-medium text-white/75">{t("pass.ticketName")}</p>
          {reservedAt && (
            <p className="chip shrink-0 -rotate-3 bg-sun font-semibold text-night">{t("pass.stamp")}</p>
          )}
        </div>
        <p className="num mt-3 font-display text-[3rem] leading-none font-bold tracking-[-0.02em]">
          {formatKzt(price)}
        </p>
        <p className="mt-1.5 text-[0.9375rem] text-white/70">{t("pass.perSemester", { months: SEMESTER_MONTHS })}</p>
      </div>

      <div className="relative mx-5" aria-hidden="true">
        <div className="border-t-2 border-dashed border-white/20" />
        <span className="absolute top-0 -left-8 h-6 w-6 -translate-y-1/2 rounded-full bg-canvas" />
        <span className="absolute top-0 -right-8 h-6 w-6 -translate-y-1/2 rounded-full bg-canvas" />
      </div>

      <dl className="grid grid-cols-2 gap-4 px-7 pt-5 pb-7 text-[0.875rem]">
        <div>
          <dt className="text-white/60">{t("pass.monthLabel")}</dt>
          <dd className="num mt-0.5 font-semibold">{formatKzt(perMonth)}</dd>
        </div>
        <div>
          <dt className="text-white/60">{t("pass.renewLabel")}</dt>
          <dd className="mt-0.5 font-semibold">{t("pass.renewValue")}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-white/60">{t("pass.paymentLabel")}</dt>
          <dd className="mt-0.5 font-semibold">{reservedAt ? t("pass.paymentReserved") : t("pass.paymentValue")}</dd>
        </div>
      </dl>
    </figure>
  );
}
