# TideNest for macOS · 2.4.5 preview

Use the [Web client](../../README.md) with no Swift toolchain, or build this optional desktop host. Both load the same Three.js villa, VRM and chibi characters, work views, mini-games and local Node service. Changes made in the shared modules appear in the next Mac build.

Open Tasks to create, inspect or bulk edit tasks in a bound workspace. Writes require confirmation. Copy the daily brief directly from its panel. The shared FM player supports a session-only local queue and an Apple Music browser.

## Build and run

Use a macOS 14+ Mac, Apple command line tools, a Git checkout, npm, and a standalone macOS Node.js distribution for the build machine's architecture. Use a supported Node.js release that satisfies the project requirements. The build copies the distribution's binary and license. A binary linked to external Homebrew libraries will be rejected.

From the repository root, with the standalone Node binary on PATH, run

```sh
npm ci
NODE_RUNTIME="$(command -v node)" npm run build:mac
npm run test:mac -- --webview
open dist/TideNest.app
```

Set `NODE_LICENSE` if the Node license is outside the parent of the binary's directory. The build produces an ad-hoc signed local app for the current architecture. It has no Developer ID signing or notarization. The app embeds Node, the two runtime JS dependencies, tracked public assets and the service code. Credentials, workspace data, repository history and development tools stay out of the bundle.

The self-test reads a bundled reaction, decodes each chime, starts an isolated demo on a temporary port and checks the served resources. The optional WebKit check loads the villa in a hidden view with a temporary storage profile. It injects one simulated blocker after the initial demo snapshot, then checks that the native bridge receives one alert and one speech request containing the task title. Neither test plays audio. To also exercise Escape in an actual full-screen Space, run `npm run test:mac -- --webview --fullscreen`. This briefly brings an isolated demo window to the foreground and sends two Escape key events to that window. Run `npm test` for shared behavior, including native bridge fallback and cancellation.

## Music

Press **M → Apple Music → Connect to Music**. TideNest opens the Mac Music app if needed. Allow Automation when prompted. To restore access, use System Settings → Privacy & Security → Automation → TideNest. [Preview with a simulated song](../../docs/tidenest/previews/mac-music.png)

The lounge and the radio follow track changes. Playback controls, volume and the sleep timer now target Music. The seek bar appears for tracks with a position and duration. Artwork is optional. Character voices temporarily lower the active player (internal or connected Music) to about 25% of its previous volume. Playback volume returns after the last voice ends, respecting manual adjustments. Animal sounds, object effects and notification tones do not trigger this. System volume stays unchanged. Choose Piano or Global on the Apple Music tab to open a stream in Music. Selecting a track on another shelf pauses linked playback.

If there's no queue, pick a playlist in Library to start playback. Radio and Picks include fixed Apple Music links. An arrow opens the item in Music, where you may need to press Play. For You requests personal recommendations on demand. This requires an Apple Music account, MusicKit authorization and a MusicKit-enabled App ID. Ad-hoc builds can use the Music Home shortcut when recommendations are unavailable.

Disconnecting, reloading or quitting leaves Music playing. Connect again in the next session. Track metadata and cover thumbnails stay in the local app.

The normal WebKit self-test uses simulated Music responses. For an optional read-only check with Music already open, run `npm run test:mac -- --music-read`. This may request Automation permission. The check reports whether playback state, track information, position and artwork are available without printing song details or changing playback.

## Controls and data

[中文使用说明与验证范围](../../docs/tidenest/25-desktop.md)

- Closing the window keeps the app running. Use the waves icon in the menu bar or the Dock to reopen it. The menu offers Tasks, a floating window, native mute, optional login launch and an optional global ⌥⌘T shortcut. Keep the app in a stable location for login launch.
- Background system notifications are opt-in. The local service emits only an event category through its output pipe. Demo and baseline snapshots stay silent. No task titles or people appear in the OS alert. Click to open Tasks.
- Hidden windows stop the Three.js render loop. Mini mode skips contact shading and caps pixel ratio without overwriting saved preferences.

- **⇧⌘P** switches between the main window and a compact floating window. **⌃⌘F** and the in-game full-screen button toggle the macOS window. Escape dismisses panels or releases mouse look while keeping full screen. During a walk, Tab releases the cursor and L recaptures it. Holding X opens the system wheel. Adjust mouse sensitivity in Settings → Weather → Immersive walk. **⌘Q** quits and stops the app's local service.
- The host reserves `127.0.0.1:3176` and only attaches after its own child process has started. Another instance on this port prevents launch. Keep the Web server on a different port.
- The first launch uses demo data. To bind a real team, sign in to the Multica CLI separately and open Settings → Workspace. The app looks for the CLI in standard system directories, /opt/homebrew/bin, /usr/local/bin and ~/.local/bin. Binding information lives under ~/Library/Application Support/TideNest/data. The Web browser and desktop host keep separate preferences. The Tasks badge counts unread alerts only. Read chat history in the member drawer. Select a task in Tasks to edit it. The member drawer and workspace settings also offer shortcuts. This session locks after 30 minutes or when closed. The dedicated sandbox still uses Web launch modes.
- The native audio path handles alert tones, packaged speech clips and installed system voices. Playback can continue after focus changes. System notifications use local service events directly. Speech requests still rely on WebKit scheduling. Old Forge stations use AVPlayer on Mac with a Web player fallback. Environmental sounds use the shared Web player. Quitting or sleeping the Mac interrupts delivery.
- The native window uses WKWebView and WebGL. Desktop graphics performance needs measurement on the target hardware. This preview does not include a Metal renderer, Windows package, system notification delivery after quit, or a background daemon.

### Team overview and reply speech

Open **Team overview** from Members or Tasks in a connected local workspace. Select a person to inspect the latest run, ask a follow-up or locate them in the villa. The face-to-face view shows recent steps when Multica supplies a task ID for the current turn. Expand the activity line for up to 20 entries.

With dialogue narration enabled and the sound source on Auto, new chat replies use the selected character’s Azure voice first. Only the matched reply excerpt (up to 180 characters) goes to Azure. Charges may apply. Speech falls back to installed voices if synthesis is unavailable. Choose system voice or launch with `TIDENEST_SPEECH_DISABLED=1` to avoid cloud requests.

The app reads Azure settings from its launch environment or `~/Library/Application Support/TideNest/.env.azure`. A development build running from this repo’s `dist/` can also use the project’s `.env.azure` when the Application Support file is absent. Set `AZURE_SPEECH_REGION` and `AZURE_SPEECH_KEY` and restart the app. Keep this file private. The build never copies it into the app.
