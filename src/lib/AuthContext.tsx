import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from './supabase';
import { friendlyAuthError, normalizeEmail } from './authValidation';

export interface SignUpResult {
  error?: string;
  /** True when Supabase wants the user to confirm their email first. */
  needsEmailConfirmation?: boolean;
}

interface AuthContextValue {
  session: Session | null;
  /** True until we know whether a saved session exists. */
  initializing: boolean;
  displayName: string | null;
  signIn(email: string, password: string): Promise<{ error?: string }>;
  signUp(displayName: string, email: string, password: string): Promise<SignUpResult>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Supabase only refreshes tokens while the app is in the foreground.
AppState.addEventListener('change', (state) => {
  if (!isSupabaseConfigured) return;
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .finally(() => setInitializing(false));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      initializing,
      displayName:
        (session?.user.user_metadata?.display_name as string | undefined) ??
        session?.user.email ??
        null,
      async signIn(email, password) {
        const { error } = await supabase.auth.signInWithPassword({
          email: normalizeEmail(email),
          password,
        });
        return error ? { error: friendlyAuthError(error.message) } : {};
      },
      async signUp(displayName, email, password) {
        const { data, error } = await supabase.auth.signUp({
          email: normalizeEmail(email),
          password,
          // Read by the handle_new_user trigger in supabase/schema.sql to
          // create the profiles row.
          options: { data: { display_name: displayName.trim() } },
        });
        if (error) return { error: friendlyAuthError(error.message) };
        return { needsEmailConfirmation: !data.session };
      },
      async signOut() {
        await supabase.auth.signOut();
      },
    }),
    [session, initializing]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
