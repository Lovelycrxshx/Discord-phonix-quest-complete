> [!CAUTION]
> **Account & Quest Access Risk — Use at Your Own Risk**
>
> Discord actively monitors for automated Quest completion and enforces its **Inauthentic Engagement** policy. As of August 2026, accounts flagged for automating Quest progress can have their **Quest access temporarily or permanently suspended**, preventing participation in Quests and reward claims during the suspension period.
>
> Because server-side detection is outside any client plugin's control, **there is no guarantee this plugin is undetected**. By installing or running it, you acknowledge that you do so entirely at your own risk.

# Discord Quest Complete Plugin for New Sunbird Discord Phoenix

![Sunbird Plugin](https://img.shields.io/badge/Client-Discord%20Phoenix%20(Rust)-5865F2?logo=discord&logoColor=white)
![Mod](https://img.shields.io/badge/Mod-Sunbird-orange)
![Runtime](https://img.shields.io/badge/Runtime-QuickJS-yellow)
![Version](https://img.shields.io/badge/Version-1.0.0-blue)
![GitHub Stars](https://img.shields.io/github/stars/Lovelycrxshx/Discord-phonix-quest-complete?style=flat&color=gold)
![GitHub Issues](https://img.shields.io/github/issues/Lovelycrxshx/Discord-phonix-quest-complete?style=flat)

A one-click, floating-panel plugin for **Sunbird** on **Discord Phoenix** (Discord's native Rust client) that auto-accepts eligible Quests and progresses them in parallel — including 700 Orbs Quests — directly inside the client with no DevTools console scripting required.

[![Download Plugin (v1.0.0)](https://img.shields.io/badge/Download%20Plugin-v1.0.0%20%28.js%29-238636?style=for-the-badge&logo=javascript&logoColor=white)](https://raw.githubusercontent.com/Lovelycrxshx/Discord-phonix-quest-complete/main/Discord-phoenix-quest-complete.js)

<sub>Right-click the button and choose <strong>Save link as...</strong> to save <code>Discord-phoenix-quest-complete.js</code>, or paste the URL below into Sunbird's <strong>Install from URL</strong> option:</sub>

```text
https://raw.githubusercontent.com/Lovelycrxshx/Discord-phonix-quest-complete/main/Discord-phoenix-quest-complete.js
```

> [!NOTE]
> This plugin is built specifically for **Discord Phoenix (native Rust client) with [Sunbird](https://github.com/sunbird-tools/sunbird)**, not the legacy Electron desktop client or browser DevTools console. Source file: [`Discord-phoenix-quest-complete.js`](./Discord-phoenix-quest-complete.js).

---

## How to Use This Plugin

### 1. Go to the Sunbird Plugins Section

Open **User Settings** → **Sunbird Settings** → **Plugins**.

![Go to the Sunbird Plugins section](./assets/step-1-sunbird-plugins.png)

---

### 2. Click "Install from File"

Below the plugin search bar, click the **Install from File** icon.

![Click Install from File below the plugin search bar](./assets/step-2-install-from-file.png)

---

### 3. Select the Plugin File and Open It

Choose the downloaded [`Discord-phoenix-quest-complete.js`](./Discord-phoenix-quest-complete.js) file and click **Open**.

![Select Discord-phoenix-quest-complete.js and click Open](./assets/step-3-select-plugin-file.png)

---

### 4. Click "Running Quests" on the Home Page

On the top-left of the home screen (under the Discord icon), the **Running Quests** button will appear.

> **Not showing up?** Return to **Sunbird Settings → Plugins** and make sure the plugin toggle is **Enabled**.

![Running Quests button on the top-left of the home page](./assets/step-4-running-quests-button.png)

---

### 5. Monitor or Stop from the "Quest Auto Complete" Panel

The floating **Quest Auto Complete** panel will appear. It automatically accepts all eligible Quests and runs them **simultaneously**, so you don't need to wait for them to finish one by one.

You can halt execution at any time by clicking the **Stop** button on the panel (or pressing `Ctrl+Alt+Q`).

![Quest Auto Complete floating panel running quests in parallel](./assets/step-5-quest-auto-complete-panel.png)

---

## Features

- **Auto-Accept & Auto-Complete** — Automatically enrolls in eligible unaccepted Quests and starts progressing them right away.
- **Parallel Execution** — Runs all pending Quests simultaneously by default (can be switched to sequential in settings).
- **Native Sunbird UI** — Draggable floating **Quest Auto Complete** panel built with `phoenix.ui` (works in Phoenix's QuickJS sandbox with no DOM required).
- **Adaptive Heartbeat & Video Pacing** — Probes server credit rates for heartbeat Quests, automatically relaxes to the steady interval when server time-gated, and handles video catch-up/rate-limit backoff (`429` retry handling).
- **Desktop Header Escalation** — Automatically retries stalled heartbeat Quests with desktop client headers after 2 stall beats.
- **Mobile & Desktop Aware** — Uses platform-appropriate icons and controls via `phoenix.ui`.

### How This Compares to Legacy Console Scripts

| Feature | This Sunbird Plugin | Legacy Electron Console Script |
| :--- | :---: | :---: |
| Works on **Discord Phoenix** (Rust / QuickJS) | Yes | No (requires Electron webpack internals) |
| One-click install & persistent UI | Yes | No (paste into DevTools each time) |
| Auto-accepts eligible Quests | Yes | No (manual enrollment required) |
| Runs multiple Quests in parallel | Yes | Sequential queue |
| Native floating status panel & Stop button | Yes | Console logs only |
| Mobile-aware controls (`phoenix.ui`) | Yes | Desktop only |

---

## Controls & Shortcuts

| Control | Location / Input | Action |
| :--- | :--- | :--- |
| **Running Quests** button | Server list (top-left, under Home) | Starts or stops the quest pass |
| **Toolbar button** | Channel header (trophy on desktop, checkmark on mobile) | Starts or stops the quest pass |
| **Composer button** | Left of the chat input bar | Starts or stops the quest pass |
| **Keyboard shortcut** | `Ctrl` + `Alt` + `Q` | Toggles start / stop |
| **Slash command** | `/quests-run` | Starts a 1-click quest pass |

---

## Plugin Settings

Configure these options by clicking the gear icon next to the plugin in **Sunbird Settings → Plugins**:

| Setting | Default | Description |
| :--- | :---: | :--- |
| **Auto accept quests** | `On` | Enroll in eligible Quests before running |
| **Parallel processing** | `On` | Run all pending Quests at the same time |
| **Steady heartbeat interval (ms)** | `20000` | Used when the server time-gates a Quest (turbo probes at ~1s first and runs as fast as the server credits) |
| **Max stall beats** | `6` | Stop a heartbeat Quest if progress does not advance after this many beats |

---

## Technical Details

<details>
<summary><strong>Supported Quest Task Types</strong></summary>

- `WATCH_VIDEO`
- `WATCH_VIDEO_ON_MOBILE`
- `PLAY_ON_DESKTOP`
- `STREAM_ON_DESKTOP`
- `PLAY_ON_CONSOLE`
- `STREAM_ON_CONSOLE`
- `PLAY_ACTIVITY`
- `PLAY_ON_XBOX`
- `ACHIEVEMENT_IN_ACTIVITY`

</details>

<details>
<summary><strong>Plugin Metadata & Permissions</strong></summary>

| Field | Value |
| :--- | :--- |
| **Name** | `QUEST` |
| **Author** | `lovelycrxshxツ` |
| **Version** | `1.0.0` |
| **Permissions** | `gateway`, `discord` |
| **File** | `Discord-phoenix-quest-complete.js` |

</details>

---

## Troubleshooting & FAQ

<details>
<summary><strong>"Running Quests" button doesn't appear</strong></summary>

1. Open **User Settings → Sunbird Settings → Plugins**.
2. Confirm **QUEST** (`Discord-phoenix-quest-complete.js`) is toggled **Enabled**.
3. Click **Reload All** at the top of the Sunbird Plugins page, or press `Ctrl+Alt+Q` / run `/quests-run`.

</details>

<details>
<summary><strong>A Quest shows <code>no progress</code> or takes several minutes</strong></summary>

Some play/stream Quests are **time-gated server-side** by Discord. The plugin probes at ~1s first and automatically switches to the steady heartbeat interval (default `20000 ms`) when progress tracks real time. With **Parallel processing** enabled, multiple time-gated Quests still progress together. If a Quest stalls after `Max stall beats` (default `6`), it stops cleanly — check plugin logs in Sunbird DevTools (`Ctrl+Shift+X` / `Cmd+Shift+X`).

</details>

<details>
<summary><strong>Hit a rate limit (<code>429</code>) during auto-accept</strong></summary>

The plugin automatically respects Discord's `retry_after` header and retries enrolling up to 2 times before moving on to already-accepted Quests so your pass can still continue.

</details>

<details>
<summary><strong>How to update or uninstall</strong></summary>

Open **Sunbird Settings → Plugins**, select the plugin, and use **Update** or **Uninstall** (or re-import the latest `Discord-phoenix-quest-complete.js` from this repository). See [`CHANGELOG.md`](./CHANGELOG.md) for release notes.

</details>

---

## Disclaimer

This project is an unofficial community plugin and is **not affiliated with, endorsed by, or supported by Discord or Sunbird**. Use responsibly and keep the Quest suspension risk at the top of this page in mind.

Found a bug or a newly added Quest type? [Open an issue](https://github.com/Lovelycrxshx/Discord-phonix-quest-complete/issues/new/choose) with your Sunbird version and logs (never share your Discord token).
