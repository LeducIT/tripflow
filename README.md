# TripFlow

TripFlow is a lightweight web application for planning a trip backwards from a target end time (such as a flight departure). Add ordered preparation and travel steps with durations, reorder them with drag and drop, and TripFlow calculates the start time for every step so you know exactly when to start getting ready.

**Live app:** [https://tripflow.leduc.it](https://tripflow.leduc.it)

## Features

- **Backwards trip planning:** Set an end date, time, and custom end-event name; TripFlow calculates each step's start time and overall start/alarm time automatically.
- **Ordered events with durations:** Add, edit, and delete events with custom durations, with total duration calculated live.
- **Drag-and-drop reordering:** Reorder events smoothly on desktop and mobile; timings recalculate immediately and save automatically.
- **Default events:** Configure reusable default events in Settings that are automatically added to every new trip.
- **Google sign-in:** Authenticate with Google via Supabase Auth, with per-user data isolation enforced by Row Level Security (RLS).
- **Bilingual UI:** Switch between English and French (`en` / `fr`).
- **Light & dark themes:** Toggle between light and dark themes, persisted locally.
- **Installable:** Add TripFlow to an iPhone, iPad, Android or desktop home screen, where it opens in its own window.

## Tech Stack

- **Frontend:** Vue 3, TypeScript, Vite
- **Styling:** Tailwind CSS, with design tokens in `src/style.css`
- **Routing, i18n & UI:** Vue Router, Vue I18n, vuedraggable, date-fns
- **Backend & Auth:** Supabase (PostgreSQL, Row Level Security, Google OAuth)

## Local Setup

### Prerequisites

- Node.js 20+
- [pnpm](https://pnpm.io/)
- A [Supabase](https://supabase.com/) project (or the Supabase CLI for local development) with Google OAuth enabled

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your Supabase project values:

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=your-supabase-project-url
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

You can find these values in your Supabase dashboard under **Project Settings → API**. `.env` is ignored by Git; keep `.env.example` with placeholders only and never commit secrets.

In your Supabase project under **Authentication → Providers**, enable **Google** and add `http://localhost:5173/trips` to **Authentication → URL Configuration → Redirect URLs**.

### 3. Run the app

```bash
# Start the development server
pnpm dev

# Type-check and build for production
pnpm build

# Preview the production build locally
pnpm preview
```

### 4. Run the tests

```bash
# Once: the browsers that the tests use
pnpm exec playwright install --with-deps chromium webkit

pnpm test
```

The tests in `tests/` cover routing and sign-in: redirects, the Google callback, expired sessions, signing out, pages that cannot load, and edits made while the app recovers. They open a production build in Chromium and WebKit (the engine of iPhone browsers), with an invented session and faked Supabase answers. They need no `.env` and never contact a real project. Every test also fails if the page is empty at any moment. Add `--project=webkit` or `-g "expired"` to run a part.

## Routing and sign-in

- `/` and unknown URLs open `/trips`. The guard in `src/router/index.ts` sends signed-out users to `/login`, and signed-in users from `/login` to `/trips`.
- If a page cannot be opened, because of a missing file or because Supabase does not answer about an expired session within 15 seconds, `App.vue` says so and offers to try again. If the app itself cannot start, the script in `index.html` does the same.
- To recover, the app first downloads its files again, which can take 5 seconds. It stays in use meanwhile, so it saves every edit after that wait, and does not leave the page if an edit is not saved, a form is open, or another page was asked for.
- After signing out, the old page is hidden at once, even if the login page is slow or cannot load.

## Installable app

`vite-plugin-pwa` adds the web app manifest and the service worker (`src/sw.ts`) to production builds. The development server has neither, so test this part with `pnpm build && pnpm preview`.

- **Page loads** always go to the network. The stored `index.html` is used only when the network fails.
- **Hashed files** in `/assets` are cached. Nothing else is, and requests to other origins, such as Supabase and Google, never go through the service worker.
- **Updates** are checked when the app starts and when it returns to the foreground. An open page reloads into the new version when nobody is typing or using a dialog (`src/composables/useAppUpdate.ts`). It saves every edit first (`src/stores/edits.ts`), and does not reload while one cannot be saved.
- **Icons** are generated from `public/favicon.svg`. After changing the logo, run `scripts/generate-icons.sh`.
- **iOS status bar:** iOS 26 and later blur the top of an installed app unless a fixed element there gives the status bar a colour. `.top-edge` in `index.html` does this for every screen. Keep the `default` status bar style, and keep other narrow fixed elements away from the top centre.

An installed iOS app does not share storage with Safari, so people sign in once more after adding it to the Home Screen.

## Database Migrations

SQL migrations live under [`supabase/migrations/`](supabase/migrations/) and should be applied in numerical order:

1. `01_create_trips_table.sql` — Creates the `trips` table with RLS policies and indexes.
2. `02_create_events_table.sql` — Creates the `events` table with RLS policies and indexes.
3. `03_create_update_timestamp_function.sql` — Adds triggers to maintain `updated_at` timestamps.
4. `04_update_tables_for_events.sql` — Adds event `start_time` and makes `trips.date` nullable.
5. `05_simplify_trip_event_model.sql` — Moves the target timestamp to `trips.end_date` and simplifies `events`.
6. `06_add_end_event_name_to_trips.sql` — Adds optional `trips.end_event_name`.
7. `07_create_default_events_table.sql` — Creates the `default_events` table with RLS policies and triggers.

Apply them with the [Supabase CLI](https://supabase.com/docs/guides/cli):

```bash
# Local Supabase instance
supabase start
supabase db reset

# Remote Supabase project
supabase link --project-ref <your-project-ref>
supabase db push
```

Alternatively, execute the SQL files in order (`01` through `07`) in the Supabase SQL Editor.

## Deployment (Cloudflare Pages)

TripFlow deploys cleanly as a static Single Page Application on [Cloudflare Pages](https://pages.cloudflare.com/) with no secrets committed to the repository:

1. Connect your repository in the Cloudflare Dashboard under **Workers & Pages → Create → Pages → Connect to Git**.
2. Configure the build settings:
   - **Production branch:** `main`
   - **Build command:** `pnpm install && pnpm build`
   - **Build output directory:** `dist`
3. Under **Settings → Environment variables**, set the following variables for both **Production** and **Preview** environments:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Add your deployed callback URL (for example `https://<your-domain>/trips`) to Supabase under **Authentication → URL Configuration → Redirect URLs**.

SPA fallback routing on Cloudflare Pages is already configured via `public/_redirects` and `public/_routes.json`. `public/_headers` makes browsers revalidate every file, so that a new deploy and a new service worker are picked up at once.

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
