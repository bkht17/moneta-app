import { useState } from "react";
import { LuNewspaper } from "react-icons/lu";

import NewsPictureCard from "../components/cards/NewsPictureCard";
import NewsRow from "../components/cards/NewsRow";
import Notice from "../components/ui/Notice";
import Spinner from "../components/ui/Spinner";
import { t } from "../i18n";
import {
  formatRelativeTime,
  groupByDay,
  newsDayLabel,
  newsTopic,
  newsTopicLabel,
  topicsIn,
  withoutRepeats,
  type NewsTopic,
} from "../lib/news";
import { useFeaturedNews, useNews } from "../lib/queries";

/** Today's finance headlines for Kazakhstan, from public news sources. */
export default function News() {
  const news = useNews();
  const featured = useFeaturedNews();
  const pictures = featured.data?.available ? featured.data.items.slice(0, 3) : [];
  const [topic, setTopic] = useState<NewsTopic | null>(null);

  // One headline per story, and none that a picture card above already shows.
  const items = withoutRepeats(news.data?.items ?? [], pictures);
  const topics = topicsIn(items);
  // A topic that is gone after a refresh shows everything again.
  const active = topic && topics.includes(topic) ? topic : null;
  const shown = active ? items.filter((i) => newsTopic(i.title) === active) : items;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="page-title">{t("news.title")}</h1>

      {pictures.length > 0 && (
        // Phones: a row to swipe through; wider screens: three columns.
        <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
          {pictures.map((item) => (
            <li key={item.id} className="w-[78%] shrink-0 snap-start md:w-auto">
              <NewsPictureCard item={item} />
            </li>
          ))}
        </ul>
      )}

      {news.isPending ? (
        <Spinner label={t("news.loading")} />
      ) : news.isError || !news.data.available ? (
        <Notice>
          <p>
            {t("news.unavailable")}
          </p>
          <button
            type="button"
            className="card-btn mt-3"
            disabled={news.isFetching}
            onClick={() => news.refetch()}
          >
            {news.isFetching ? t("news.trying") : t("news.tryAgain")}
          </button>
        </Notice>
      ) : !items.length ? (
        <section className="card flex flex-col items-center gap-2 py-12 text-center">
          <LuNewspaper className="text-2xl text-faint" aria-hidden="true" />
          <p className="font-medium">{t("news.emptyTitle")}</p>
          <p className="text-sm text-muted">{t("news.emptyText")}</p>
        </section>
      ) : (
        <>
          {topics.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("news.filterLabel")}>
              {[null, ...topics].map((topicOption) => (
                <button
                  key={topicOption ?? "all"}
                  type="button"
                  aria-pressed={active === topicOption}
                  onClick={() => setTopic(topicOption)}
                  className={`card-btn ${active === topicOption ? "bg-primary-soft text-primary ring-primary/25 hover:bg-primary-soft" : ""}`}
                >
                  {topicOption ? newsTopicLabel(topicOption) : t("news.filterAll")}
                </button>
              ))}
            </div>
          )}

          <section className="card space-y-4 py-3 sm:py-4" aria-label={t("news.headlines")}>
            {groupByDay(shown).map((group) => (
              <div key={group.day}>
                <h2 className="pt-2 text-[0.8125rem] font-semibold text-muted">{newsDayLabel(group.day)}</h2>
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

          <p className="text-xs text-faint">
            {t("news.updated", { when: formatRelativeTime(news.data.fetched_at) })}
          </p>
        </>
      )}
    </div>
  );
}
