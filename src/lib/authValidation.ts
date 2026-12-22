/**
 * Pure helpers for the sign-in / sign-up screen. Kept free of React Native
 * and Supabase imports so they can be unit tested with plain Jest.
 */

export type AuthMode = 'signIn' | 'signUp';

export interface AuthFormValues {
  displayName: string;
  email: string;
  password: string;
}

export interface AuthFormErrors {
  displayName?: string;
  email?: string;
  password?: string;
}

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_DISPLAY_NAME_LENGTH = 40;

// Deliberately loose: Supabase does the real check. This only catches typos
// like a missing @ or domain before we make a network call.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateAuthForm(mode: AuthMode, values: AuthFormValues): AuthFormErrors {
  const errors: AuthFormErrors = {};
  const email = normalizeEmail(values.email);

  if (!email) errors.email = 'Enter your email.';
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'That email doesn’t look right.';

  if (!values.password) errors.password = 'Enter your password.';
  else if (mode === 'signUp' && values.password.length < MIN_PASSWORD_LENGTH)
    errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;

  if (mode === 'signUp') {
    const name = values.displayName.trim();
    if (!name) errors.displayName = 'Enter the name your friends will see.';
    else if (name.length > MAX_DISPLAY_NAME_LENGTH)
      errors.displayName = `Keep it under ${MAX_DISPLAY_NAME_LENGTH} characters.`;
  }

  return errors;
}

export function hasErrors(errors: AuthFormErrors): boolean {
  return Object.values(errors).some(Boolean);
}

/**
 * Turns Supabase auth error messages into something a runner can act on.
 * Unknown messages fall back to a generic line so we never show raw
 * server text.
 */
export function friendlyAuthError(message: string | undefined | null): string {
  const m = (message ?? '').toLowerCase();
  if (m.includes('invalid login credentials')) return 'Wrong email or password.';
  if (m.includes('email not confirmed'))
    return 'Confirm your email first. Check your inbox for the link, then sign in.';
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'There’s already an account with that email. Try signing in.';
  if (m.includes('password should be') || m.includes('weak password'))
    return `Pick a stronger password (at least ${MIN_PASSWORD_LENGTH} characters).`;
  if (m.includes('rate limit') || m.includes('too many'))
    return 'Too many tries. Wait a minute and try again.';
  if (m.includes('network') || m.includes('fetch'))
    return 'Couldn’t reach the server. Check your connection and try again.';
  return 'Something went wrong. Try again in a moment.';
}
