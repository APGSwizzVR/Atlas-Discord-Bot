# Operations and monitoring

Atlas writes structured JSON logs to stdout. Route these to your host's log manager or Docker logging driver.

## Monitors
- Discord gateway ready, disconnect, reconnect and resume events.
- Process uptime and resident memory every five minutes.
- Atlas API and Roblox server health every five minutes when the API is configured.
- Per-request API latency and HTTP status.
- Failed, unreachable and timed-out API requests.

## Backups
A SQLite backup is made at startup and then at the configured interval (24 hours by default). Keep off-host copies and periodically test a restore. The bot uses SQLite WAL mode and the backup API to produce a consistent database snapshot.

## Live status and reports
`STATS_CHANNEL_ID` enables one continuously updated active-flight message. The message ID is stored in SQLite so restarts edit the existing message. `STATS_REPORT_CHANNEL_ID` enables a daily report at `STATS_REPORT_HOUR_UTC`.

## Process supervision
Docker Compose restarts the container after process exits. For a VM install, use systemd or another supervisor. Run one bot instance against a single SQLite database.
