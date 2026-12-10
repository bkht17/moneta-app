/**
 * Feature toggles read at build time. A toggle lets the team switch a feature off for
 * a pilot or demo without a code change (A12 release approach): rebuild with
 * VITE_FEATURE_LEARN=false to hide the Learn section, or VITE_FEATURE_NEWS=false to hide
 * the finance headlines (the News page and the short blocks on other pages), or
 * VITE_FEATURE_MARKETS=false to hide the Yahoo Finance prices.
 */
export const features = {
  learn: import.meta.env.VITE_FEATURE_LEARN !== "false",
  news: import.meta.env.VITE_FEATURE_NEWS !== "false",
  markets: import.meta.env.VITE_FEATURE_MARKETS !== "false",
};
