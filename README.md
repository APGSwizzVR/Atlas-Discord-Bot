# Atlas Discord Bot

Atlas is a Discord.js v14 bot for flight operations, player statistics, Discord moderation and Roblox game moderation.

## Features
- All 20 approved slash commands.
- Flight detail embeds, active flights, live flight count and private airport charts.
- Current and historical player statistics (24 hours, 7 days, 365 days).
- One continuously updated live flight-count message and scheduled daily reports.
- Discord ban, kick, timeout, role-based mute, unban, unmute, warnings, warning history, warning clearing, purge, user information and staff list.
- Roblox game ban, kick and unban through the Atlas API adapter.
- SQLite persistence for warnings, moderation audit records and stats message ID.
- Permission and role-hierarchy checks, moderation logging and safe errors.
- API and Roblox-server health checks, automatic database backups and JSON logs.
- Docker deployment, GitHub Actions CI and tests.

## Requirements
Node.js 20.11+ (Node 22 LTS recommended), a Discord application/bot and a server.

## Quick start
1. Create a Discord application at https://discord.com/developers/applications.
2. Add a bot. Enable Server Members Intent and Message Content Intent.
3. Invite it with `bot` and `applications.commands` scopes. Grant permissions in `docs/SETUP.md`.
4. Copy `.env.example` to `.env` and fill in Discord settings.
5. Run:

    npm install
    npm run deploy
    npm start

## Commands
| Area | Commands |
|---|---|
| Flight | `/flight`, `/flights`, `/flightcount`, `/chart` |
| Player statistics | `/playercount` |
| Discord moderation | `/ban`, `/kick`, `/timeout`, `/mute`, `/unban`, `/unmute`, `/warn`, `/warnings`, `/clearwarnings`, `/purge`, `/userinfo`, `/stafflist` |
| Roblox moderation | `/gameban`, `/gamekick`, `/gameunban` |

## API
Flight, player-statistics and Roblox game actions use a documented Atlas API adapter. They remain disabled until `ATLAS_API_BASE_URL` and `ATLAS_API_KEY` are set. No fake data is returned. See `docs/API-CONTRACT.md` and `docs/ROBLOX-INTEGRATION.md`.

## Operations
- `npm run deploy` registers guild-scoped commands.
- `npm start` starts the bot.
- `npm test` runs tests; `npm run check` checks syntax.
- SQLite is stored in `DATA_DIR` (default `./data`); backups go to `BACKUP_DIR`.
- Discord.js reconnects automatically. Use Docker or another process supervisor.

Never commit `.env`, API keys, bot tokens, database files or backups. The repository is private by default. MIT License.
