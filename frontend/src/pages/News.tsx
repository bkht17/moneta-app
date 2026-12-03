import { useState } from "react";
import { LuNewspaper } from "react-icons/lu";

import NewsRow from "../components/cards/NewsRow";
import Notice from "../components/ui/Notice";
import Spinner from "../components/ui/Spinner";
import { t } from "../i18n";
import {
  formatRelativeTime,
  groupByDay,
  hasOtherLanguage,
  newsDayLabel,
  newsTopic,
  newsTopicLabel,
  topicsIn,
  type NewsTopic,
} from "../lib/news";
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
        <h1 className="page-title">{t("news.title")}</h1>
        <p className="mt-1 max-w-[65ch] text-sm text-muted">
          {t("news.subtitle")} {t("news.note")}
        </p>
      </div>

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

          <p className="text-[0.8125rem] text-muted">
            {hasOtherLanguage(items, news.data.lang) && `${t("news.mixed")} `}
            {t("news.footer", { when: formatRelativeTime(news.data.fetched_at) })}
          </p>
        </>
      )}
    </div>
  );
}
