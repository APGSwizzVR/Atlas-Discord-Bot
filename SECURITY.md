# Security policy

Report security issues privately to the repository owner rather than opening a public issue with exploit details.

## Secret handling
- Never commit Discord bot tokens, Atlas API keys, Roblox Open Cloud keys, database files or backups.
- Keep Roblox Open Cloud credentials exclusively on the Atlas backend.
- Rotate any credential that is accidentally exposed.
- Use HTTPS and a dedicated API key for the bot.

## Permission model
- Configure only trusted Discord role IDs.
- Keep the bot's role below server owner/admin roles and above the muted role and members it needs to moderate.
- Roblox moderation endpoints must authenticate the bot service key and perform server-side authorization.
- Treat Discord moderator IDs in request bodies as audit metadata, not proof of identity.

## Data
The SQLite database stores warnings, moderation actions and the live statistics message ID. Restrict filesystem access to the bot service account and keep backups in protected storage.
