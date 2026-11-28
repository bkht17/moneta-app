/**
 * Feature toggles read at build time. A toggle lets the team switch a feature off for
 * a pilot or demo without a code change (A12 release approach): rebuild with
 * VITE_FEATURE_LEARN=false to hide the Learn section.
 */
export const features = {
  learn: import.meta.env.VITE_FEATURE_LEARN !== "false",
};
