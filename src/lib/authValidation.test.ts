import {
  validateAuthForm,
  hasErrors,
  friendlyAuthError,
  normalizeEmail,
  MIN_PASSWORD_LENGTH,
} from './authValidation';

const ok = { displayName: 'Ethan', email: 'runner@example.com', password: 'longenough1' };

describe('validateAuthForm', () => {
  it('accepts a valid sign-up', () => {
    expect(hasErrors(validateAuthForm('signUp', ok))).toBe(false);
  });

  it('needs a display name only when signing up', () => {
    const noName = { ...ok, displayName: '  ' };
    expect(validateAuthForm('signUp', noName).displayName).toBeDefined();
    expect(validateAuthForm('signIn', noName).displayName).toBeUndefined();
  });

  it('rejects malformed emails', () => {
    expect(validateAuthForm('signIn', { ...ok, email: 'runner.example.com' }).email).toBeDefined();
    expect(validateAuthForm('signIn', { ...ok, email: '' }).email).toBeDefined();
  });

  it('enforces the minimum password length on sign-up but not sign-in', () => {
    const short = { ...ok, password: 'a'.repeat(MIN_PASSWORD_LENGTH - 1) };
    expect(validateAuthForm('signUp', short).password).toBeDefined();
    expect(validateAuthForm('signIn', short).password).toBeUndefined();
  });

  it('trims and lowercases email', () => {
    expect(normalizeEmail('  Runner@Example.COM ')).toBe('runner@example.com');
    expect(hasErrors(validateAuthForm('signIn', { ...ok, email: ' Runner@Example.com ' }))).toBe(false);
  });
});

describe('friendlyAuthError', () => {
  it('maps known Supabase messages', () => {
    expect(friendlyAuthError('Invalid login credentials')).toMatch(/wrong email or password/i);
    expect(friendlyAuthError('Email not confirmed')).toMatch(/confirm your email/i);
    expect(friendlyAuthError('User already registered')).toMatch(/already an account/i);
  });

  it('never echoes unknown server text', () => {
    expect(friendlyAuthError('pg error 42501 at relation profiles')).toBe(
      'Something went wrong. Try again in a moment.'
    );
    expect(friendlyAuthError(undefined)).toBe('Something went wrong. Try again in a moment.');
  });
});
