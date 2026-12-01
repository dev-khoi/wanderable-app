<p align="center">
  <img src="assets/images/wanderable-icon.png" alt="Wanderable logo" width="80" />
</p>

# Wanderable

**Turn the photos you took into a trip you can revisit on a map.** Wanderable is a post-trip memory app built with Expo and React Native. Select photos from your library, reconstruct stops from their dates and locations, refine the resulting trip, and explore its highlights on an interactive map.

**Core flow:** Import → Reconstruct → Edit → View on map → Share. The map is the centerpiece; sharing is the product direction, while the current app focuses on importing, editing, and viewing trips.

## Preview

Screenshots from the companion Wanderable design/demo:

| Trip library | Import photos | Trip map | Edit trip |
| --- | --- | --- | --- |
| <img src="docs/screenshots/homescreen.png" alt="Trip library with a globe and trip card" width="190" /> | <img src="docs/screenshots/importMedia.png" alt="Photo import screen" width="190" /> | <img src="docs/screenshots/viewtripcountry.png" alt="Map showing trip stops and highlight cards" width="190" /> | <img src="docs/screenshots/editTrip.png" alt="Trip title, dates and highlights editor" width="190" /> |

**Walkthrough:** [Watch the trip-map demo (MP4, 4.6 MB)](docs/screenshots/viewTripDemoVideo.mp4).

## What works today

- Email sign-up/sign-in and Google OAuth through Supabase Auth, with persisted sessions.
- A trip library with an overview globe, trip cards, and trip deletion.
- Multi-photo import from the device library: read timestamps and available GPS metadata, group photos into days and stops, and preview the reconstructed trip before saving it.
- Assign unplaced photos to a stop and adjust stop locations in the import preview. A GPS-tagged photo is currently required to seed a mapped trip; remaining unplaced photos must be assigned before **Create trip** is enabled.
- Explore trip stops, routes, highlight cards, and stories on a Mapbox map.
- Edit trip titles and route transport modes; add and reorder photos within a highlight.

The import screen currently selects **images**, not videos. The autoscan screen is a short transition into the trip library, not an automatic full-library scan. Public trip pages and share/export UI are not yet part of the app.

> [!NOTE]
> Imported photos are currently saved as device-local media URIs in Supabase rows. The import flow does not upload those image files to Storage, so they may not display on another device.

## Tech stack

- **App:** Expo SDK 54, React Native, TypeScript, Expo Router
- **Maps:** `@rnmapbox/maps` (native development build required)
- **Backend:** Supabase Auth, Postgres, and Storage; TanStack Query for trip data
- **UI:** Uniwind/Tailwind CSS, React Native Reanimated, Gesture Handler
- **Local tooling:** SQLite and a Prisma `LocalNote` schema for local development; trips are stored in Supabase, not Prisma

## Getting started

### Prerequisites

- Node.js 22 or newer and npm
- A Supabase project
- A Mapbox access token
- An Android or iOS development environment for a native development build (Android Studio or Xcode on macOS, respectively)

> [!IMPORTANT]
> The Mapbox native module does **not** work in Expo Go. Run the app in a development build to use its map screens.

### 1. Install and configure

```sh
npm install
```

Copy `.env.example` to `.env.local` and fill in:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN=YOUR_MAPBOX_TOKEN
```

`DATABASE_URL` in `.env.example` is for optional local Prisma CLI work; it does not configure the trip backend. Use a **publishable** Supabase key in the app, never a service-role key.

### 2. Set up Supabase

Apply the SQL files in `supabase/migrations/` in filename order to your Supabase project. They create the trip tables and access policies. In the Supabase dashboard, enable the desired Auth providers and allow `wanderable://auth?mode=signin` as a redirect URL for mobile auth. For provider-specific details, see [Supabase Auth setup](docs/supabase-auth-setup.md).

You can create a trip by importing photos after signing in. `mockdata.sql` is an **optional** sample-data script for the Supabase SQL Editor; it references a specific existing auth user and changes demo rows, so inspect and adapt it before running it against your project.

### 3. Run a native development build

```sh
npm run android
# or, on macOS with Xcode:
npm run ios
```

For subsequent launches with a development build already installed:

```sh
npm run start
```

Sign in, add a trip from the trip library, select photos with location metadata, review the stops, and open the resulting map. Photo reconstruction requests full photo-library access to read original location metadata; limited access is rejected by the current flow.

`npm run web` starts the Expo web target, but the current `TripMap` always uses the native Mapbox implementation. Use Android or iOS for the full trip experience.

## Project layout

```text
app/                    Expo Router screens and API routes
  (tabs)/               Auth, trip library, import, map, and edit screens
components/             Screen UI and map components
constants/              Shared theme tokens
lib/auth.tsx             Auth session provider
lib/supabase.ts          Supabase client
lib/trips/               Trip queries, mutations, and import reconstruction
supabase/migrations/     Supabase schema and policy changes
prisma/schema.prisma     Separate local SQLite/Prisma schema
docs/                   Auth notes, design notes, and screenshots
```

Despite its name, `app/(tabs)/` uses a protected **stack** rather than a bottom-tab navigator. Supabase-backed trip reads and mutations live in `lib/trips/`; the SQLite/Prisma setup is separate from trip persistence.

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run start` | Start the Expo development server |
| `npm run android` | Build and launch on Android |
| `npm run ios` | Build and launch on iOS (macOS/Xcode) |
| `npm run web` | Start the web target (map support is limited) |
| `npx tsc --noEmit` | Type-check the project |
| `npx expo install --check` | Check Expo dependency compatibility |
| `npm run prisma:generate` | Generate the local Prisma client |
| `npm run prisma:migrate` | Run local Prisma migrations |

## Additional reading

- [Product vision and planned features](wanderable.md)
- [Supabase Auth setup](docs/supabase-auth-setup.md)
- [Color theme](docs/wanderable-color-theme.md)
