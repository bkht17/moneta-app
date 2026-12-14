import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";

import App from "./App";
import ThemedToaster from "./components/ui/ThemedToaster";
import { AuthProvider } from "./context/AuthContext";
import LanguageProvider from "./i18n/LanguageProvider";
import { initGoogleAnalytics } from "./lib/googleAnalytics";
import { captureSignupSource } from "./lib/signupSource";
import "./index.css";

captureSignupSource();
initGoogleAnalytics();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <LanguageProvider>
            <App />
          </LanguageProvider>
          {/* Top centre keeps toasts clear of the bottom tab bar on phones. */}
          <ThemedToaster />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
