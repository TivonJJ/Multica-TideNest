# TideNest for macOS · 2.4.5 preview

Use the [Web client](../../README.md) with no Swift toolchain, or build this optional desktop host. Both load the same Three.js villa, VRM and chibi characters, work views, mini-games and local Node service. Changes made in the shared modules appear in the next Mac build.

Open Tasks to create, inspect or bulk edit tasks in a bound workspace. Writes require confirmation. Copy the daily brief directly from its panel. The shared FM player supports a session-only local queue and an independent ambience mix.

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

## Controls and data

[中文使用说明与验证范围](../../docs/tidenest/25-desktop.md)

- Closing the window keeps the app running. Use the waves icon in the menu bar or the Dock to reopen it. The menu offers Tasks, a floating window, native mute, optional login launch and an optional global ⌥⌘T shortcut. Keep the app in a stable location for login launch.
- Background system notifications are opt-in. The local service emits only an event category through its output pipe. Demo and baseline snapshots stay silent. No task titles or people appear in the OS alert. Click to open Tasks.
- Hidden windows stop the Three.js render loop. Mini mode skips contact shading and caps pixel ratio without overwriting saved preferences.

- **⇧⌘P** switches between the main window and a compact floating window. **⌃⌘F** and the in-game full-screen button toggle the macOS window. Escape dismisses panels or releases mouse look while keeping full screen. During a walk, Tab releases the cursor and L recaptures it. Holding X opens the system wheel. Adjust mouse sensitivity in Settings → Weather → Immersive walk. **⌘Q** quits and stops the app's local service.
- The host reserves `127.0.0.1:3176` and only attaches after its own child process has started. Another instance on this port prevents launch. Keep the Web server on a different port.
- The first launch uses demo data. To bind a real team, sign in to the Multica CLI separately and open Settings → Workspace. The app looks for the CLI in standard system directories, /opt/homebrew/bin, /usr/local/bin and ~/.local/bin. Binding information lives under ~/Library/Application Support/TideNest/data. The Web browser and desktop host keep separate preferences. The Tasks badge counts unread alerts only. Read chat history in the member drawer. Select a task in Tasks to edit it. The member drawer and workspace settings also offer shortcuts. This session locks after 30 minutes or when closed. The dedicated sandbox and live Azure synthesis still use Web launch modes.
- The native audio path handles alert tones, packaged speech clips and installed system voices. Playback can continue after focus changes. System notifications use local service events directly. Speech requests still rely on WebKit scheduling. Old Forge stations use AVPlayer on Mac with a Web player fallback. Environmental sounds use the shared Web player. Quitting or sleeping the Mac interrupts delivery.
- The native window uses WKWebView and WebGL. Desktop graphics performance needs measurement on the target hardware. This preview does not include a Metal renderer, Windows package, system notification delivery after quit, or a background daemon.
