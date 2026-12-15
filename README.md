# Nejon Tasker

A React Native / Expo task manager: tasks grouped by coloured labels, reminders at an exact time, favorites, trash, search and backup.

## Features

- **Tasks** — create, edit, check off, and drag-to-reorder tasks. Each task belongs to a **label** and can carry a reminder.
- **Labels** — colored categories that group tasks; reorderable, with their own favorite/trash state.
- **Reminders** — schedule a per-task notification at an exact date/time via `expo-notifications` (a `DATE` trigger so it fires at the exact clock time). The notification is titled with the task's label, in the label color, with the task text (long labels and texts are shortened); tapping it opens the task. The Reminders screen splits them into **Upcoming** and **Past** (already fired).
- **Favorites & Trash** — mark tasks as favorite; soft-delete to Trash with restore or permanent delete.
- **Search & label filters** — Reminders, Favorites and Trash share a toolbar (`TaskFilterBar` + `useTaskFilter`) with a text search and label chips; rows show a colored label tag.
- **Backup & Restore** — export all labels and tasks to a JSON file and import them back (`expo-file-system` / `expo-sharing` / `expo-document-picker`).
- **Settings** — language, light/dark theme, and Android shortcuts for notification, battery-optimization, and exact-alarm permissions.
- **Onboarding** — first-launch language selection followed by a feature-slides walkthrough.

**Supported languages:** English, German (`de`), Albanian (`sq`)

## Project structure

```
src/
├── app/                   # Expo Router screens
│   ├── (main)/            # Drawer + Stack: Tasks (index), Reminders, Favorites, Trash, Settings, About
│   ├── (sheets)/          # Transparent bottom sheets: edit task, add/edit label
│   └── (onboarding)/      # First-launch language selection + feature slides
├── components/            # Shared UI (AppScreen, TaskItem, CustomPicker, ColorPicker, BackupSection, …)
├── constants/             # Colors, translations.ts (i18n strings)
├── db/                    # SQLite: database.ts (schema/setup), task.repo.ts, label.repo.ts
├── hooks/                 # Root use*Sync hooks (notifications, auto modals, ads, …), useTaskFilter, useKeyboard
├── services/              # backupService (JSON export/import), storeUpdateService, adsService, notificationsService
├── store/                 # Zustand stores
├── types/                 # TypeScript interfaces (task, label)
└── utils/                 # Pure utility functions (dates, misc)
assets/
└── icons/                 # App, notification, and splash icons
```

How the parts work together is in [docs/architecture.md](docs/architecture.md).

## Prerequisites

- **Node.js** and **npm** installed
- **Android Studio** with SDK & emulator configured
- **Java JDK 17**+ installed
- **Virtualization enabled** in BIOS/UEFI
- **ADB** accessible from terminal (`adb devices`)

## Quick start

```bash
npm install
npx expo start
```

Press `a` to open on Android emulator, or `i` for iOS simulator.

> Native modules (SQLite, notifications, reanimated, gesture-handler, draggable list) require the **dev client** — Expo Go can only run pure-JS changes. See [docs/release.md](docs/release.md).

```bash
npx tsc --noEmit       # types
npm run lint           # lint
```

There are no tests; see [docs/testing.md](docs/testing.md).

## Builds and releases

```bash
npx expo prebuild --clean   # regenerate android/ after a change to app.json or a native package
npm run build:apk           # signed release APK, for a phone or testers
npm run build:aab           # signed release AAB, for Play Console
eas build --profile production --platform android   # production build for Play
```

Before a release, check for Expo and package updates. Versions, signing, OTA updates and the full checklist are in [docs/release.md](docs/release.md).

## Docs

| File | What's in it |
| --- | --- |
| [docs/roadmap.md](docs/roadmap.md) | Bugs to investigate, later work, future features |
| [docs/architecture.md](docs/architecture.md) | Routing, data (SQLite + Zustand), notifications, backup, auto modals, i18n, known issues |
| [docs/testing.md](docs/testing.md) | Checks and testing on the phone |
| [docs/release.md](docs/release.md) | Before a release, versions, builds, signing, permissions, logs, build errors, OTA updates, package updates |
| [CLAUDE.md](CLAUDE.md) | Working notes for Claude Code, and how we work |
