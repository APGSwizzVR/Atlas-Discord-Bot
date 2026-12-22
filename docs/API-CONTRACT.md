# Atlas API contract

The adapter is ready but disabled until both `ATLAS_API_BASE_URL` and `ATLAS_API_KEY` are configured. It never returns fabricated data. Requests use Bearer authentication and JSON. Non-2xx responses are surfaced as command errors.

## GET /health
    { "status": "ok" }

## GET /v1/flights/{callsign}
    {
      "callsign": "ATLAS123",
      "airline": "Atlas Virtual",
      "flightNumber": "AV123",
      "aircraft": "Airbus A320",
      "registration": "EI-ABC",
      "departure": "EIDW",
      "arrival": "EGKK",
      "status": "En route",
      "altitude": "FL350",
      "groundSpeed": "430 kt",
      "route": "DUB NIMAT UL975 KONAN",
      "flightPlan": "EIDW/EGKK ...",
      "imageUrl": "https://example.com/aircraft.png"
    }

## GET /v1/flights?status=active
Return an array or `{ "flights": [...] }`. Each flight should contain callsign, departure, arrival and aircraft. Discord embeds show at most 25 flights.

## GET /v1/stats/flights/active
    { "activeFlights": 12 }
Accepted count keys: `activeFlights`, `active` or `count`.

## GET /v1/stats/players
    { "current": 42, "last24Hours": 320, "last7Days": 1450, "last365Days": 18000 }
Accepted aliases: `online` or `playersOnline` for current, and `24h`, `7d`, `365d` for historical values.

## GET /v1/airports/{icao}/charts
    { "title": "EIDW Aerodrome Chart", "chartUrl": "https://example.com/charts/eidw.pdf", "imageUrl": "https://example.com/charts/eidw-preview.png" }
`chartUrl` is required; `imageUrl` is optional. The Discord response is ephemeral.

## POST /v1/roblox/moderation/{ban|kick|unban}
Request:
    { "username": "RobloxPlayer", "reason": "Rule violation", "moderatorDiscordId": "123456789012345678" }
Recommended response:
    { "success": true, "username": "RobloxPlayer", "robloxUserId": "12345678", "message": "Action completed" }

The backend must authenticate the bot, resolve usernames to immutable Roblox UserIds, authorize the action, perform it, record an audit trail and return non-2xx on failure. Do not trust a moderator ID supplied in the body by itself; authenticate the bot service key.

## GET /v1/roblox/health
    { "status": "ok", "serversOnline": 3, "playersOnline": 42 }

Use HTTPS, rate-limit moderation routes, keep API keys in server secrets, validate IDs server-side, make ban/unban idempotent and avoid leaking stack traces or credentials.
