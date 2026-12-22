import 'dotenv/config';
import path from 'node:path';
const list = v => (v || '').split(',').map(x => x.trim()).filter(Boolean);
const num = (v, d, min=0) => { const n=Number(v); return Number.isFinite(n)&&n>=min?n:d; };
const url = v => v?.trim() ? v.trim().replace(/\/+$/,'') : null;
export const cfg = Object.freeze({
 token:process.env.DISCORD_TOKEN?.trim(), clientId:process.env.DISCORD_CLIENT_ID?.trim(), guildId:process.env.DISCORD_GUILD_ID?.trim(),
 adminRoles:list(process.env.ADMIN_ROLE_IDS), moderatorRoles:list(process.env.MODERATOR_ROLE_IDS), staffRoles:list(process.env.STAFF_ROLE_IDS),
 muteRoleId:process.env.MUTE_ROLE_ID?.trim()||null, logChannelId:process.env.MODERATION_LOG_CHANNEL_ID?.trim()||null,
 statsChannelId:process.env.STATS_CHANNEL_ID?.trim()||null, reportChannelId:process.env.STATS_REPORT_CHANNEL_ID?.trim()||null,
 reportHourUtc:num(process.env.STATS_REPORT_HOUR_UTC,9)%24, statsIntervalMs:num(process.env.STATS_UPDATE_INTERVAL_SECONDS,60,15)*1000,
 apiBase:url(process.env.ATLAS_API_BASE_URL), apiKey:process.env.ATLAS_API_KEY?.trim()||null, apiTimeoutMs:num(process.env.ATLAS_API_TIMEOUT_MS,8000,1000),
 healthPath:process.env.ATLAS_API_HEALTH_PATH||'/health', flightsPath:process.env.ATLAS_API_FLIGHTS_PATH||'/v1/flights',
 flightCountPath:process.env.ATLAS_API_FLIGHT_COUNT_PATH||'/v1/stats/flights/active', playerStatsPath:process.env.ATLAS_API_PLAYER_STATS_PATH||'/v1/stats/players',
 chartPath:process.env.ATLAS_API_AIRPORT_CHART_PATH||'/v1/airports/{icao}/charts', gamePath:process.env.ATLAS_API_ROBLOX_MODERATION_PATH||'/v1/roblox/moderation',
 robloxHealthPath:process.env.ATLAS_API_ROBLOX_HEALTH_PATH||'/v1/roblox/health',
 dataDir:path.resolve(process.env.DATA_DIR||'./data'), backupDir:path.resolve(process.env.BACKUP_DIR||'./backups'),
 backupIntervalMs:num(process.env.BACKUP_INTERVAL_HOURS,24,1)*3600000, muteCooldown:num(process.env.MUTE_MESSAGE_COOLDOWN_SECONDS,8,1),
 blockGifs:process.env.MUTE_BLOCK_GIFS!=='false', blockEmoji:process.env.MUTE_BLOCK_EMOJI!=='false', maxPurge:Math.max(2,Math.min(100,num(process.env.MAX_PURGE_AMOUNT,100,2)))
});
export function validateConfig(){
 const missing=['DISCORD_TOKEN','DISCORD_CLIENT_ID','DISCORD_GUILD_ID'].filter(k=>!process.env[k]?.trim());
 if(missing.length)throw new Error('Missing required settings: '+missing.join(', '));
}
