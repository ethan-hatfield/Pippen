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
- **`src/lib/AuthContext.tsx`** + **`src/screens/AuthScreen.tsx`** — email and
  password sign-up / sign-in. The app shows the sign-in screen until you're
  signed in, keeps you signed in between launches, and has Sign out on the
  Profile tab. Form checks live in `src/lib/authValidation.ts` (unit tested).
- **`supabase/schema.sql`** — full Postgres schema: profiles, friendships,
  runs, training_plans, with row-level security so friends can see each
  other's runs but only edit their own.
- **`src/screens/`** — three screens: Dashboard (weekly mileage + run feed),
  Training Plan (generate + view a plan), Profile (connect Strava).
- **`App.tsx`** — bottom-tab navigation wiring it together.

Theme: navy blue (`#0B1F3A`) + forest green (`#1E4D2B`), per your earlier note.

## Getting it running

1. `npm install`
2. Create a free [Supabase](https://supabase.com) project and run
   `supabase/schema.sql` in its SQL editor. This also creates a trigger that
   makes a `profiles` row for each new account.
3. Copy `.env.example` to `.env` and fill in the project URL and anon key
   (Supabase dashboard: Project Settings > API). `.env` is git-ignored.
4. `npx expo start -c` — scan the QR code with the **Expo Go** app on your
   phone to run it immediately, no build step needed.

### Testing sign-in

- Supabase asks new accounts to confirm their email by default. The app
  handles that (it tells you to check your inbox, then sign in), but while
  you're testing you can turn it off in the Supabase dashboard's email
  sign-in settings ("Confirm email").
- The confirmation link opens a browser page after confirming. That page
  may not load (it points at the project's Site URL), but the account is
  confirmed; go back to the app and sign in.
- Supabase's built-in email sender is rate limited and meant for testing.
  Set up your own SMTP sender before inviting friends.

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
Android friends can sideload the APK immediately; iOS friends need their
iPhones registered for EAS internal distribution, which requires the paid
Apple Developer Program ($99/year; no App Store review needed). Save the full App Store / Play
Store submission for later, once you've actually got people using it.

## What's not built yet (the honest list)

- Password reset ("forgot password") — needs a deep link back into the app.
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
natural next slice is: Strava sync → persist/load a plan → a basic
friends list. That's a self-contained chunk of work well suited to an
ongoing coding session (Claude Code, or continuing here) where you can run
the app on your phone via Expo Go and iterate screen by screen.
