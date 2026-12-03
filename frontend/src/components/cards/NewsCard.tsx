import { Link } from "react-router";

import { t } from "../../i18n";
import { formatRelativeTime, hasOtherLanguage } from "../../lib/news";
import { useFeaturedNews, useNews } from "../../lib/queries";
import NewsPictureCard from "./NewsPictureCard";
import NewsRow, { type NewsPlacement } from "./NewsRow";

const SHOWN = 3;

/**
 * A few of today's finance headlines on a page where the student works, so news like
 * "gold is rising" is noticed. At the top of the Overview, at the end of Learn.
 *
 * On the Overview they come with pictures; if the picture feed has nothing, the same
 * text rows as elsewhere are shown instead.
 */
export default function NewsCard({ placement }: { placement: Exclude<NewsPlacement, "news"> }) {
  const withPictures = placement === "overview";
  const featured = useFeaturedNews();
  const news = useNews();
  const pictures = withPictures && featured.data?.available ? featured.data.items.slice(0, SHOWN) : [];
  // Text rows are the fallback while pictures load or when there are none.
  const showPictures = pictures.length > 0;
  const waitingForPictures = withPictures && featured.isPending;
  const items = news.data?.items.slice(0, SHOWN) ?? [];
  const unavailable = news.isError || news.data?.available === false;
  const source = showPictures ? featured.data : news.data;

  return (
    // On the overview the picture cards stand on the page itself; elsewhere a quiet panel.
    <section className={withPictures ? "" : "card"} aria-labelledby={`news-${placement}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`news-${placement}`} className="section-title">
            {t("news.blockTitle")}
          </h2>
          <p className="text-[0.8125rem] text-muted">
            {t("news.region")}
            {source?.available && ` · ${t("news.updated", { when: formatRelativeTime(source.fetched_at) })}`}
          </p>
        </div>
        <Link to="/news" className="card-btn shrink-0">
          {t("news.all")}
        </Link>
      </div>

      {showPictures ? (
        // Phones: a row to swipe through; wider screens: three columns.
        <ul className="-mx-4 mt-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
          {pictures.map((item) => (
            <li key={item.id} className="w-[78%] shrink-0 snap-start md:w-auto">
              <NewsPictureCard item={item} />
            </li>
          ))}
        </ul>
      ) : waitingForPictures ? (
        <div className="mt-4 grid gap-4 md:grid-cols-3" aria-busy="true">
          <span className="sr-only" role="status">
            {t("news.loading")}
          </span>
          {Array.from({ length: SHOWN }, (_, i) => (
            <div key={i} className={`space-y-2 motion-safe:animate-pulse ${i > 0 ? "max-md:hidden" : ""}`} aria-hidden="true">
              <div className="aspect-video rounded-md bg-surface-2" />
              <div className="h-3 w-1/3 rounded bg-surface-2" />
              <div className="h-3.5 w-11/12 rounded bg-surface-3" />
            </div>
          ))}
        </div>
      ) : news.isPending ? (
        <div className="mt-3 space-y-4 py-1" aria-busy="true">
          <span className="sr-only" role="status">
            {t("news.loading")}
          </span>
          {Array.from({ length: SHOWN }, (_, i) => (
            <div key={i} className="space-y-2 px-2 motion-safe:animate-pulse" aria-hidden="true">
              <div className="h-3.5 w-11/12 rounded bg-surface-3" />
              <div className="h-3 w-1/3 rounded bg-surface-2" />
            </div>
          ))}
        </div>
      ) : unavailable ? (
        <p className="mt-3 text-sm text-muted">{t("news.unavailableShort")}</p>
      ) : items.length ? (
        <ul className="-mx-2 mt-1 divide-y divide-line">
          {items.map((item) => (
            <li key={item.id}>
              <NewsRow item={item} placement={placement} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted">{t("news.emptyShort")}</p>
      )}

      <p className="mt-2 text-xs text-muted">
        {source && hasOtherLanguage(showPictures ? pictures : items, source.lang) && `${t("news.mixed")} `}
        {t("news.note")}
      </p>
    </section>
  );
}
