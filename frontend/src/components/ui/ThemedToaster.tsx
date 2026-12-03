import { Toaster } from "sonner";

import { useTheme } from "../../lib/theme";

/** Sonner toasts in the theme the app shows, including a light/dark choice made in MONETA. */
export default function ThemedToaster() {
  const theme = useTheme();
  // Top centre keeps toasts clear of the bottom tab bar on phones.
  return <Toaster position="top-center" theme={theme} richColors closeButton offset={16} mobileOffset={12} />;
}
