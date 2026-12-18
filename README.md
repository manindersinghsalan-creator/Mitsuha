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

## Discord presence on Android (bot bridge)

Android cannot publish standard Discord Rich Presence to your personal profile. The Android build instead supports an optional **Discord bot presence** bridge: the bot shows “Listening to [track — artist]”. This is the bot's status, not your personal account status.

### Configure the bot and bridge

1. In the Discord Developer Portal, open the application whose ID you provided, create its **Bot**, reset/copy the bot token, and invite that bot to a server where you want its status visible. Do not send the bot token in chat or put it in the APK.
2. Copy `discord-bridge/.env.example` to `discord-bridge/.env`. Set `DISCORD_BOT_TOKEN` and replace `ALEX_MUSIC_BRIDGE_KEY` with a random secret generated on your machine (for example `openssl rand -hex 32`). Keep `.env` private; it is git-ignored.
3. Deploy the bridge on a server reachable by the phone over HTTPS. Configure its environment variables from `.env`; set `ALEX_MUSIC_ALLOWED_ORIGINS` to include `https://localhost,capacitor://localhost` for the Capacitor Android WebView. The bridge listens on port `8787` by default.
4. To run it locally for development, use `npm ci` then `npm run discord:bridge`. The bot token stays in the bridge process, never in the Android app.
5. In Android Alex Music, tap **D**, enter the HTTPS base URL of the bridge and the bridge access key, tap **Save & test connection**, then enable bot presence.

The APK stores only the bridge URL and its access key on-device. Use HTTPS and keep the bridge key private. The sample/demo player state is sent to the bot. Spotify's embedded player's playback state is controlled by Spotify and is not currently synchronized. The optional desktop RPC helper is still available separately with `npm run discord:rpc`; that one requires Discord desktop on the same computer and also cannot run inside Android.

## Android APK

The Android wrapper builds an installable debug APK. After each push, the `Build Android APK` workflow publishes **Alex-Music-Android-debug** under the run's **Artifacts** section. Download and extract it to get `app-debug.apk`.

To build locally, install Node 22, Java 21, and Android SDK 36, then run:

```sh
npm ci
npm run android:debug
```

The output is `android/app/build/outputs/apk/debug/app-debug.apk`. This is a debug-signed sideload build, not a Play Store release.
