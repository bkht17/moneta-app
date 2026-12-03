/** Client-side checks for the Settings forms (A10-P06 to P08). The server checks again. */

import { t } from "../i18n";

export const NAME_MAX = 150;
export const PASSWORD_MIN = 8;

export function cleanName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function nameError(value: string): string | null {
  const name = cleanName(value);
  if (!name) return t("validate.nameEmpty");
  if (name.length > NAME_MAX) return t("validate.nameLong", { max: NAME_MAX + 1 });
  return null;
}

export function emailError(value: string, current?: string): string | null {
  const email = value.trim().toLowerCase();
  if (!email) return t("validate.emailEmpty");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return t("validate.emailInvalid");
  if (current && email === current.toLowerCase()) return t("validate.emailSame");
  return null;
}

export function newPasswordError(current: string, next: string, repeat: string): string | null {
  if (next.length < PASSWORD_MIN) return t("validate.passwordShort", { min: PASSWORD_MIN });
  if (next === current) return t("validate.passwordSame");
  if (next !== repeat) return t("validate.passwordMismatch");
  return null;
}
