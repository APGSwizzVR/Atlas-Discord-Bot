# Setup and permissions

Create a Discord application and bot in the Developer Portal. Enable Server Members Intent and Message Content Intent. Invite scopes: `bot`, `applications.commands`.

Recommended bot permissions: View Channels, Send Messages, Embed Links, Read Message History, Manage Messages, Ban Members, Kick Members, Moderate Members, Manage Roles and Manage Channels.

Place the bot role above the muted role and members it must moderate, but below owner/admin roles. Discord role hierarchy still applies.

Copy `.env.example` to `.env`. Required: `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`.

Role IDs:
- `ADMIN_ROLE_IDS`: Atlas admins; required for warning clearing and Roblox game ban/unban.
- `MODERATOR_ROLE_IDS`: moderators.
- `STAFF_ROLE_IDS`: staff visible in `/stafflist` and permitted to use `/userinfo`.
- `MUTE_ROLE_ID`: dedicated muted role.

Channel IDs:
- `MODERATION_LOG_CHANNEL_ID`: moderation log.
- `STATS_CHANNEL_ID`: one message continuously edited with active flight count.
- `STATS_REPORT_CHANNEL_ID`: scheduled daily summary.

Create the muted role manually. Atlas applies role-specific channel overwrites to deny reactions and external emojis/stickers, and to prevent voice speaking/streaming. Muted members can still send text, but GIFs/emojis are deleted and a per-user/per-channel cooldown is enforced. Category overrides, private channels and explicit member overrides can affect permissions. Review channel permissions after creating the role. Atlas does not create or reorder server roles.

Run:
    npm install
    npm run deploy
    npm start

Docker:
    cp .env.example .env
    docker compose up -d --build
    docker compose logs -f atlas-bot

SQLite is designed for one bot process, not multiple replicas sharing the same file. Backups are created automatically; copy them off-host for disaster recovery.
