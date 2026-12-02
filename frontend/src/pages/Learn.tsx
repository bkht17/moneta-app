import { LuPlay } from "react-icons/lu";

import TipCarousel from "../components/TipCarousel";
import NewsCard from "../components/cards/NewsCard";
import { features } from "../lib/features";
import { TOPIC_LABELS, VIDEOS } from "../lib/learn";
import { logEvent } from "../lib/queries";

/** A10-P09 learning cards and A10-P11 short videos. */
export default function Learn() {
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="page-title">Learn</h1>
        <p className="text-sm text-muted">
          Short videos and tips about saving, budgeting and investing. General education, not personal financial
          advice.
        </p>
      </div>

      <section aria-labelledby="videos-title" className="space-y-3">
        <h2 id="videos-title" className="section-title">
          Money Minute videos
        </h2>
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {VIDEOS.map((v) => (
            <li key={v.id} className="card overflow-hidden p-0">
              <video
                className="aspect-video w-full bg-primary-soft"
                controls
                preload="metadata"
                poster={v.poster}
                aria-label={`Episode ${v.episode}: ${v.title}`}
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
                  <LuPlay className="text-primary" /> Episode {v.episode} · 30 s ·{" "}
                  <span className="chip bg-primary-soft px-2 py-0.5 text-primary">{TOPIC_LABELS[v.topic]}</span>
                </p>
                <h3 className="mt-1 font-medium">{v.title}</h3>
                <p className="text-sm text-muted">{v.summary}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <TipCarousel />

      {features.news && <NewsCard placement="learn" />}
    </div>
  );
}
