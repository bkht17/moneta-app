import { useState } from "react";
import { LuNewspaper } from "react-icons/lu";

import { t } from "../../i18n";
import { formatRelativeTime, newsTopic, newsTopicLabel } from "../../lib/news";
import { logEvent } from "../../lib/queries";
import type { FeaturedNewsItem } from "../../lib/types";

/** A headline with its picture and a one-line summary, linking to the publisher. */
export default function NewsPictureCard({ item }: { item: FeaturedNewsItem }) {
  const [broken, setBroken] = useState(false);
  const topic = newsTopic(item.title);
  const when = formatRelativeTime(item.published_at);

  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      // relative: keeps the sr-only note inside the swipe row; without it the absolutely
      // positioned note escapes the row's clipping and widens the page on phones.
      className="group relative flex h-full flex-col rounded-xl"
      // Only the headline's id, its source and where it was opened: no titles or text.
      onClick={() => logEvent("news_opened", null, { article: item.id, source: item.source, placement: "overview" })}
    >
      <div className="relative aspect-video overflow-hidden rounded-xl bg-surface-2 ring-1 ring-line">
        {broken ? (
          <LuNewspaper className="absolute inset-0 m-auto text-3xl text-faint" aria-hidden="true" />
        ) : (
          <img
            src={item.image}
            alt=""
            loading="lazy"
            decoding="async"
            // The picture host learns nothing about which MONETA page asked for it.
            referrerPolicy="no-referrer"
            onError={() => setBroken(true)}
            className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.03]"
          />
        )}
      </div>
      <p className="mt-3 flex flex-wrap gap-x-1.5 text-[0.8125rem] text-muted">
        {topic && <span className="font-medium text-primary">{newsTopicLabel(topic)}</span>}
        {topic && <span aria-hidden="true">·</span>}
        {item.source && <span>{item.source}</span>}
        {item.source && when && <span aria-hidden="true">·</span>}
        {when && <time dateTime={item.published_at}>{when}</time>}
      </p>
      <h3
        lang={item.lang}
        className="mt-1 line-clamp-3 text-[0.9375rem] leading-snug font-semibold text-pretty group-hover:underline group-hover:decoration-line group-hover:underline-offset-4"
      >
        {item.title}
      </h3>
      {item.summary && (
        <p lang={item.lang} className="mt-1 line-clamp-2 text-sm text-muted">
          {item.summary}
        </p>
      )}
      <span className="sr-only">{t("news.newTab")}</span>
    </a>
  );
}
