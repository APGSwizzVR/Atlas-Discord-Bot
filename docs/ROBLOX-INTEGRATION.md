# Roblox integration

The Discord bot calls your Atlas backend. It does not call Roblox Open Cloud directly. Roblox credentials must never be placed in the Discord bot, GitHub repository or Roblox client.

Your backend/game integration needs:
- Game ban: resolve username to Roblox UserId and apply a persistent experience restriction.
- Game unban: remove the restriction.
- Game kick: find the active game session and publish a trusted server-side kick request. The Roblox server validates it and calls `Player:Kick()`.

The game server should consume a trusted messaging channel or secure command queue. Validate the experience/universe, target UserId, command ID, timestamp and action. Never accept moderation commands from clients.

Implement the three POST routes documented in `API-CONTRACT.md`. Authenticate the bot key, resolve the username, perform the operation, persist an audit record and return success only after Roblox confirms the change or the live kick command is accepted.

Leave `ATLAS_API_BASE_URL` and `ATLAS_API_KEY` blank while the API is unfinished. The commands are registered and will explicitly say the API is not configured. Add the values and restart the bot when your API is ready.
