import { useState } from "react";
import { LuArrowUpRight, LuNewspaper } from "react-icons/lu";

import { t } from "../../i18n";
import { formatRelativeTime, newsTopic, newsTopicLabel } from "../../lib/news";
import { logEvent } from "../../lib/queries";
import type { NewsItem } from "../../lib/types";

export type NewsPlacement = "overview" | "learn" | "news" | "markets";

/**
 * One headline linking to the publisher's site in a new tab. With `thumb`, a small
 * preview sits on its left (an icon when the story has no picture, so rows line up).
 */
export default function NewsRow({
  item,
  placement,
  thumb = false,
}: {
  item: NewsItem;
  placement: NewsPlacement;
  thumb?: boolean;
}) {
  const topic = newsTopic(item.title);
  const when = formatRelativeTime(item.published_at);
  const [broken, setBroken] = useState(false);

  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex min-h-11 items-start gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-surface-2"
      // Only the headline's id, its source and where it was opened: no titles or text.
      onClick={() => logEvent("news_opened", null, { article: item.id, source: item.source, placement })}
    >
      {thumb && (
        <span className="relative mt-0.5 h-16 w-16 shrink-0 overflow-hidden rounded-md bg-surface-2 ring-1 ring-line sm:h-[4.5rem] sm:w-[4.5rem]">
          {item.image && !broken ? (
            <img
              src={item.image}
              alt=""
              loading="lazy"
              decoding="async"
              // The picture host learns nothing about which MONETA page asked for it.
              referrerPolicy="no-referrer"
              onError={() => setBroken(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <LuNewspaper className="absolute inset-0 m-auto text-xl text-faint" aria-hidden="true" />
          )}
        </span>
      )}
      <span className="min-w-0 grow">
        <span lang={item.lang} className="block text-[0.9375rem] leading-snug font-medium text-pretty">
          {item.title}
        </span>
        <span className="mt-1 flex flex-wrap gap-x-1.5 text-[0.8125rem] text-muted">
          {topic && <span className="font-medium text-primary">{newsTopicLabel(topic)}</span>}
          {topic && <span aria-hidden="true">·</span>}
          {item.source && <span>{item.source}</span>}
          {item.source && when && <span aria-hidden="true">·</span>}
          {when && <time dateTime={item.published_at ?? undefined}>{when}</time>}
        </span>
      </span>
      <LuArrowUpRight className="mt-0.5 shrink-0 text-lg text-faint transition-colors group-hover:text-muted" aria-hidden="true" />
      <span className="sr-only">{t("news.newTab")}</span>
    </a>
  );
}
