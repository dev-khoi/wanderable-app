# Wanderable Agent Notes

- `CLAUDE.md` points here. Keep repo-local agent guidance in this file.
- Trust the Expo Router files under `app/` and the scripts/config files over `README.md` wireframes.

## Product

- Preserve the core loop from `README.md` and `wanderable.md`: `Import -> Reconstruct -> Edit -> View on map -> Share`.
- The map view is the hero output. Avoid turning the app into a planner, social feed, or account-wall-first experience.

## App Shape

- This repo is one Expo app, not a monorepo. Entry is `expo-router/entry` from `package.json`.
- Global app wiring starts in `app/_layout.tsx`: gesture handler, `react-native-reanimated`, `app/global.css`, font loading, splash handling, `AppProviders`, and the root `Stack`.
- `app/(tabs)/_layout.tsx` is a headerless `Stack`, not a tab navigator. It uses `Stack.Protected` to split signed-out routes (`index`, `auth`) from signed-in routes (`trip-card`, `autoscan`, `trip-import`, `trip-view`, `trip-edit`, `highlight-edit`).
- Expo API routes use `+api` filenames. Current example: `app/api/health+api.ts`.

## Data And State

- Auth/session state lives in `lib/auth.tsx`, `lib/supabase.ts`, and `lib/supabase-auth.ts`.
- Supabase auth persistence uses MMKV via `lib/storage.ts`, not AsyncStorage.
- React Query is configured once in `lib/providers.tsx`; trip reads and edits flow through `lib/trips/hooks.ts` and `lib/trips/queries.ts`.
- If `trip-card`, `trip-view`, `trip-edit`, `highlight-edit`, or `trip-import` break, inspect the Supabase query/mutation layer before changing UI code.
- `lib/local-db.ts` only opens `wanderable.db` and enables WAL. It is not the main trip data source.
- Prisma is CLI/codegen-only here. Schema is `prisma/schema.prisma`, generated client is `generated/prisma`, and the schema currently only defines `LocalNote`.

## Native And Env Gotchas

- Required public env vars are in `.env.example`: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN`.
- `@rnmapbox/maps` is installed through the Expo config plugin in `app.json` and rendered by `components/wanderable/TripMapMapbox.tsx`.
- Real Mapbox rendering needs `EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN` and a native dev build. Expo Go cannot load the native module.
- `components/wanderable/TripMap.tsx` currently always renders the Mapbox implementation; the web/native fallback is commented out.
- The photo import flow in `app/(tabs)/trip-import.tsx` requests both `expo-image-picker` and `expo-media-library` permissions, and rejects limited library access because GPS EXIF reconstruction needs full access.

## Styling And Types

- Uniwind is wired through `metro.config.js` with CSS entry `app/global.css` and DTS output `uniwind-types.d.ts`.
- If `className` typing breaks, check `uniwind-types.d.ts`, `types/uniwind.d.ts`, and `tsconfig.json` includes before changing component code.
- Route typing is enabled with `experiments.typedRoutes` in `app.json`. If route types drift, start Expo so `.expo/types` regenerates before adding casts.
- Use `constants/wanderableTheme.ts` for app colors/tokens instead of ad hoc hex values.

## Commands

- Package manager: `npm` only.
- Install: `npm install`
- Dev server: `npm run start`
- Native run: `npm run ios`, `npm run android`
- Web run: `npm run web`
- Typecheck: `npx tsc --noEmit`
- Expo dependency sanity check after dependency/plugin changes: `npx expo install --check`
- Prisma generate after schema edits: `npm run prisma:generate`
- Prisma migrate for local schema work: `npm run prisma:migrate`

## Verification

- Default verification is `npx tsc --noEmit`.
- After Prisma schema edits, run `npm run prisma:generate` before typechecking.
- There are currently no repo lint, test, or CI workflow files. Do not claim those checks were run unless you add them.
