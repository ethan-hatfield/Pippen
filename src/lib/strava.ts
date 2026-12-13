/**
 * Strava OAuth + activity sync.
 *
 * Setup required before this works (one-time, done by Ethan, not per-user):
 *   1. Go to https://www.strava.com/settings/api and create an API application.
 *   2. Set "Authorization Callback Domain" to match your Expo auth redirect
 *      (for Expo Go during dev: auth.expo.io; for a standalone/EAS build:
 *      your app's scheme, e.g. "pippen" from app.json).
 *   3. Put the Client ID in app.json's extra.stravaClientId.
 *   4. Put the Client Secret ONLY in a server-side env var — never ship it
 *      in the mobile bundle. The token exchange step below should go
 *      through a small server function (Supabase Edge Function) that holds
 *      the secret, not through the app directly.
 *
 * Strava's free API tier allows 100 requests/15min, 1000/day — plenty for
 * a friends-only app, but don't poll aggressively; sync on app open / pull
 * to refresh, and use Strava's webhook subscription for push updates once
 * you have a server endpoint to receive them.
 */
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import Constants from 'expo-constants';

WebBrowser.maybeCompleteAuthSession();

const STRAVA_AUTH_ENDPOINT = 'https://www.strava.com/oauth/mobile/authorize';
const STRAVA_SCOPES = ['read', 'activity:read_all'];

export interface StravaAuthResult {
  code: string;
  redirectUri: string;
}

/**
 * Kicks off the Strava OAuth flow. Returns the authorization `code`, which
 * must be exchanged for tokens server-side (see exchangeCodeForTokens
 * below, intended to run as a Supabase Edge Function, not in the app).
 */
export async function connectStrava(): Promise<StravaAuthResult | null> {
  const clientId = Constants.expoConfig?.extra?.stravaClientId as string;
  const redirectUri = AuthSession.makeRedirectUri({ scheme: 'pippen' });

  const authUrl =
    `${STRAVA_AUTH_ENDPOINT}?client_id=${clientId}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&response_type=code&approval_prompt=auto` +
    `&scope=${STRAVA_SCOPES.join(',')}`;

  const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);

  if (result.type === 'success' && result.url) {
    const code = new URL(result.url).searchParams.get('code');
    if (code) return { code, redirectUri };
  }
  return null;
}

export interface StravaActivity {
  id: number;
  type: string; // "Run", "Ride", etc — filter to "Run" in the app
  distance: number; // meters
  moving_time: number; // seconds
  start_date: string; // ISO
  name: string;
}

const METERS_PER_MILE = 1609.34;

export function metersToMiles(meters: number): number {
  return Math.round((meters / METERS_PER_MILE) * 100) / 100;
}

/**
 * Maps a Strava activity into the app's `runs` table shape.
 * Call this after fetching activities via a server-side function that
 * holds the user's access token (never store/use the raw Strava access
 * token directly from the mobile client against your own DB — proxy
 * through Supabase so RLS and token refresh stay server-controlled).
 */
export function stravaActivityToRunRow(activity: StravaActivity, userId: string) {
  return {
    user_id: userId,
    source: 'strava' as const,
    strava_activity_id: activity.id,
    distance_miles: metersToMiles(activity.distance),
    duration_seconds: activity.moving_time,
    started_at: activity.start_date,
    notes: activity.name,
  };
}
