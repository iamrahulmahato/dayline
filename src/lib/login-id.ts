/**
 * Sign-in IDs and passwords. Shared by the sign-in form and the server, so
 * both give the same reasons.
 */

export const LOGIN_ID_MAX = 30;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

const LOGIN_ID = /^[a-z0-9][a-z0-9._-]{2,29}$/;

/** IDs are case-insensitive: "Rahul" and "rahul" are the same account. */
export function normalizeLoginId(value: string): string {
  return value.trim().toLowerCase();
}

export function loginIdProblem(value: string): string | null {
  const id = normalizeLoginId(value);
  if (id.length < 3) return "Your ID needs at least 3 characters.";
  if (id.length > LOGIN_ID_MAX) return `Your ID can have up to ${LOGIN_ID_MAX} characters.`;
  if (!LOGIN_ID.test(id)) return "Use letters, numbers, dots, dashes, or underscores in your ID, and start with a letter or number.";
  return null;
}

export function passwordProblem(value: string): string | null {
  if (value.length < PASSWORD_MIN) return `Your password needs at least ${PASSWORD_MIN} characters.`;
  if (value.length > PASSWORD_MAX) return `Your password can have up to ${PASSWORD_MAX} characters.`;
  return null;
}
