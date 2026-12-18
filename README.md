# Mitsuha

A responsive, Discord-inspired community chat UI prototype with a warm red accent theme.

## Run locally

Open `index.html` in a browser, or start a local static server:

```sh
python3 -m http.server 4173
```

The web UI includes a server rail, channel navigation, chat timeline, member list, responsive layouts, message composer, local message sending, search, and clickable reactions.

## Android APK

This project has a Capacitor Android wrapper. With Node 22, Java 21, and Android SDK 36 installed:

```sh
npm ci
npm run android:debug
```

The installable debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. The `Build Android APK` GitHub Actions workflow also uploads this APK as the `Mitsuha-Android-debug` artifact after a push or manual run. It is a debug-signed APK for testing/sideloading, not a Play Store release build.

## The Campfire

The Campfire is a free, community-first progress and rewards loop: members claim Kindling for community quests, work toward shared events, and redeem earned points for profile cosmetics. Kindling cannot be purchased or traded. Progress and claims are stored locally in the browser for this prototype.
