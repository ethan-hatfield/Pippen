# Planning with Pippen

A free, friends-only running app that mixes Strava-style activity tracking
with Runna-style structured training plans.

## What's here

- **`src/lib/trainingPlan.ts`** — the core training plan generator. Takes a
  goal race + current fitness, produces a week-by-week plan (base → build →
  taper → race), respecting the 10%-per-week mileage rule and inserting
  cutback weeks. Fully unit tested (`src/lib/trainingPlan.test.ts`) — run
  with `npm test`.
- **`src/lib/strava.ts`** — Strava OAuth flow + activity → run-row mapping.
- **`src/lib/supabase.ts`** — Supabase client (auth + database).
- **`supabase/schema.sql`** — full Postgres schema: profiles, friendships,
  runs, training_plans, with row-level security so friends can see each
  other's runs but only edit their own.
- **`src/screens/`** — three screens: Dashboard (weekly mileage + run feed),
  Training Plan (generate + view a plan), Profile (connect Strava).
- **`App.tsx`** — bottom-tab navigation wiring it together.

Theme: navy blue (`#0B1F3A`) + forest green (`#1E4D2B`), per your earlier note.

## Getting it running

1. `npm install`
2. Create a free [Supabase](https://supabase.com) project, run
   `supabase/schema.sql` in its SQL editor, then put the project URL and
   anon key into `app.json`'s `expo.extra` block.
3. `npx expo start` — scan the QR code with the **Expo Go** app on your
   phone to run it immediately, no build step needed.

## Strava setup (one-time, you do this — not per-friend)

1. Register an API app at <https://www.strava.com/settings/api>.
2. Put the Client ID in `app.json`'s `extra.stravaClientId`.
3. **Keep the Client Secret server-side only.** The right place for the
   token exchange is a Supabase Edge Function — the mobile app should never
   hold the secret. `src/lib/strava.ts` has a comment marking exactly where
   that handoff needs to happen; it's stubbed, not wired up yet.
4. Strava's free tier caps at 1000 requests/day — fine for a friends group,
   but sync on app-open/pull-to-refresh rather than polling.

## Getting it onto friends' phones without the App Store

Use **EAS Build** (Expo's cloud build service — free tier available):

```
npx eas build --platform android --profile preview
npx eas build --platform ios --profile preview
```

This produces an installable build you can share a link to directly —
Android friends can sideload the APK immediately; iOS friends need to be
added to your Apple Developer account's test list (free, no App Store
review) via EAS's internal distribution. Save the full App Store / Play
Store submission for later, once you've actually got people using it.

## What's not built yet (the honest list)

- Auth screens (sign up / log in) — the Supabase client is wired, but there's
  no UI for it yet.
- The Strava token exchange Edge Function (see above).
- Persisting a generated training plan to the database (there's a `TODO` in
  `TrainingPlanScreen.tsx` marking exactly where).
- A friends list / add-friend UI (the `friendships` table exists; no screen
  uses it yet).
- Progress tracking against a plan (checking off completed runs, re-adjusting
  if you fall behind).

## Suggested next steps

The training-plan algorithm and the data model are the parts most worth
getting right early, and both are in reasonable shape. From here, the
natural next slice is: auth screens → persist/load a plan → a basic
friends list. That's a self-contained chunk of work well suited to an
ongoing coding session (Claude Code, or continuing here) where you can run
the app on your phone via Expo Go and iterate screen by screen.
