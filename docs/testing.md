# Testing

How Nejon Tasker is tested. There is no Jest setup, on purpose: the checks below catch type and lint errors, and the phone shows the app works.

## Commands

```bash
npx tsc --noEmit             # typecheck (strict mode is on)
npm run lint                 # expo lint
```

## On the phone

Every change is tried on the phone, together with the cases that apply to it.

### Setup

- **Use the dev client** (`npx expo run:android`) and Metro (`npx expo start`).
  - Never start Metro with `CI=1`: it turns off file watching, and reloads then serve stale code.
  - If port 8081 is taken, start on a free port.
  - Run `adb reverse tcp:8081 tcp:8081`. It is lost when the USB cable reconnects.
- **After an edit, Fast Refresh updates the app.** Don't force-stop it.
- **Reload without touching the phone:** send `{"version":2,"method":"reload"}` over a WebSocket to `ws://localhost:8081/message`.
- **App logs:** `adb logcat -s ReactNativeJS`.
- **Finding buttons:** `adb shell uiautomator dump` lists their text and bounds.
- **Test data:** the debug panel (5 taps on the About version) has "Seed dummy data" and "Clear all data".

### The cases to try

| Case | How |
| --- | --- |
| Offline | Wi-Fi and mobile data off. Tasks, labels and reminders work without the internet; check the ad banner and "Check for update" |
| Closed app | `adb shell am force-stop com.nejon.nejontasker`, then wait for a reminder and tap it (cold start opens the task) |
| Alarms | `adb shell dumpsys alarm` lists the planned alarms; count them before and after |
| Fast taps | tap every button that sends a request several times quickly; it must run once |
| Drag-to-reorder | drag tasks and labels, also dropping a row back in its own spot (see "Known issues" in [architecture.md](architecture.md)) |
| Rotation | auto-rotate on, every screen and bottom sheet in landscape |
| Language | switch the language, then check the long one (German) |
| Typing | type letter by letter, also with another keyboard, not only whole words |
| Backup and restore | export, then import the file back; also a wrong file |
| Fresh setup | the onboarding from the start (on an emulator, or a phone whose data may be lost) |

### Reminders

- **Firing test reminders:** the debug panel's "Test Reminder on a Task" sets a real reminder on the open task with the longest text. "Test Reminder (kill app)" leaves time to swipe the app away before it fires.
- **Scheduled reminders:** "Show 'Scheduled Notifications' JSON" in the debug panel lists the channels, the planned notifications and the permissions.

### Before calling a change done

1. `npx tsc --noEmit` and `npm run lint` are clean.
2. The whole repo has been searched for every renamed or removed name.
3. The change has been tried on the phone, with the failure cases that apply.
4. iOS has been checked in the code.
5. Known weaknesses have been reported first.
