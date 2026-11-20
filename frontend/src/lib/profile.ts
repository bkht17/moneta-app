/** Client-side checks for the Settings forms (A10-P06 to P08). The server checks again. */

export const NAME_MAX = 150;
export const PASSWORD_MIN = 8;

export function cleanName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function nameError(value: string): string | null {
  const name = cleanName(value);
  if (!name) return "Enter your name.";
  if (name.length > NAME_MAX) return `Keep your name under ${NAME_MAX + 1} characters.`;
  return null;
}

export function emailError(value: string, current?: string): string | null {
  const email = value.trim().toLowerCase();
  if (!email) return "Enter the new email.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email, like you@example.com.";
  if (current && email === current.toLowerCase()) return "This is already your email.";
  return null;
}

export function newPasswordError(current: string, next: string, repeat: string): string | null {
  if (next.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (next === current) return "Choose a password different from the current one.";
  if (next !== repeat) return "The new passwords don't match.";
  return null;
}
