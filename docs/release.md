# Builds and releases

How to build, sign, version and ship Nejon Tasker, and how to keep its packages up to date.

## Before a release

1. **Check for updates, every time:**
   - `npx expo install --check` lists Expo and the packages Expo pins whose versions moved. Expo's patch releases bring fixes; take them with `npx expo install --fix`.
   - `npm outdated` lists the rest. Update them by the rules in "Dependency Update Workflow" below.
   - Then `npx expo-doctor`.
2. **Checks:** `npx tsc --noEmit` and `npm run lint` (there are no tests).
3. **If anything native changed** (a package with native code, `app.json`): `npx expo prebuild --clean`, a new dev build and a test on the phone.
4. **Version and build number:** see "Versions".

## Versions

- **Version:** a patch bump that rolls over after 9 (2.1.9 → 2.2.0).
- **Build number:** `versionCode` (Android) and `buildNumber` (iOS) go up by 1 for every store build and are always equal.
- **One commit,** "New Version X (code)", changes `app.json`, `package.json` and package-lock's own two version fields. Then add an annotated tag X.
- `eas.json` uses `appVersionSource: "local"`, so EAS takes these numbers from `app.json`.
- **OTA updates don't change** the version or the build number.

## Build & Development

### 1. Expo Go (JS-only, no native modules)

```bash
npx expo start
# Press 'a'
```

> ❌ Cannot use custom native modules (SQLite, notifications, etc.)

---

### 2. Dev Client (custom native modules + hot reload)

```bash
npx expo prebuild --clean   # generate android/ (and ios/)
npx expo run:android        # build debug APK and install
npx expo start              # start Metro, then press 's' → 'a'
```

- Only rerun `npx expo run:android` when native code/config changes (new packages, permissions, `app.json`).
- Manual install: `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`

---

### 3. Local Release Build (signed, same as EAS)

Signed with the upload key from `credentials.json` (see [Local Signing](#local-signing)).

```bash
npm run build:aab   # AAB for Play Console upload
npm run build:apk   # APK to install on a phone or share
```

| Command | Output | Use |
|---|---|---|
| `build:aab` | `android/app/build/outputs/bundle/release/app-release.aab` | Play upload (Play only accepts AABs) |
| `build:apk` | `android/app/build/outputs/apk/release/app-release.apk` | `adb install -r <apk>` / testers |

Both run `scripts/build-release.js`: `expo prebuild --clean`, then Gradle (`bundleRelease` /
`assembleRelease`) with `.env.local` loaded if present. Prebuild asks before continuing if there
are uncommitted changes.

Build + install on a connected phone in one step: `npx expo run:android --variant release`.

Check the signature (SHA-1 must match Play's **Upload key certificate**):

```powershell
keytool -printcert -jarfile android\app\build\outputs\bundle\release\app-release.aab
& "$env:LOCALAPPDATA\Android\Sdk\build-tools\37.0.0\apksigner.bat" verify --print-certs android\app\build\outputs\apk\release\app-release.apk
```

APKs use the v2/v3 signature scheme, which `keytool` can't always read, so check APKs with `apksigner`.

> ❌ No hot reload — ✅ Useful for testing production behavior

> ⚠️ The dev client is signed with the debug key, release builds with the upload key. Android
> won't update an app with a build signed by a different key, so switching the same phone between
> them needs `adb uninstall com.nejon.nejontasker` first (clears app data). The Play version is
> signed by Google, so it needs an uninstall too.

---

### 4. EAS Cloud Build (store submission)

```bash
npm install -g eas-cli
eas login
```

| Profile | Command | Output |
|---|---|---|
| Development APK | `eas build --profile development --platform android` | `.apk` |
| Release APK | `eas build --profile release-apk --platform android` | `.apk` |
| Preview (AAB) | `eas build --profile preview --platform android` | `.aab` |
| Production | `eas build --profile production --platform android` | `.aab` (store) |

---

## Key Points

| Mode | Hot Reload | Native Modules | Use Case |
|---|---|---|---|
| Expo Go | ✅ | ❌ | Quick JS testing |
| Dev Client | ✅ | ✅ | Active development |
| Release APK/AAB | ❌ | ✅ | QA / Play upload (signed) |
| EAS Build | ❌ | ✅ | Store submission |

- **Press `s`** after `npx expo start` to switch from Expo Go to the installed dev client, then **`a`** to launch on Android.
- **Tip:** Enable **Quick Boot** in AVD Manager and store AVDs on an SSD for faster emulator startup.


## Local Signing

Local release builds are signed with the same **upload key** EAS uses, so Play accepts AABs built
on this PC. The key exists in three places: Expo's servers (used by `eas build`), this project
folder (used by local builds), and a personal backup.

| File | Content | Git |
|---|---|---|
| `credentials.json` | keystore path, alias, passwords | ignored |
| `credentials/android/keystore.jks` | the upload key | ignored |

**One-time setup** (interactive, run in a terminal):

```bash
eas credentials -p android
# → production → "credentials.json: Upload/Download credentials between EAS servers and your local json"
# → "Download credentials from EAS to credentials.json"
```

**How it works:** `src/plugins/withReleaseSigning.js` appends a block to the generated
`android/app/build.gradle` that reads `credentials.json` at build time, so no password is copied
into generated files. Without the file (e.g. on EAS), nothing changes and EAS signs as before.
`eas.json` keeps the default `credentialsSource: "remote"`.

**Check a build's signature:**

```bash
keytool -printcert -jarfile android/app/build/outputs/bundle/release/app-release.aab
```

The SHA-1 must match Play Console → **Test and release → App integrity → Upload key certificate**
(not the App signing key, which is Google's).

**Rules:**
- Never commit `credentials.json` or the `.jks`. Keep a backup in a password manager.
- If the upload key is ever reset, update **both** copies: the local files, and EAS via
  `eas credentials` → "Upload credentials from credentials.json to EAS".
- A lost upload key is recoverable: Play App Signing lets Google reset it (72 h wait).

---

## Android Permissions

| Permission | Why |
|---|---|
| `POST_NOTIFICATIONS` | Display task-reminder notifications (Android 13+) |
| `SCHEDULE_EXACT_ALARM` | Fire reminders at the exact scheduled time (Android 12+); user-revocable |
| `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` | Show the one-tap battery-optimization "Allow" dialog |
| `READ_EXTERNAL_STORAGE` / `WRITE_EXTERNAL_STORAGE` | Save/read JSON backup files (scoped to ≤ API 32) |

> **Battery optimization:** reminders can fire late or not at all under Doze. The Settings screen reads
> the exemption state (`expo-battery`) and either shows the one-tap allow dialog or opens the
> battery-optimization list so the user can exclude the app — required for reliable exact-alarm delivery
> on many OEMs.

---

## Getting Device Logs

### Android

```bash
adb logcat -c                                    # clear logs
adb logcat | grep -i "error\|exception\|fatal"   # filtered output
adb logcat -v time *:E *:F                       # timestamped errors/fatals
adb logcat > crash_log.txt                       # log to file (Ctrl+C to stop)
adb logcat *:S ReactNative:V ReactNativeJS:V     # React Native specific
```

### iOS

Xcode → **Window → Devices and Simulators → View Device Logs**

---

## Common Build Errors

### `Unable to delete file '...classes.jar'` (Windows file lock)

**Symptom:**
```
Execution failed for task ':expo-modules-core:bundleLibCompileToJarDebug'.
> Unable to delete file '...\classes.jar'
```

**Cause:** A Gradle daemon or Java process is holding a lock on a build artifact from a previous build.

**Fix:**
```bash
# 1. Stop all Gradle daemons
cd android && ./gradlew --stop && cd ..

# 2. Kill any remaining Java processes (run in a regular terminal, not Git Bash)
taskkill /F /IM java.exe

# 3. Retry the build
npx expo run:android
```

---

## OTA Updates (EAS Update)

This app uses **EAS Update** (`expo-updates`) to ship JS/asset changes without a full store release.

### How It Works

- `expo-updates` checks `updates.url` on launch (`runtimeVersion` policy: `appVersion`)
- The app sends its `channel` and `runtimeVersion` to the server
- If a matching update exists, it downloads and applies on next launch (`checkAutomatically: "ON_LOAD"`). There is no JS hook
  that reloads mid-session — that would restart the app during onboarding or a modal
- **Only JS and assets change** — native changes still require a full build

### Publishing an Update

> Do **not** bump `version` or `versionCode` for OTA — those are for store releases only.

```bash
# All platforms
eas update --branch production --platform all --message "fix: description"

# Android only
eas update --branch production --platform android --message "fix: description"
```

### Rules

- OTA works only when `runtimeVersion` matches the installed build
- Native code changes (new packages, permissions, `android/` edits) require a full EAS build
- After a full EAS build, resume publishing OTA updates as normal

---

## Dependency Update Workflow

### Workflow A — Careful (recommended for native-heavy projects)

```bash
# 0. Backup
git add . && git commit -m "Backup before update"

# 1. Check outdated
npx ncu --dep dev   # devDependencies only
npx ncu             # all packages

# 2. Update devDependencies (safe)
npx ncu --dep dev -u && npm install

# 3. Update native packages — patch/minor only, one at a time
npm install <pkg>@latest

# 4. Clear caches and verify
rm -rf node_modules android package-lock.json
npm cache clean --force
npm install
npx expo-doctor
npx expo start -c
```

> If `SocketTimeoutException` on Metro connect: `npx expo start -c --tunnel`

### Workflow B — Expo-first (simpler)

```bash
# 0. Backup
git add . && git commit -m "Backup before update"

# 1. Update all packages
npx npm-check-updates -u && npm install

# 2. Let Expo fix compatibility
npx expo-doctor
npx expo install --check

# 3. Clear caches
rm -rf node_modules android package-lock.json
npm cache clean --force
npm install && npx expo start -c
```

To pin a package Expo keeps flagging, add it to `package.json`:

```json
"expo": {
  "install": {
    "exclude": ["<package-name>"]
  }
}
```

### Rules of Thumb

| Package Type | Update Rule |
|---|---|
| DevDependencies | Update freely |
| Pure JS packages | Update freely |
| Native/community packages | Minor/patch only — test builds |
| Expo SDK & core | `npx expo install --check` / SDK upgrade only — never bump manually |

**Ads (`react-native-google-mobile-ads`) stay on 17.4.0**, the same as Prayer. A newer version once had to be rolled back (a Kotlin mismatch with `play-services-ads`), and 17.5+ brings new native SDKs. Update it only on its own, with a dev build and a check of the banner and the consent form.

### Temporary workarounds — remove when fixed upstream

- **react-native-screens: taps die after rotation** ([#4551](https://github.com/software-mansion/react-native-screens/issues/4551)).
  On 4.26.x, rotating while a screen with a native header (e.g. Home) is covered, then going back to it,
  leaves it measured ~one header height off — presses show feedback but `onPress` never fires.
  Worked around in `src/app/_layout.tsx` with
  `featureFlags.experiment.androidResetScreenShadowStateOnOrientationChangeEnabled = false`.
  **When updating `react-native-screens`, check whether the release includes
  [PR #4760](https://github.com/software-mansion/react-native-screens/pull/4760); if yes, delete those lines**,
  rebuild, and re-test: open Reminders from Home, rotate, go back, tap a label card.
