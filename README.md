# Alex Music

A mobile-first music discovery and player UI prototype with an ivory editorial layout and signature red accents. It includes featured mixes, genre chips, a recent track list, mood collections, and a floating player.

## Run locally

```sh
python3 -m http.server 4173
```

Open `http://localhost:4173` in a browser. Demo playback controls are UI-only until Spotify is connected.

## Connect Spotify

1. Create a Spotify developer app at [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) and copy its **Client ID** (never put a client secret in this front end).
2. Open Alex Music → Spotify button → paste the Client ID.
3. Copy the redirect URI shown by Alex Music and add it to the Spotify app's Redirect URIs exactly.
4. Save and connect, then sign in with Spotify. Search the Spotify catalog from the search button; selecting a result opens Spotify's official embedded player.

This uses Spotify OAuth Authorization Code with PKCE and the Web API. Tracks are not bundled or copied into this repository. Catalog availability depends on Spotify, the user's region, account, and developer-app access. Spotify embeds/streaming are served by Spotify; this app does not host audio.

## Android APK

The Android wrapper builds an installable debug APK. After each push, the `Build Android APK` workflow publishes **Alex-Music-Android-debug** under the run's **Artifacts** section. Download and extract it to get `app-debug.apk`.

To build locally, install Node 22, Java 21, and Android SDK 36, then run:

```sh
npm ci
npm run android:debug
```

The output is `android/app/build/outputs/apk/debug/app-debug.apk`. This is a debug-signed sideload build, not a Play Store release.
