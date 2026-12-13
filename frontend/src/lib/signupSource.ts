/**
 * A13 LA-01/L5: the sign-up source. Each chat gets its own link, such as
 * moneta-gray.vercel.app/?src=kbtu-chat. The first tag a visitor arrives with is kept
 * until sign-up, so moving between pages or reopening the link later doesn't change it.
 */
const KEY = "moneta.signupSource";
const MAX = 40;

/** Letters, digits, "-" and "_" only, as the backend stores it. */
export function cleanSource(raw: string | null | undefined): string {
  return (raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX);
}

/** Keep the tag from the address (?src= or ?utm_source=) unless one is already kept. */
export function captureSignupSource(search: string = window.location.search) {
  const params = new URLSearchParams(search);
  const source = cleanSource(params.get("src") ?? params.get("utm_source"));
  if (!source) return;
  try {
    if (!localStorage.getItem(KEY)) localStorage.setItem(KEY, source);
  } catch {
    // Storage blocked (private mode): the sign-up simply has no source.
  }
}

export function signupSource(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

/** After a sign-up the tag has been recorded; a later sign-up on this device starts clean. */
export function clearSignupSource() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
