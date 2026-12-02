import { Link } from "react-router";

import { formatRelativeTime } from "../../lib/news";
import { useNews } from "../../lib/queries";
import NewsRow, { type NewsPlacement } from "./NewsRow";

const SHOWN = 3;

export const NEWS_NOTE = "Headlines from public news sources. Not financial advice.";

/**
 * A few of today's finance headlines on a page where the student works, so news like
 * "gold is rising" is noticed. Deliberately quiet: a plain card at the end of the page.
 */
export default function NewsCard({ placement }: { placement: Exclude<NewsPlacement, "news"> }) {
  const news = useNews();
  const items = news.data?.items.slice(0, SHOWN) ?? [];
  const unavailable = news.isError || news.data?.available === false;

  return (
    <section className="card" aria-labelledby={`news-${placement}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`news-${placement}`} className="text-[0.9375rem] font-semibold">
            Finance headlines
          </h2>
          <p className="text-[0.8125rem] text-muted">
            Kazakhstan
            {news.data?.available && ` · updated ${formatRelativeTime(news.data.fetched_at)}`}
          </p>
        </div>
        <Link to="/news" className="card-btn shrink-0">
          All news
        </Link>
      </div>

      {news.isPending ? (
        <div className="mt-3 space-y-4 py-1" aria-busy="true">
          <span className="sr-only" role="status">
            Loading headlines
          </span>
          {Array.from({ length: SHOWN }, (_, i) => (
            <div key={i} className="space-y-2 px-2 motion-safe:animate-pulse" aria-hidden="true">
              <div className="h-3.5 w-11/12 rounded bg-surface-3" />
              <div className="h-3 w-1/3 rounded bg-surface-2" />
            </div>
          ))}
        </div>
      ) : unavailable ? (
        <p className="mt-3 text-sm text-muted">News is unavailable right now. Check back in a few minutes.</p>
      ) : items.length ? (
        <ul className="-mx-2 mt-1 divide-y divide-line">
          {items.map((item) => (
            <li key={item.id}>
              <NewsRow item={item} placement={placement} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted">No finance headlines in the last two days.</p>
      )}

      <p className="mt-2 text-xs text-faint">{NEWS_NOTE}</p>
    </section>
  );
}
