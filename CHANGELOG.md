# Changelog

All notable changes to **Discord Quest Complete Plugin for New Sunbird Discord Phoenix** are documented in this file.

## [1.0.0] - 2026-12-23

### Added
- Initial release of `Discord-phoenix-quest-complete.js` for **Sunbird** on **Discord Phoenix** (QuickJS sandbox).
- One-click auto-accept and parallel completion for eligible Discord Quests (including 700 Orbs Quests).
- Native floating **Quest Auto Complete** panel via `phoenix.ui` with live progress, status badge, **Run / Stop**, and **Reopen** controls.
- Multiple entry points: top-left server list **Running Quests** button, channel header button (trophy on desktop / checkmark on mobile), composer button, `Ctrl+Alt+Q` shortcut, and `/quests-run` slash command.
- Adaptive pacing for video progress (`WATCH_VIDEO`, `WATCH_VIDEO_ON_MOBILE`) and heartbeat Quests, with `429` rate-limit backoff and desktop header escalation after 2 stall beats.
- Configurable settings for `autoAccept`, `parallel`, `beatIntervalMs`, and `maxStallBeats`.
- Step-by-step installation and usage guide with screenshots in `README.md`.
