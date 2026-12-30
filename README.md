<p align="center">
  <img src="public/brand/tidenest.svg" width="64" alt="">
</p>

<h1 align="center">Multica TideNest</h1>

<p align="center"><strong>A seaside office you can walk into, for the AI team you work with.</strong></p>
<p align="center">English · <a href="README.zh-CN.md">简体中文</a> · <a href="#play-the-demo">Play the demo</a> · <a href="#connect-multica">Connect Multica</a> · <a href="#controls">Controls</a></p>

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

Open [127.0.0.1:3050](http://127.0.0.1:3050/). Click the scene to enable sound. The interface follows your browser. Chinese locales use Simplified Chinese, and other locales default to English. Use the language menu next to the Settings title to override this choice. **Try this first** — press **I** to walk, **G** to pick a destination and **E** to interact. Double-click a teammate in the overview for a close-up.

### Good news reaches the beach

| A task wraps up while you relax | Cha brings the good news |
| --- | --- |
| ![A task completion alert appears while you relax on a sunny beach](docs/tour/en/day-report.webp) | ![A smiling teammate reports back in the sunlit villa](docs/tour/en/day-entry.webp) |

The message center separates decisions, reviews, results and failures. A successful run and a completed task are tracked separately. Turn on visits to let a teammate walk over during a break. You can also stay put and inspect the alert.

### Walk over and ask

Jin has finished the artwork for open day, but the printer needs a size. Double-click Jin to hear what’s missing. Type your decision, then choose **Create task** to turn the draft into an assigned task.

| Decide face to face | Review the owner and title |
| --- | --- |
| ![Jin explains why printing is blocked and the manager chooses A2](docs/tour/en/jin-conversation.webp) | ![Confirming a follow-up task for Jin from the conversation](docs/tour/en/jin-follow-up.webp) |

These screenshots use simulated messages. In `npm run sandbox:tasks`, the final confirmation adds a real backlog item to `atm-sandbox` without starting it. Demo and read-only sessions keep the task on the page.

| One-on-one at the desk | A six-seat meeting by the sea |
| --- | --- |
| ![A seated teammate and the face-to-face conversation controls](docs/tour/en/life-face-to-face.webp) | ![A meeting with a topic on the wall and speaker controls](docs/tour/en/day-meeting.webp) |

Click a person to open their status drawer. Double-click for a face-to-face view. In the chat sandbox you can inspect previous conversations, send a question and hear the reply. Bring up to six people together, take turns, follow up and export notes. Meetings start as local rehearsals.

| Who needs help? | What's coming up? |
| --- | --- |
| ![Team workload, results and blocked tasks on the board](docs/tour/en/coastal-board.webp) | ![Schedule histogram and upcoming runs](docs/tour/en/coastal-agenda.webp) |

Filter the board by load or state. Pick a time slot on the schedule to see upcoming runs. In the villa, the two-sided display near the pool shows the team's queue on one side and recent activity on the other.

### Give each teammate a voice

![Eight playable character presets in the 3D studio](docs/tour/en/cast.webp)

| A chibi teammate reacts to encouragement | Preview a VRM character in the studio |
| --- | --- |
| ![A smiling teammate at their desk](docs/tour/en/life-cheer.webp) | ![Yuki in the character studio](docs/tour/en/studio-yuki.webp) |

Switch between chibi and anime-style VRM models in **Settings → Character** (系统设置 → 角色). Voice choices follow the agent across both styles. Try greeting two teammates and listen for the difference. [See the animated character gallery](docs/tidenest/previews/vrm/README.md).

### Take five

| Grab a coffee | Find the office cat |
| --- | --- |
| ![First-person view of a coffee at the café counter](docs/tour/en/bay-coffee.webp) | ![A seated player petting an orange cat](docs/tour/en/roam-stroke.webp) |

Pick up the cat, sit on the sofa and press **F** to pet it. Put on a record in the lounge. Change the light and weather, or head outside to hear the waves.

Press **M** for **TideNest FM**. Spin one of two local records or listen to birds at Jasper Ridge through [Locus Sonus Vitae](https://locusonus.org/soundmap/). The four field microphones connect only when selected. Set a 15, 30 or 60 minute sleep timer, or open a [SomaFM](https://somafm.com/listen/) station in another tab. Alerts stay on when the player stops.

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

## Local time and weather

The villa follows your device clock by default. In **Settings → Weather** (系统设置 → 天气), allow location access to match local conditions. The browser rounds coordinates to one decimal place before requesting [Open-Meteo](https://open-meteo.com/) weather data every 15 minutes while visible. Without permission the villa starts sunny. You can override either setting. For commercial use, review the [weather service terms](https://open-meteo.com/en/terms) before enabling live weather.

## Controls

| Action | Keyboard or mouse |
| --- | --- |
| Orbit, pan, zoom | Left drag, right drag, wheel |
| Walk mode / switch first and third person | **I** / **V** |
| Move, run, jump | **WASD**, **Shift**, **Space** |
| Find a person or place | **G** |
| Interact / choose an action | Tap / hold **E** |
| System wheel / radio | **X** / **M** |
| Use, reel in or pet / put down or stop | **F** / **R** |
| Toggle mouse look / dismiss a panel | **L** / **Esc** |

## Connect Multica

| Start command | What it does |
| --- | --- |
| `npm run demo` | Fictional workspace. No Multica or Azure requests. |
| `npm run local` | Choose a real workspace in Settings. Read-only, loopback only, no live Azure synthesis. |
| `npm start` | Read the configured Multica workspace using the signed-in CLI. |
| `npm run sandbox` | Open a local, isolated Chrome session for the dedicated `atm-sandbox` workspace. |
| `npm run sandbox:chat` | Also allow real one-on-one messages in that sandbox. Sending a message can start agent work. |
| `npm run sandbox:tasks` | Also allow confirmed creation of backlog items with automatic start disabled. |

**Pick a workspace locally.** Sign in to Multica, run `npm run local` and open [127.0.0.1:3050](http://127.0.0.1:3050/). Under **Settings → Character → Multica workspace**, select a workspace and click **Connect workspace**. The first launch opens the demo. TideNest checks access and loads a snapshot before switching all connected tabs. It remembers an opaque identifier in the ignored `data/local-workspace` file. Select **Demo data → Return to demo** to clear it.

The picker uses the signed-in CLI or a matching desktop profile. Set `MULTICA_PROFILE` if needed and `MULTICA_BIN` for a custom CLI path. To pin one workspace without a picker, confirm the ID with `multica workspace list`, set `MULTICA_WORKSPACE_ID` and run `npm start`. Keep this single-user server on loopback.

The sandbox commands require Chrome, Playwright (for example, `npm install -g playwright`) and a signed-in Multica desktop profile with exactly one accessible workspace named `atm-sandbox`. They open a separate browser session. Regular startup keeps chat and task creation disabled.

## Speech and privacy

The bundled pack contains **120 Mandarin clips** across eight voices, plus eight English pool reactions. Choose Mandarin or English in **Settings → Sound** (系统设置 → 声音). Switching speech language does not translate task text or the UI.

For optional live speech, add these entries to an untracked `.env.azure` at the repository root. Use your Speech resource's region code. The endpoint is optional.

```dotenv
AZURE_SPEECH_KEY=
AZURE_SPEECH_REGION=
AZURE_SPEECH_ENDPOINT=
```

In automatic mode, the local server uses the pack first. With Azure configured it can send missing lines, task titles (up to 80 characters) and excerpts of new agent replies (up to 180 characters) to Azure for synthesis. Charges may apply. Live audio is never saved to the pack. If Azure is unavailable, TideNest tries an installed system voice.

For private work, set `TIDENEST_SPEECH_DISABLED=1` before starting the server to prevent cloud synthesis. To preview how many English clips are missing without contacting Azure, run `npm run voices:azure -- --en --dry-run`.

## Development and credits

Node.js serves ES modules, Three.js and three-vrm locally. Server-sent events update the scene. Run `npm test` for the automated suite. See [contributing](CONTRIBUTING.md) and the [illustrated interaction guide in Chinese](docs/tidenest/22-roam.md).

Screenshots use fictional workspaces and simulated conversations.

[MIT License](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md) · Thanks to Gabriel Salles and the [Agent Office 3D](https://github.com/cspgabriel/agent-office-3d) contributors for the original project.
