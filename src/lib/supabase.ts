import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';

// Keys can come from a local .env file (EXPO_PUBLIC_SUPABASE_URL /
// EXPO_PUBLIC_SUPABASE_ANON_KEY, see .env.example) or from app.json's
// expo.extra block. The .env route keeps them out of git.
const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string | undefined>;
const PLACEHOLDER = 'SET_ME_IN_ENV';

function pick(...values: (string | undefined)[]): string | undefined {
  return values.find((v) => !!v && v !== PLACEHOLDER);
}

const supabaseUrl = pick(process.env.EXPO_PUBLIC_SUPABASE_URL, extra.supabaseUrl);
const supabaseAnonKey = pick(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY, extra.supabaseAnonKey);

/** False until a real Supabase URL and anon key are set. */
export const isSupabaseConfigured = !!supabaseUrl && !!supabaseAnonKey;

if (!isSupabaseConfigured) {
  // createClient throws on an empty URL, which would crash the app on
  // launch. Use a harmless placeholder and let the sign-in screen explain
  // what's missing instead.
  console.warn(
    'Supabase is not configured yet. Set EXPO_PUBLIC_SUPABASE_URL and ' +
      'EXPO_PUBLIC_SUPABASE_ANON_KEY in .env (see .env.example).'
  );
}

export const supabase = createClient(
  supabaseUrl ?? 'https://not-configured.supabase.co',
  supabaseAnonKey ?? 'not-configured',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);
