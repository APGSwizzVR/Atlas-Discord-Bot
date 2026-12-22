import {Client,Collection,GatewayIntentBits,Partials,Events,EmbedBuilder} from 'discord.js';
import {cfg,validateConfig} from './config.js';
import {commands} from './commands.js';
import {store} from './db.js';
import {api} from './api.js';
validateConfig();
const map=new Collection();
for(const c of commands){if(map.has(c.data.name))throw Error(`Duplicate command: ${c.data.name}`);map.set(c.data.name,c);}
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMembers,GatewayIntentBits.GuildMessages,GatewayIntentBits.MessageContent,GatewayIntentBits.GuildModeration],partials:[Partials.Channel,Partials.Message,Partials.GuildMember,Partials.User]});
const log=(level,message,meta={})=>console[level](JSON.stringify({time:new Date().toISOString(),level,message,...meta}));
const cooldowns=new Map(),emoji=/<a?:[a-zA-Z0-9_]+:\d{5,}>|[\p{Extended_Pictographic}\uFE0F]/u,gifHost=/(?:tenor\.com|giphy\.com)/i;
client.once(Events.ClientReady,ready=>{log('info','Atlas online',{tag:ready.user.tag,commands:map.size,guilds:ready.guilds.cache.size});startBackgroundTasks();});
client.on(Events.InteractionCreate,async i=>{
 if(!i.isChatInputCommand())return;const c=map.get(i.commandName);if(!c)return;
 try{await c.execute(i);}catch(e){log('warn','Command failed',{command:i.commandName,userId:i.user.id,code:e.code,message:e.message});const p={content:`Unable to complete: ${e.message||'Unexpected error.'}`,ephemeral:true};if(i.replied||i.deferred)await i.followUp(p).catch(()=>null);else await i.reply(p).catch(()=>null);}
});
client.on(Events.MessageCreate,async m=>{
 if(!m.guild||m.author.bot||!cfg.muteRoleId||!m.member?.roles.cache.has(cfg.muteRoleId))return;
 const key=`${m.guildId}:${m.channelId}:${m.author.id}`,now=Date.now(),last=cooldowns.get(key)||0;
 const gif=cfg.blockGifs&&(m.attachments.some(a=>/\.gif(?:$|\?)/i.test(a.url)||a.contentType?.includes('image/gif'))||m.embeds.some(e=>e.type==='gifv'||(e.url&&gifHost.test(e.url)))||gifHost.test(m.content));
 const hasEmoji=cfg.blockEmoji&&emoji.test(m.content),tooFast=now-last<cfg.muteCooldown*1000;
 cooldowns.set(key,now);if(gif||hasEmoji||tooFast)await m.delete().catch(()=>null);
 if(cooldowns.size>5000)for(const [k,t] of cooldowns)if(now-t>3600000)cooldowns.delete(k);
});
client.on(Events.Error,e=>log('error','Discord client error',{message:e.message}));
client.on('shardDisconnect',(e,id)=>log('warn','Gateway disconnected',{shard:id,code:e.code}));
client.on('shardReconnecting',id=>log('info','Gateway reconnecting',{shard:id}));
client.on('shardResume',(id,replayed)=>log('info','Gateway resumed',{shard:id,replayed}));
function startBackgroundTasks(){
 setInterval(()=>log('info','Bot uptime',{uptimeSeconds:Math.floor(process.uptime()),memoryBytes:process.memoryUsage().rss}),300000).unref();
 if(cfg.statsChannelId){
  const update=async()=>{
   const channel=await client.channels.fetch(cfg.statsChannelId).catch(()=>null);if(!channel?.isTextBased())return;
   const r=await api.flightCount(),n=r?.activeFlights??r?.active??r?.count;if(!Number.isFinite(Number(n)))throw Error('Flight count response is invalid.');
   const e=new EmbedBuilder().setColor(0x2878C8).setTitle('Atlas live operations').setDescription(`Active flights: **${new Intl.NumberFormat('en-IE').format(Number(n))}**\nUpdated <t:${Math.floor(Date.now()/1000)}:R>`).setTimestamp();
   const id=store.setting('stats_message_id');let message=id?await channel.messages.fetch(id).catch(()=>null):null;
   if(message)await message.edit({embeds:[e]});else{message=await channel.send({embeds:[e]});store.setSetting('stats_message_id',message.id);}
  };
  update().catch(e=>log('warn','Live stats unavailable',{message:e.message}));setInterval(()=>update().catch(e=>log('warn','Live stats update failed',{message:e.message})),cfg.statsIntervalMs).unref();
 }else log('info','STATS_CHANNEL_ID not configured; live counter disabled.');
 if(cfg.reportChannelId){
  let lastDate='';setInterval(async()=>{
   const d=new Date(),date=d.toISOString().slice(0,10);if(d.getUTCHours()!==cfg.reportHourUtc||date===lastDate)return;lastDate=date;
   try{const [f,p]=await Promise.all([api.flightCount(),api.playerStats()]),ch=await client.channels.fetch(cfg.reportChannelId);
    if(ch?.isTextBased())await ch.send({embeds:[{color:0x2878C8,title:'Atlas scheduled statistics',description:`Active flights: **${f?.activeFlights??f?.active??f?.count??'Unavailable'}**\nPlayers online: **${p?.current??p?.online??p?.playersOnline??'Unavailable'}**`,timestamp:new Date().toISOString()}]});
   }catch(e){log('warn','Daily report skipped',{message:e.message});}
  },60000).unref();
 }
 const health=async()=>{if(!api.configured)return;try{const [a,r]=await Promise.all([api.health(),api.robloxHealth()]);log('info','API health check',{api:a?.status||'ok',roblox:r?.status||'ok',serversOnline:r?.serversOnline});}catch(e){log('warn','API health check failed',{message:e.message});}};
 health();setInterval(health,300000).unref();
 const backup=()=>store.backup().then(file=>log('info','Database backup completed',{file})).catch(e=>log('error','Database backup failed',{message:e.message}));
 backup();setInterval(backup,cfg.backupIntervalMs).unref();
 if(!api.configured)log('info','Atlas API not configured; flight, player and Roblox commands are waiting for integration.');
}
let closing=false;
async function shutdown(signal){if(closing)return;closing=true;log('info','Atlas shutting down',{signal});client.destroy();store.close();process.exit(0);}
process.once('SIGINT',()=>shutdown('SIGINT'));process.once('SIGTERM',()=>shutdown('SIGTERM'));
process.on('unhandledRejection',e=>log('error','Unhandled rejection',{message:e?.message||String(e)}));
process.on('uncaughtException',e=>{log('error','Uncaught exception',{message:e.message,stack:e.stack});process.exit(1);});
client.login(cfg.token).catch(e=>{log('error','Discord login failed',{message:e.message});process.exit(1);});
