import { useState } from "react";
import { LuNewspaper } from "react-icons/lu";

import { NEWS_NOTE } from "../components/cards/NewsCard";
import NewsRow from "../components/cards/NewsRow";
import Notice from "../components/ui/Notice";
import Spinner from "../components/ui/Spinner";
import { NEWS_TOPIC_LABELS, formatRelativeTime, groupByDay, newsTopic, topicsIn, type NewsTopic } from "../lib/news";
import { useNews } from "../lib/queries";

/** Today's finance headlines for Kazakhstan, from public news sources. */
export default function News() {
  const news = useNews();
  const [topic, setTopic] = useState<NewsTopic | null>(null);

  const items = news.data?.items ?? [];
  const topics = topicsIn(items);
  // A topic that is gone after a refresh shows everything again.
  const active = topic && topics.includes(topic) ? topic : null;
  const shown = active ? items.filter((i) => newsTopic(i.title) === active) : items;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="page-title">News</h1>
        <p className="mt-1 max-w-[65ch] text-sm text-muted">
          Finance headlines for Kazakhstan: the tenge, the base rate, inflation, gold, deposits and prices. {NEWS_NOTE}
        </p>
      </div>

      {news.isPending ? (
        <Spinner label="Loading headlines" />
      ) : news.isError || !news.data.available ? (
        <Notice>
          <p>
            News is unavailable right now: the news source didn't answer. Your budget and reviews aren't affected.
          </p>
          <button
            type="button"
            className="card-btn mt-3"
            disabled={news.isFetching}
            onClick={() => news.refetch()}
          >
            {news.isFetching ? "Trying…" : "Try again"}
          </button>
        </Notice>
      ) : !items.length ? (
        <section className="card flex flex-col items-center gap-2 py-12 text-center">
          <LuNewspaper className="text-2xl text-faint" aria-hidden="true" />
          <p className="font-medium">No finance headlines in the last two days</p>
          <p className="text-sm text-muted">New headlines are checked about every 30 minutes. Come back later.</p>
        </section>
      ) : (
        <>
          {topics.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by topic">
              {[null, ...topics].map((t) => (
                <button
                  key={t ?? "all"}
                  type="button"
                  aria-pressed={active === t}
                  onClick={() => setTopic(t)}
                  className={`card-btn ${active === t ? "bg-primary-soft text-primary ring-primary/25 hover:bg-primary-soft" : ""}`}
                >
                  {t ? NEWS_TOPIC_LABELS[t] : "All"}
                </button>
              ))}
            </div>
          )}

          <section className="card space-y-4 py-3 sm:py-4" aria-label="Headlines">
            {groupByDay(shown).map((group) => (
              <div key={group.day}>
                <h2 className="pt-2 text-[0.8125rem] font-semibold text-muted">{group.day}</h2>
                <ul className="-mx-2 divide-y divide-line">
                  {group.items.map((item) => (
                    <li key={item.id}>
                      <NewsRow item={item} placement="news" />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>

          <p className="text-[0.8125rem] text-muted">
            Updated {formatRelativeTime(news.data.fetched_at)}. Headlines are in Russian and open on the publisher's
            site in a new tab.
          </p>
        </>
      )}
    </div>
  );
}
