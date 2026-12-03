import { LuPlay } from "react-icons/lu";

import TipCarousel from "../components/TipCarousel";
import NewsCard from "../components/cards/NewsCard";
import { learnText, t } from "../i18n";
import { features } from "../lib/features";
import { topicLabel, VIDEOS } from "../lib/learn";
import { logEvent } from "../lib/queries";

/** A10-P09 learning cards and A10-P11 short videos. */
export default function Learn() {
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="page-title">{t("learn.title")}</h1>
        <p className="text-sm text-muted">
          {t("learn.subtitle")}
        </p>
      </div>

      <section aria-labelledby="videos-title" className="space-y-3">
        <h2 id="videos-title" className="section-title">
          {t("learn.videos")}
        </h2>
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {VIDEOS.map((v) => {
            const text = learnText("video", v.id, v.title, v.summary);
            return (
            <li key={v.id} className="card overflow-hidden p-0">
              <video
                className="aspect-video w-full bg-primary-soft"
                controls
                preload="metadata"
                poster={v.poster}
                aria-label={t("learn.episodeLabel", { n: v.episode, title: text.title })}
                onPlay={(e) => {
                  // Count the first play of this episode per page visit, not every pause/resume.
                  if (e.currentTarget.dataset.logged) return;
                  e.currentTarget.dataset.logged = "1";
                  logEvent("learn_video_played", null, { video: v.id });
                }}
              >
                <source src={v.src} type="video/mp4" />
              </video>
              <div className="p-4">
                <p className="flex items-center gap-2 text-[0.8125rem] text-muted">
                  <LuPlay className="text-primary" /> {t("learn.episodeMeta", { n: v.episode })}{" "}
                  <span className="chip bg-primary-soft px-2 py-0.5 text-primary">{topicLabel(v.topic)}</span>
                </p>
                <h3 className="mt-1 font-medium">{text.title}</h3>
                <p className="text-sm text-muted">{text.text}</p>
              </div>
            </li>
            );
          })}
        </ul>
      </section>

      <TipCarousel />

      {features.news && <NewsCard placement="learn" />}
    </div>
  );
}
