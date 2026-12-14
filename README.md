# GZCLP Tracker

A native iOS/Android app for [GZCLP](https://www.reddit.com/r/gzcl/wiki/gzclp) — Cody Lefever's
linear progression program. Built with Expo and React Native to be used one-handed between sets.

The app is a port of the original offline PWA. The progression engine, program definition, plate
math, strength standards, and backup format are the same.

## What it does

- **Fixed 4-day GZCLP rotation** (A1 / B1 / A2 / B2) with T1, T2, and T3 work.
- **Overview** of the next four workouts, with schemes, working weights, plates per side, warmups,
  and optional strength levels.
- **Customizable T3 accessories.** Build one T3 list with a working weight, then pick which days
  run each accessory. The same exercise shares one weight everywhere.
- **Tracks current weight per lift and tier.** T1 bench and T2 bench are separate progressions.
- **Per-set rep logging.** Every set records how many reps it actually got, including the AMRAP.
  A stage is judged on total reps across all sets, so a short set is made up on the AMRAP.
- **AMRAP on the last set** of every lift, with an Epley e1RM estimate for T1/T2.
- **Optional strength levels** from [Symmetric Strength](https://symmetricstrength.com/standards)
  bodyweight-ratio tables. Add sex, bodyweight, and age in Settings; lat pulldown and T3
  accessories are not rated.
- **Automatic progression**:
  - Hit the stage's total reps → add 5 lb (upper body) or 10 lb (lower body).
  - Fall short → move to the next rep scheme at the same weight.
  - Fail the final scheme → reset to the first scheme at ~90% of the working weight.
  - T3 adds 5 lb only after 15 + 15 + 25; missing any set holds the weight.
- **Plate loading.** Enter the bar weight and how many pairs of each plate you own. Every barbell
  lift shows the plates to put on each side and warns when the rack can't make the exact jump.
- **Warmup ramps for T1 and T2.** Every lift shows the first warmup plus three ramp sets, and the
  pinned "Up next" panel follows the next warmup or set with per-side plate math. Warmups are
  optional check-offs, never affect progression, and T3 has none.
- **Rest timer** starts when you log a set. Each tier has a configurable min/max. The timer sits in
  the pinned "Up next" card, holds the next set until the minimum (or a confirmed early skip),
  warns at the maximum, and can send a local notification if the phone is locked. Settings can make
  the countdown fill the screen so it reads from across the room, with a Minimize button back to the
  compact bar.
- **Native touches:** rest haptics, screen-awake during a workout, share-sheet backup export,
  document-picker import, and `AppState` catch-up after the app was backgrounded.
- **History** of every session: sets, AMRAP reps, e1RM, warmups, and the weight earned next time.
- **Resumable sessions** — closing the app mid-workout picks up where you left off.
- **Light and dark appearance.** Follows the device by default, with a System / Light / Dark
  override in Settings.
- **Everything is local.** No account and no backend. Export/import a JSON backup from a file or a
  URL.

## The program

| Day | T1 (5×3 → 6×2 → 10×1) | T2 (3×10 → 3×8 → 3×6) | T3 (15 + 15 + 25 → +5 lb) |
| --- | ---------------------- | ---------------------- | ------------------------- |
| A1  | Squat                  | Bench Press            | Lat Pulldown              |
| B1  | Overhead Press         | Deadlift               | Barbell Row               |
| A2  | Bench Press            | Squat                  | Lat Pulldown              |
| B2  | Deadlift               | Overhead Press         | Barbell Row               |

The last set of every lift is AMRAP, and it makes up any reps missed earlier in the stage — so
2/3/3/3 on a 5×3 squat means the AMRAP needs 4 reps to reach the 15-rep total. Leave 1–2 reps in the
tank rather than grinding to failure. T1/T2 slots are fixed; each day's T3 picks and order are
edited in Settings.

## Stack

- Expo SDK 58 / React Native 0.88, New Architecture, TypeScript
- Expo Router with a custom tab bar and modals
- React context + reducer, persisted synchronously through `expo-sqlite/kv-store`
- Pure domain logic in `src/domain`, covered by Vitest
- `expo-haptics`, `expo-notifications`, `expo-keep-awake`, `expo-file-system`, `expo-sharing`,
  `expo-document-picker`
- `react-native-svg` icons and an adaptive light/dark theme built from semantic tokens in `src/theme`

## Development

```bash
npm install
npm run start          # Metro for Expo Go on the LAN; press "w" for a browser preview
npm run tunnel         # Metro for Expo Go through an ngrok tunnel (no Expo login needed)
npm run start:dev      # Metro for an installed development build
npm test               # domain/store tests (Vitest)
npm run typecheck      # tsc --noEmit
npm run lint           # oxlint
npm run doctor         # expo-doctor
npm run icons          # regenerate native app icons/splash assets
```

### Test on a phone

Expo Go is the easiest loop from a headless Linux VM:

```bash
npm run tunnel             # npx expo start --go --tunnel ngrok
# or: npm run start        # LAN, when the phone and VM share a network
```

Install **Expo Go**, open the printed `exp://…` URL, and scan/type it on the device. Local
notifications work in Expo Go; remote push is not used.

This project uses Expo SDK 58. Expo Go includes exactly one SDK per release, so if the store build
has moved to a newer SDK, install the SDK 58 client from [expo.dev/go](https://expo.dev/go) (Android
APK or iOS TestFlight link) or use an EAS development build.

### Browser preview

`npm run web` renders the same React Native components through React Native Web. It is a
development preview only — storage, haptics, notifications, and the file picker use browser
fallbacks. Native behavior must still be checked on a device.

On an aarch64 host, a local `expo export --platform android` needs `--no-bytecode` because the
bundled Hermes compiler binary is x86_64. EAS builds and Expo Go are unaffected.

### Builds

```bash
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile preview --platform android
npx eas-cli@latest build --profile preview --platform ios
```

The development profile uses `expo-dev-client`; install the resulting build on the device and
connect it to the Metro server with `npm run start:dev`. Preview and production builds do not
include the dev client. EAS requires an Expo account; iOS device/store builds also need Apple
credentials.

The bundle identifiers are placeholders (`com.joep.gzclp`). Change them in `app.json` before the
first store build. EAS handles native signing and TestFlight/Play store submission.

#### Local iOS build on a Mac (no App Store)

```bash
npx expo prebuild --platform ios
npx expo run:ios --device                       # debug build + Metro
npx expo run:ios --device --configuration Release   # standalone binary, no Metro
```

A free Apple ID works (Xcode → Settings → Accounts); profiles expire after 7 days, so repeat
`expo run:ios --device` to re-sign. The iPhone needs Developer Mode enabled and the developer
certificate trusted under Settings → General → VPN & Device Management. `/ios` and `/android` are
gitignored — treat them as generated output and make persistent native changes through config
plugins. Add `"ios": { "appleTeamId": "<TEAMID>" }` to `app.json` so automatic signing survives
`prebuild --clean`.

Personal (free) teams cannot sign the Push Notifications capability, so the `expo-notifications`
plugin is configured with `"enableRemoteNotifications": false` in `app.json`. That skips the
`aps-environment` entitlement; the app only schedules local rest-timer notifications and never asks
for a push token. Set it back to `true` only when remote push is actually added (and a paid team is
in use).

`patches/expo-dev-launcher+58.1.1.patch` is applied on install by `patch-package` (see
`postinstall`). It backports expo/expo#53668: expo-dev-launcher gates `axisBehavior` on
`compiler(>=6.4)` rather than the iOS 27.1 SDK, so it fails to compile with Xcode 27.0
(`cannot find 'axisBehavior' in scope`). Delete the patch once an SDK 58 release of
`expo-dev-launcher` contains the fix.

`node_modules/expo-sqlite/ios/sqlite3.{c,h}` do not exist until `pod install` copies them out of
`vendor/sqlite3/`. Building the pod before that makes its umbrella header resolve to the iOS SDK's
unprefixed `sqlite3.h`, which fails with dozens of `cannot find 'exsqlite3_*' in scope` errors —
and the bad clang module is cached in the *shared* `DerivedData/ModuleCache.noindex`, so it keeps
failing after `pod install` (expo/expo#53481). `expo run:ios` skips `pod install` when the Podfile
is unchanged, which is exactly what happens after `npm ci`. Recovery:

```bash
npx expo prebuild --platform ios --clean && (cd ios && pod install)
rm -rf ~/Library/Developer/Xcode/DerivedData/ModuleCache.noindex ~/Library/Developer/Xcode/DerivedData/GZCLPTracker-*
npx expo run:ios --device
```

## Migrating from the PWA

The backup format is unchanged. In the old PWA, use **Settings → Data → Export**. In the native app,
choose **Import an existing backup** on the onboarding screen (or **Settings → Data → Import file**)
and select the JSON file. `localStorage` is not shared between a browser and the native app, so the
file/URL backup is the migration path.

## Project layout

```
src/app/              Expo Router routes
  _layout.tsx         providers, splash, global summary
  (tabs)/             Workout, Overview, History, Settings
  onboarding.tsx
src/components/       screens, sheets, plate UI, settings controls
  ui/                 shared primitives (text, button, card, sheet, steppers)
src/domain/           program definition, progression, plates, warmups, e1RM, standards
src/store/            reducer, defaults, backup migration, context, rest timer provider
src/platform/         native IO adapters (SQLite, notifications, haptics, backups)
src/platform/*.web.ts browser preview fallbacks
src/theme/            semantic color tokens, typography, plate visuals, theme provider
assets/               app icon, adaptive icon, splash, notification icon
scripts/              native icon generation
```

## Notes

- All weights are pounds, rounded to 5 lb plate jumps. T3 can go down to 0 lb; T1/T2 have a 5 lb
  floor.
- Custom T3 exercises start at 45 lb and can be marked as barbell-loaded so plate math is shown;
  the "Barbell" prefix is added automatically.
- Progression is applied only when a session is finished, never mid-set.
- Resets round to the nearest 5 lb with an empty-bar floor.
- URL import fetches the same JSON backup format. Cross-origin hosts need CORS headers; GitHub
  Gists and similar raw-file endpoints work.
- Rest alerts are local notifications only. If the OS denies notification permission, the
  foreground timer and haptics still work.
