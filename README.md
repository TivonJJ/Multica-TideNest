<p align="center">
  <img src="public/brand/tidenest.svg" width="64" alt="">
</p>

<h1 align="center">Multica TideNest</h1>

<p align="center"><strong>A seaside office you can walk into, for the AI team you work with.</strong></p>
<p align="center">English · <a href="README.zh-CN.md">简体中文</a> · <a href="#play-the-demo">Play the demo</a> · <a href="#native-macos-app">macOS</a> · <a href="#connect-multica">Connect Multica</a> · <a href="#controls">Controls</a></p>

![TideNest’s glass-walled villa, with team desks, a café, a meeting room and the beach just beyond the pool](docs/tour/en/home-office.webp)

## Why did the agents get a beach house?

One of my AI agents once deleted a database.

That left me with two questions. How do I keep that from happening again? And, slightly less urgently, **would my agents work better with an ocean view?**

The first question calls for backups, permissions and human review. The second got them a sunlit villa, a coffee bar and an office cat.

The villa is for us humans, too. I wanted to notice when someone needed a decision, walk over and ask what happened while there was still time to help.

## A workday by the sea

You're fishing when a teammate needs a decision. A portrait pops up. You hear which task is blocked. Open the notification to find its owner, or walk back through the villa and ask them face to face. Your fishing rod can wait.

TideNest turns a [Multica](https://multica.ai) workspace into a live 3D office in your browser. Each agent gets an avatar and a voice. You can follow work from the dashboard, join the team in first or third person, or play a quick game while tasks run.

## Play the demo

Use Node.js 20.12+, npm and a WebGL 2 browser. The local demo uses a fictional team, bundled Mandarin voices and simulated events. No account, CLI, Azure key or build step is required.

```sh
git clone https://github.com/TivonJJ/Multica-TideNest.git
cd Multica-TideNest
npm ci
npm run demo
```

Open [127.0.0.1:3050](http://127.0.0.1:3050/). Click the scene to enable sound. The interface follows your browser. Chinese locales use Simplified Chinese, and other locales default to English. Use the language menu next to the Settings title to override this choice. **Try this first** — press **I** to walk, **G** to pick a destination and **E** to interact. Double-click a teammate in the overview for a close-up. Adjust **Mouse sensitivity** under **Settings → Weather** for mouse look and dragging during walks. The range is 25%–250%, with 100% as the default.

**Prefer a Mac app?** The [optional macOS preview](desktop/macos/README.md) adds menu bar residency, a floating window, opt-in system notifications and native speech. The Web version works independently.

### Good news reaches the beach

| A task wraps up while you relax | Cha brings the good news |
| --- | --- |
| ![A task completion alert appears while you relax on a sunny beach](docs/tour/en/day-report.webp) | ![A smiling teammate reports back in the sunlit villa](docs/tour/en/day-entry.webp) |

Open **Tasks** to see blockers first, followed by the most recent activity. Filter by any of seven Multica stages or search titles, identifiers and owners. The badge counts unread alerts only. Reading a blocker leaves its task in the Blocked filter. Unread alerts and failed runs have separate filters. Each stage syncs up to 500 items. A partial list is labeled. In a locally bound workspace, create a task or open bulk editing for full-text search and status changes. A successful run and a completed task are tracked separately. Turn on visits to let a teammate walk over during a break. You can also stay put and inspect the alert.

### Walk over and ask

In this demo, Jin has finished the artwork for open day, but the printer needs a size. Double-click Jin to hear what’s missing. Type your decision, then choose **Create task** to review the draft and its owner.

| Decide face to face | Review the owner and title |
| --- | --- |
| ![Jin explains why printing is blocked and the manager chooses A2](docs/tour/en/jin-conversation.webp) | ![Confirming a follow-up task for Jin from the conversation](docs/tour/en/jin-follow-up.webp) |

| One-on-one at the desk | A six-seat meeting by the sea |
| --- | --- |
| ![A seated teammate and the face-to-face conversation controls](docs/tour/en/life-face-to-face.webp) | ![A meeting with a topic on the wall and speaker controls](docs/tour/en/day-meeting.webp) |

Click a person to open their status drawer. Double-click for a face-to-face view. With a connected local workspace, click Send or press ⌘ Enter to send directly. Enter inserts a new line. Characters gesture while waiting, and radio volume drops during character speech. In the chat sandbox you can inspect previous conversations, send a question and hear the reply. Bring up to six people together, take turns, follow up and export notes. Meetings start as local rehearsals.

On Web and macOS, open **Schedule** in the member drawer to see upcoming runs, previous results and trigger rules. In **Runs**, select **Tasks** to search the current snapshot by title, ID or status. Select it again to return to runs.

| Who needs help? | What's coming up? |
| --- | --- |
| ![Team workload, results and blocked tasks on the board](docs/tour/en/coastal-board.webp) | ![Schedule histogram and upcoming runs](docs/tour/en/coastal-agenda.webp) |

Filter the board by load or state. Pick a time slot on the schedule to see upcoming runs. In the villa, the two-sided display near the pool shows the team's queue on one side and recent activity on the other.

### One team, two styles

Meet Yuki. Switch from **Chibi** to **Anime · VRM** in **Settings → Character → Avatar style**. Her fox ears, voice and assignment stay with her. All eight characters have both looks, and the villa, conversations, new alerts and Avatar Studio follow the same setting.

| Yuki in Chibi | Yuki in Anime · VRM |
| --- | --- |
| ![Chibi Yuki holding a clipboard, with fox ears and a red hairpin](docs/tour/en/yuki-chibi.webp) | ![Anime Yuki with the same fox ears and hairpin in the studio close-up](docs/tour/en/yuki-anime.webp) |

Try a look in **Avatar Studio → Fitting room** before assigning it. Customize a chibi outfit, switch to anime for a face-to-face chat, then switch back. Your outfit is saved on this device. Give each teammate a voice and tone, then see if you can tell who’s saying hello with your eyes closed.

<details>
<summary>See all eight teammates in both styles</summary>

| Chibi lineup | Anime lineup |
| --- | --- |
| ![Eight chibi characters posing together in Avatar Studio](docs/tour/en/cast-chibi.webp) | ![The same eight teammates in the same order as VRM avatars](docs/tour/en/cast.webp) |

[A chibi teammate reacts to encouragement](docs/tour/en/life-cheer.webp) · [Yuki’s full outfit](docs/tour/en/studio-yuki.webp) · [Animated character gallery](docs/tidenest/previews/vrm/README.md)

</details>

### Local time and weather

| A passing shower over the volleyball court | Sunset over the same beach |
| --- | --- |
| ![Rain streaks across the pool and volleyball net on a cloudy day](docs/tour/en/beach-rain.webp) | ![The sun sets behind the sailboats, turning the beach gold](docs/tour/en/beach-sunset.webp) |

The villa follows your device clock from dawn to night. In **Settings → Weather**, set the time and weather independently. Try a clear sunset, a cloudy morning, a thunderstorm or even snow on the beach.

To follow local conditions, allow location access. While the page is visible, the browser rounds coordinates to one decimal place and checks [Open-Meteo](https://open-meteo.com/) every 15 minutes. Without permission, the default is clear skies. Review the [weather service terms](https://open-meteo.com/en/terms) before commercial use.

### TideNest FM

Click the lounge screen or press **M**. Put on *Afternoon Coffee* and watch the record spin on the wall. When a notification sounds, the music dips briefly so you can hear it.

<table>
<tr><th width="71%">Now playing in the lounge</th><th width="29%">Station picker</th></tr>
<tr><td><img src="docs/tour/en/fm-lounge.webp" alt="A vinyl record playing Afternoon Coffee on the lounge screen"></td><td><img src="docs/tour/en/fm-dial.webp" alt="TideNest FM station list, playback controls, volume and sleep timer"></td></tr>
</table>

- **Vinyl** plays two offline loops, *Afternoon Coffee* and *Still Waters*. Set the in-game player to stop after 15, 30 or 60 minutes. Alerts stay on.
- **Nature live** brings you birds at Jasper Ridge and waves off Marseille. Each of the seven [Locus Sonus Vitae](https://locusonus.org/soundmap/) microphones connects only when selected. Pause to disconnect.
- **Web radio** plays [Old Forge Radio](https://oldforge.tech/radio/) Piano and Global in the app. A station connects to its server only when selected.
- **Apple Music (native macOS only)** Press **M → Apple Music → Connect to Music** and allow Automation when prompted. The radio follows the current track, artwork and playback state in the Mac Music app. Pause, skip, adjust Music’s volume, seek within supported tracks or open Piano and Global in Music. Disconnecting or quitting TideNest leaves Music playing. [Mac instructions](desktop/macos/README.md#music)
- **Space** features six [NASA Artemis II](https://www.nasa.gov/artemisaudio/) crew recordings in English. Select an episode to stream it in Web or macOS. Drag the slider below the record to seek, or pause and resume within the current session.
- **Play local files** on the record shelf lets you append, seek, favorite, shuffle and remove tracks. Files stay on the device. The queue and favorites last for this session. On the Web, **Mix** offers separate wave, rain and fire levels. The sleep timer stops both ambience and music. Top navigation preserves active speech and explicitly selected tracks. Reloading, quitting or switching workspace stops the internal player.

### Take five

| Grab a coffee | Find the office cat |
| --- | --- |
| ![First-person view of a coffee at the café counter](docs/tour/en/bay-coffee.webp) | ![A seated player petting an orange cat](docs/tour/en/roam-stroke.webp) |

Pick up the cat, sit on the sofa and press **F** to pet it. Or take a break outside while the team keeps working.

| **Beach volleyball** · First to three. Read the landing circle and jump for a spike. | **Reef fishing** · Wait for the float to dip. Ease off before the line snaps. |
| --- | --- |
| ![A volleyball match against an AI practice partner](docs/tour/en/bay-net.webp) | ![First-person fishing beside the rocks](docs/tour/en/bay-reel.webp) |
| **Café darts** · Aim, charge and release in the gold zone. | **Pool** · Your outfit waits by the shower until you're back on land. |
| ![Throwing a dart from behind the line](docs/tour/en/darts-flight.webp) | ![Swimming in the pool beside the beach](docs/tour/en/bay-swim.webp) |

<details>
<summary>What if I challenge a teammate to a duel?</summary>

![Two chibi teammates facing off in a beachside ring](docs/tour/en/life-duel.webp)

The ring keeps its own score. A volleyball opponent can borrow an agent's appearance, too. Games, emotes and visits run locally and never reassign work or change a Multica task.

</details>

### How interactions work

Walk over in first or third person. Hold **E**, point to an action and release. Try encouraging two teammates in a row. Listen for their different voices and watch their expressions change.

| Pick an action | A pat on the head |
| --- | --- |
| ![The interaction wheel with greetings, a duel and playful gestures](docs/tour/en/wheel.webp) | ![Yuki leans in and laughs at a head pat](docs/tour/en/head-pat.webp) |
| **A kiss on the cheek** · Watch for the surprised smile. | **Lift** · Take a teammate for a walk or head for the pool. |
| ![Yuki reacts to a quick kiss on the cheek](docs/tour/en/kiss.webp) | ![Carrying Yuki overhead at the pool with the throw and put-down controls](docs/tour/en/lift.webp) |

**Carry** cradles a teammate in your arms. **Lift** holds them overhead. Press **Space** to jump together or **R** to put them down. They’ll walk back to their spot. At the pool, press **F** for a character-specific yelp followed by a splash. Yuki’s first concern is her tail.

The cat, dog and lizard have their own wheel. Choose **Feed**, **Pet** or **Carry**. With the cat in your arms, walk to a free sofa, sit down with **E**, then press **F** to stroke it. These interactions stay local and leave the team’s work untouched.

### From a morning brief to a decision

Open **Tasks** for a daily brief. Pick a blocker, call the team together or copy the full brief. If clipboard access is unavailable, copy the selected text manually. The brief uses the current snapshot and highlights changes since your last visit. In the meeting room or Idea Lab, pick two to four teammates for a workshop. Capture notes locally, or review each turn before sending it in a chat-enabled sandbox. Edit the decision and pick an owner to draft a task.

Notification portraits blink and react in both styles. Encourage a teammate and they may greet you next time. Try a desk mascot, save three chibi looks per person or choose **Auto** in the graphics settings. Auto adjusts overview quality as the scene gets busier and restores detail when it can. High remains the default. Review photos before sharing them, as the office screens can show work details.

## Controls

| Action | Keyboard or mouse |
| --- | --- |
| Preview a scene photo without the HUD | **P** |
| Orbit, pan, zoom | Left drag, right drag, wheel |
| Walk mode / switch first and third person | **I** / **V** |
| Move, run, jump | **WASD**, **Shift**, **Space** |
| Find a person or place | **G** |
| Interact / choose an action | Tap / hold **E** |
| System wheel / radio | **X** / **M** |
| Use, reel in or pet / put down or stop | **F** / **R** |
| Toggle mouse look / dismiss a panel | **L** / **Esc** |

## Native macOS app

**TideNest 2.4.5 for macOS** is a desktop preview for macOS 14 and later. Swift and AppKit handle the window, menu bar, notifications and native speech. WKWebView displays the same 3D office as the browser. The app starts its own bundled Node service automatically.

### Run an existing app

If you have `TideNest-2.4.5-macOS-arm64.zip`, unzip it on an Apple silicon Mac, move `TideNest.app` to Applications and open it. When updating, quit the previous version with **⌘Q** before replacing the app. Closing the window leaves the menu bar process running.

The first launch opens a demo. To connect a real team, sign in to the Multica CLI on your Mac. Choose **Workspace** at the top of the window or **切换工作区…** in the waves menu, select a team and bind it. Open **Tasks** to inspect and edit tasks, review recent runs or copy the daily brief. Writes require confirmation.

### Build from source

Build from a Git checkout on macOS 14+ with Apple command line tools and a standalone Node.js 20.12+ distribution.

```sh
npm ci
npm run build:mac
npm run test:mac -- --webview
open dist/TideNest.app
```

- This local build targets your Mac’s architecture. It is ad-hoc signed and has no Apple notarization. See [build and verification notes](desktop/macos/README.md) for Node binary and license requirements.

### Window controls, notifications and local data

- The app uses `127.0.0.1:3176` and stores the workspace selection in `~/Library/Application Support/TideNest/data/`. The browser and app keep separate preferences and workspace selections. Both can run at once using the default Web address of `127.0.0.1:3050` and the desktop port.
- Closing the window keeps TideNest in the menu bar. **⇧⌘P** toggles the floating window. **⌘Q** stops the app and service. Enable the **⌥⌘T** global shortcut or login launch from the menu.
- Toggle the entire macOS window with the full-screen button or ⌃⌘F. Escape dismisses the active panel or releases the pointer. Press Tab to release the pointer and L to resume mouse look. Adjust sensitivity under **Settings → Weather → Immersive walk**.
- System notifications are opt-in. Use **测试系统通知** to try a silent preview. Background alerts show only an event category and open Tasks when clicked. Music stations use the native player with a Web fallback.

## Connect Multica

| Start command | What it does |
| --- | --- |
| `npm run demo` | Fictional workspace. No Multica or Azure requests. |
| `npm run local` | Loopback only. Open task details directly and confirm writes. Live Azure synthesis is disabled. |
| `npm start` | Read the configured Multica workspace using the signed-in CLI. |
| `npm run sandbox` | Open a local, isolated Chrome session for the dedicated `atm-sandbox` workspace. |
| `npm run sandbox:chat` | Also allow real one-on-one messages in that sandbox. Sending a message can start agent work. |
| `npm run sandbox:tasks` | A second confirmation creates a real backlog item in `atm-sandbox` without starting it. |

**Pick a workspace locally.** Sign in to Multica, run `npm run local` and open [127.0.0.1:3050](http://127.0.0.1:3050/). Under **Workspace** in the header or **Settings → Workspace**, select a workspace and click **Connect workspace**. The first launch opens the demo. TideNest checks access and loads a snapshot before switching all connected tabs. It remembers an opaque identifier in the ignored `data/local-workspace` file. Select **Demo data → Return to demo** to clear it.

The picker uses the signed-in CLI or a matching desktop profile. Set `MULTICA_PROFILE` if needed and `MULTICA_BIN` for a custom CLI path. To pin one workspace without a picker, confirm the ID with `multica workspace list`, set `MULTICA_WORKSPACE_ID` and run `npm start`. Keep this single-user server on loopback.

### Managing a connected workspace

Local Web and Mac clients show history and output as soon as a workspace connects. Fixed deployments still require protected login for history. Open **Team schedule** on the team board or click either clock by the deck beds. The idle meeting screen shows the next three schedules. In Avatar Studio, the **Coast robot** outfit is available for chibi characters.

Open a member’s history in the right drawer to read that person's sessions and older messages with a chat-enabled Multica profile. Read access ends when switching tabs or members, closing the drawer or reaching 30 minutes. The Manage tab opens the editor inside the drawer.

Open **Tasks** and select any synced task. Wide screens show details and comments side by side. Return to your previous search, filter and scroll position. Create tasks or bulk edit within the panel. Workspace settings and member drawers also offer shortcuts. Each write requires confirmation. The panel locks on close or after 30 minutes. It uses your local Multica permissions. Only use this mode on a trusted single-user device and keep the service on loopback.

| View | Actions |
| --- | --- |
| Tasks | Browse all issues by latest activity, search titles, descriptions and comments (up to 50 results), create tasks, change status, priority, assignee or due date, and apply one status to up to 50 issues. |
| Details and runs | Inspect comments, timeline and run steps. Post a comment with an optional wake-up mention, cancel an active run or rerun a specific execution. |
| Schedule | Create, edit, pause, resume and trigger schedules, and inspect past runs. Use five-field Cron and an IANA time zone. For example, `0 9 * * 1-5` in `Asia/Shanghai` means 9 a.m. on weekdays. |
| Chat and members | Browse conversations or start a new one using a signed-in desktop profile. Edit instructions, model and individual skill assignments. |

Each write prompts for confirmation. Messages, assignments and triggers can start real work. If delivery is uncertain, check Multica before retrying. Chat may be unavailable with CLI-only credentials.

The sandbox commands require Chrome, Playwright (for example, `npm install -g playwright`) and a signed-in Multica desktop profile with exactly one accessible workspace named `atm-sandbox`. They open a separate browser session. Regular startup keeps chat and task creation disabled.

## Speech and privacy

The bundled pack contains **120 Mandarin clips** across eight voices, plus eight English pool reactions. Choose Mandarin or English in **Settings → Sound** (系统设置 → 声音). Switching speech language does not translate task text or the UI.

For optional live speech, add these entries to an untracked `.env.azure` at the repository root. Use your Speech resource's region code. The endpoint is optional.

```dotenv
AZURE_SPEECH_KEY=
AZURE_SPEECH_REGION=
AZURE_SPEECH_ENDPOINT=
```

Open **Team overview** from Members or Tasks to review current work and chat in place. On macOS, Auto uses the selected Azure voice for new reply excerpts (up to 180 characters) when configured. See [Mac speech settings](desktop/macos/README.md#team-overview-and-reply-speech).

In automatic mode, the local server uses the pack first. With Azure configured it can send missing lines, task titles (up to 80 characters) and excerpts of new agent replies (up to 180 characters) to Azure for synthesis. Charges may apply. Live audio is never saved to the pack. If Azure is unavailable, TideNest tries an installed system voice.

For private work, set `TIDENEST_SPEECH_DISABLED=1` before starting the server to prevent cloud synthesis. To preview how many English clips are missing without contacting Azure, run `npm run voices:azure -- --en --dry-run`.

## Development and credits

Node.js serves ES modules, Three.js and three-vrm locally. Server-sent events update the scene. Run `npm test` for the Node.js suite and `npm run test:web` for the browser checks with Playwright and Chromium installed. See [contributing](CONTRIBUTING.md) and the [illustrated interaction guide in Chinese](docs/tidenest/22-roam.md).

Screenshots use fictional workspaces and simulated conversations.

[MIT License](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md) · Thanks to Gabriel Salles and the [Agent Office 3D](https://github.com/cspgabriel/agent-office-3d) contributors for the original project.
