import { useQueryClient } from "@tanstack/react-query";
import { Fragment, useEffect, useSyncExternalStore, type ReactNode } from "react";

import { getLang, subscribe } from ".";

/**
 * Re-renders the app in the chosen language. The subtree is remounted on a change, so
 * every t() call and date format runs again, and API data is fetched again so messages
 * from the server come back in the new language too.
 */
export default function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribe, getLang, getLang);
  const queryClient = useQueryClient();

  useEffect(() => {
    // News is cached per language (the language is in its query key), so news already
    // loaded for this language is shown again without asking the server.
    queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== "news" });
  }, [lang, queryClient]);

  return <Fragment key={lang}>{children}</Fragment>;
}
