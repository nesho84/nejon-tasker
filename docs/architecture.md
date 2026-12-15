# Architecture

How Nejon Tasker is built, for a developer who works on it for the first time. The features and the folder tree are in [README.md](../README.md); builds and releases in [release.md](release.md); testing in [testing.md](testing.md).

## Routing — Expo Router

File-based routing. `src/app/_layout.tsx` (`RootLayout`) first runs `setupDatabase()` and loads the
task/label stores, showing `AppLoading` until the DB is ready. It then renders `RootStack`, which uses
`Stack.Protected` to gate the app behind `onboardingComplete` — until onboarding is done, only the
onboarding flow is reachable. `(main)` is a `react-native-drawer-layout` Drawer (label list +
navigation) wrapping a Stack; `(sheets)` are transparent bottom sheets.

## Data — SQLite + Zustand (two-tier)

Domain data is stored in **SQLite** (`expo-sqlite`, database file `tasks.db`):

| Layer | Responsibility |
|---|---|
| `src/db/database.ts` | Opens the DB, defines the `labels` / `tasks` schema in `setupDatabase()` |
| `src/db/task.repo.ts`, `label.repo.ts` | All SQL queries (CRUD, reorder, soft/hard delete, restore) |
| `taskStore`, `labelStore` (Zustand) | In-memory cache loaded from the repos at startup; **writes through to SQLite on every mutation** |

Components read from the stores; stores call the repos. **Never query SQLite directly from a component.**

Settings stores are persisted separately with Zustand's `persist` middleware + **expo-sqlite's
built-in kv-store** (`expo-sqlite/kv-store`, its own `ExpoSQLiteStorage` db file — not `tasks.db`),
via the `kvStorage` adapter in `src/store/storage.ts`:

| Store | Purpose | Persistence |
|---|---|---|
| `taskStore` | Tasks cache + CRUD / reorder / favorite / trash actions | SQLite |
| `labelStore` | Labels cache + CRUD / reorder actions | SQLite |
| `themeStore` | Light / dark theme | SQLite kv-store |
| `languageStore` | Active language + translation strings | SQLite kv-store |
| `onboardingStore` | First-launch gate (`onboardingComplete`) | SQLite kv-store |
| `autoModalsStore` | State of the 3 auto modals (Store update, Notif reminder, Store review): next-show time, last show, show count, done | SQLite kv-store |

## Notifications & Reminders

Powered by **`expo-notifications`** (local notifications only — no push, no notifee). The pieces:

- **`services/notificationsService.ts`** — the Android **default** channel, and
  `scheduleNotification(task, label, tr)` with a `DATE` trigger (absolute time) so Android fires it at
  the exact clock time rather than a drifting countdown. Content: label title (over 25 chars → first 20
  + "...", like the drawer), "Task Reminder" subtext, label color, task text (trimmed, cut at 200 chars —
  the tap opens the full task), `data: { taskId }`.
- **`hooks/useNotificationsSync.ts`** (root layout's global hooks, `useNotificationsSync(isDbReady)`) — the foreground handler, and
  notification **taps**: `useLastNotificationResponse()` opens the task (label screen + edit bottom sheet), held
  until the DB is loaded and onboarding is done so cold-start taps work. Fired reminders are **kept** on
  the task — the Reminders screen shows them under **Past** until cleared or the task is checked.
- **Label rename/recolor** — `labelStore.updateLabel` calls `taskStore.rescheduleLabelReminders` so
  scheduled notifications pick up the new title/color.
- **Permission + settings deep-links** (`utils/system.ts`, via `expo-intent-launcher`): permission
  request, the battery-optimization flow (status read with
  `expo-battery.isBatteryOptimizationEnabledAsync()` → one-tap "Allow" dialog when still optimized, or
  the battery list when already exempt), the exact-alarm "Alarms & reminders" screen, and the app's
  notification settings.

Reliable delivery on Android requires both the **exact-alarm** permission and a **battery-optimization
exemption** (Doze otherwise batches/delays alarms). `USE_EXACT_ALARM` is intentionally **not** declared
(it locks the alarm toggle on and is Play-restricted) — only the user-revocable `SCHEDULE_EXACT_ALARM`.

## Backup & Restore

`src/services/backupService.ts` serializes all labels + tasks to a JSON file (saved via
`expo-file-system`, shared via `expo-sharing`) and restores from a user-picked file
(`expo-document-picker`), validating the format before importing.

## Auto modals

Three modals open on their own. Their state lives in `autoModalsStore`; the waits are constants at the
top of that file, and the rules (`canShowStoreUpdate`, `canShowNotifReminder`, `canShowStoreReview`)
live in `src/hooks/useAutoModalsSync.ts`. Each `show…Modal()` in `src/components/*Modal.tsx` only shows the
modal and records the show.

| Modal | First wait | After closing / "Later" | Stops for good |
|---|---|---|---|
| Store update | none | next launch, next launch, then every 3 days | never |
| Enable notifications | 3 days | 7 days, then 14 | after 3 shows |
| Store review (Android only) | none | 7 days | after 3 shows, "Open Store", or "Already rated" |

No auto modal opens while another modal is open.

**Launch order** (`checkAutoModalsOnStart`, once per launch after onboarding, the first device-settings
sync, and the kv-store hydration of `autoModalsStore` and `debugStore`) — at most one of:
1. **Store update** — if the store check (`checkForStoreUpdate` in `src/services/storeUpdateService.ts`, also used by
   Settings → "Check for update"; 5 s timeout, release builds only) reports
   an update and it's due. "No update" while online resets its cycle; offline, a failed check (sideloaded
   build, iOS without an AppStoreID) or a timeout change nothing.
2. **Enable notifications** — if due. Granting resets it; turning notifications off again starts the
   3-day wait. **Enable notifications** calls `requestNotificationPermission()`, which offers system
   settings when no system dialog is possible anymore.

**Store review** keeps its own trigger — the 3rd task checked on a day (`TaskItem`) — and opens there when
`canShowStoreReview()`. It also waits for a later session when Store update or Enable notifications already
showed in this one.

**Manual opens** skip the checks and aren't recorded: Store review from About (`fromAbout`), and
Settings → "Check for update" (`showStoreUpdateModal(true)`). The debug panel previews count like a real show.

## i18n

`languageStore` holds the active language; all strings live in `src/constants/translations.ts` as
per-language objects (`en` / `de` / `sq`). Components read `tr` from `languageStore`.

## Known issues

Investigated, not fixed yet. Moved here from CLAUDE.md on 15 December 2026, word for word.

### Drag-to-reorder: a row gets stuck active

**Known bug (Nov 2026, not fixed): a row gets stuck active.** Sometimes, after some drags, a long-pressed
row stays highlighted and can't be dragged or tapped until the app reloads. The likely cause is in the
library, not in our code:
- `reset()` (clears the active index and the finger offset) only runs when the list *order* changes
  (`dataHasChanged` in `DraggableFlatList.tsx`).
- A drop that keeps the same order skips it, leaving the active index and a non-zero `touchTranslate`.
- The next long-press released without moving then counts as "moved", so `onDragEnd` never fires.
  The row stays `isActive`, and our `TouchableOpacity` is `disabled` while active, so taps do nothing.

Repro: drop a task back in its own spot a few times, then long-press another and release without
moving. Fix: the migration below, or patch the library to call `reset()` after every drop.
**Alternative to switch to:** `react-native-reorderable-list` (actively maintained, already
RN 0.88-safe, FlatList-based). It supports nicer ordering: drop indicator, add/remove layout
animations and custom cell animations. Migration notes:
`drag`/`isActive` come from `useReorderableDrag()`/`useIsActive()` (needs `shouldUpdateActiveItem`),
so `taskCard` becomes a real component. `onDragEnd({ data })` becomes `onReorder({ from, to })` +
`reorderItems()`. LabelList's `activationDistance={24}` has no direct prop, so check the `panGesture`
prop. Test Android issue #66 (offsets after mid-list inserts).
