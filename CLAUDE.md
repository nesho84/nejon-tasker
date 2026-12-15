# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Docs

`docs/` holds the project documents: `roadmap.md` (bugs to investigate, later work, future features),
`architecture.md`, `testing.md` and `release.md`. Keep them current in the same change. How we work is the last section of this file.

## Critical: Expo SDK version

This project is on **Expo SDK 58 / React Native 0.88 / React 19.3**. Expo APIs change between
major versions — consult the versioned docs at https://docs.expo.dev/versions/v58.0.0/ before
writing any Expo/RN code (see `AGENTS.md`). Do not assume APIs from other SDK versions.

## Commands

```bash
npm run lint                 # expo lint (eslint-config-expo, flat config)
npx tsc --noEmit             # typecheck (strict mode is on)

npx expo start               # Metro for Expo Go (JS-only, no native modules)
npx expo run:android         # build + install dev-client APK (needed for native modules)
npx expo prebuild --clean    # regenerate android/ after native config changes
```

Native modules (`expo-sqlite`, `expo-notifications`, `expo-battery`, `expo-intent-launcher`,
`react-native-reanimated`, `react-native-gesture-handler`,
`react-native-draggable-flatlist`)
**do not work in Expo Go** — use the dev client. There is no Jest suite; verify with
`npx tsc --noEmit` and `npm run lint`. See `docs/release.md` for the full build/EAS/OTA workflow.

## Path aliases

- `@/*` → `src/*`
- `@/assets/*` → `assets/*`

## Architecture

Detailed architecture (data layer, stores, routing, notifications, backup) lives in `docs/architecture.md`
— read it before making cross-cutting changes. Key points to internalize:

- **Routing** is Expo Router (file-based). `src/app/_layout.tsx` initializes SQLite and loads the
  task/label stores *before* rendering (shows `AppLoading` until ready), then gates the app behind
  `onboardingStore.onboardingComplete` using `<Stack.Protected>`. Route groups: `(main)`
  (a `react-native-drawer-layout` Drawer over a Stack), `(sheets)` (transparent bottom sheets),
  `(onboarding)`.

- **Data is two-tier.** Domain data (tasks, labels) lives in **SQLite** (`expo-sqlite`, `tasks.db`):
  `src/db/database.ts` owns the schema/`setupDatabase`, `task.repo.ts` / `label.repo.ts` own the
  queries. The Zustand stores `taskStore` / `labelStore` are in-memory caches that load from the
  repos at startup (`loadTasks` / `loadLabels` in `RootLayout`) and **write through to SQLite on
  every mutation**. Components read stores; stores call repos — never query SQLite from a component.

- **Settings stores** (`themeStore`, `languageStore`, `onboardingStore`, `autoModalsStore`) are persisted with Zustand's
  `persist` middleware + **expo-sqlite's kv-store** via the `kvStorage` adapter in
  `src/store/storage.ts` (its own `ExpoSQLiteStorage` db file, separate from `tasks.db`).
  Hydration is **async** — anything reading a persisted value at startup must wait for that store's `isReady`.
  Writes are **sync** (`setItemSync` / `removeItemSync`) on purpose: kv-store's async writes can finish out of
  order, so two quick `set()` calls could persist the older state. Don't switch them back to async.

- **Sync hooks** (`src/hooks/use*Sync.ts`) are all invoked once in `RootLayout`, return nothing, and own
  the app-wide side effects (notification taps, auto modals, device settings, ads). Put
  cross-cutting reactive effects here, not in screens. Hooks used inside a screen that **return data**
  (e.g. `useTaskFilter`) use a plain `useX` name and a named export, like every other hook.

- **Auto modals** (Store update, Enable notifications, Store review) share `autoModalsStore`; the rules and the
  startup order live in `useAutoModalsSync`. See `docs/architecture.md` "Auto modals".

- **Notifications** use **expo-notifications** (not notifee). `useNotificationsSync` (`src/hooks`) owns
  permission requests, the task-reminder scheduler (a `DATE` trigger so Android fires at the exact
  clock time), and the Android settings deep-links: battery-optimization (status read via
  `expo-battery.isBatteryOptimizationEnabledAsync()`, opened via `expo-intent-launcher`) and the
  exact-alarm screen. Exact alarms need `SCHEDULE_EXACT_ALARM`; reliable Doze delivery needs the
  battery-optimization exemption. `USE_EXACT_ALARM` is deliberately **not** declared (it would lock
  the alarm toggle on and is Play-restricted).

- **Backup** (`src/services/backupService.ts`) exports/imports a JSON snapshot of labels + tasks via
  `expo-file-system` / `expo-sharing` / `expo-document-picker`.

- **i18n**: `languageStore` holds the active language; strings live in `src/constants/translations.ts`
  (one file, per-language objects). Supported: English, German (`de`), Albanian (`sq`).

- **Shared screen frame**: wrap new screens in `src/components/AppScreen.tsx` (StatusBar +
  `SafeAreaView edges={['left','right']}` + NavigationBar style). Do **not** add a `bottom` safe-area
  edge — apply the bottom inset to scroll/list content via `useSafeAreaInsets()`
  (`paddingBottom: insets.bottom + N`), matching `about.tsx` and the list screens.

- **Drag-to-reorder** (tasks in `tasks.tsx`, labels in `LabelList.tsx`) uses
  `react-native-draggable-flatlist` 4.0.3. It is poorly maintained and lags behind RN: RN 0.88 removed
  `InteractionManager`, which it still calls, so `_layout.tsx` has a **TEMP shim** (rAF, mirrors
  upstream PR #628). Remove the shim once a release includes that fix. Its Reanimated
  "Dependencies should only be used on the web" dev warning is harmless.
  **Known bug (Nov 2026, not fixed): a row gets stuck active.** The cause, the repro, the fix and the
  `react-native-reorderable-list` migration notes are in `docs/architecture.md`, "Known issues".

## How we work

**Steps**

- Explain first: what changes, what else it touches, how it's tested. Change code only after "go ahead". Ask in chat.
- One change at a time: change, test on the phone, wait for an OK, then the next one. This holds even when several changes are approved together.
- A question ("why is X like this?") is not a request to change X. If the code is right, explain it and leave it.
- Handle side findings right away, in the same round. Don't drip-feed them: find the root cause, check the whole feature, then write one summary.

**Git**

- Claude commits only when asked. "Commit and push so I can review" means a new feature branch.
- Commit messages are short: `type(scope): text`. The scope names the exact module (`task-store`, not `store`). No attribution lines.
- Releases: a patch bump that rolls over after 9 (2.1.9 → 2.2.0), with versionCode and buildNumber +1. Make one "New Version X (code)" commit that includes package-lock's own version fields, and an annotated tag X. See [docs/release.md](docs/release.md).
- Use EAS only for production builds; test builds run locally (`npx expo run:android`). The developer runs long builds (prebuild, gradle, release) in their own terminal.
- OTA updates go only to a runtime version that is already live on Play. A git tag doesn't mean it's released.

**Checking**

- There are no tests (no Jest setup, on purpose): check with `npx tsc --noEmit`, `npm run lint` and the phone.
- Before calling a change done, grep the whole repo for every renamed or removed name.
- One bug found means checking every similar place for it, including fast and double taps.
- Test on the phone the way people use the app: offline, force-stop, fresh setup, rotation, typing letter by letter, another keyboard. See [docs/testing.md](docs/testing.md).
- Report a known weakness first, as a flaw, never as "passed" or "harmless".
- Check the official docs and upstream issues before proposing a fix. A name found in `node_modules` proves it exists, not that it's the right fix.
- Check iOS behaviour in the code too, even without an iOS build.

**Code**

- Follow the pattern the repo already uses. Smallest diff in one place; no new helper file for a small fix.
- Types go below the imports. Keep comments short. Use bracketed `if`s, no chained ternaries, no throwaway locals.
- Keep try/catch with a `console.error` in handlers. Don't add guards for cases that can't happen today.
- Buttons: one that waits for a request stays locked until it's done; a once-only action locks after the first tap; data already on the phone needs no lock.
- Debug-only files live in `src/debug/`, with short names. The debug panel ships in release (5 taps on the About version), so never hide it behind `__DEV__`.
- Prayer and Tasker share some features (ads, the debug tab, the auto modals). Port a feature by adding the missing parts to the other app; never delete from either without asking. Comments never name the other repo.

**Words and design**

- Say px, not dp, and "modal", not popup. The Expo Router routes in `(sheets)` are "bottom sheets".
- Albanian is the reference language: native and short, informal "ti". Software loanwords ("Update") are fine.
- The developer's mockups are the spec. A style asked for one view must not leak into the others.
