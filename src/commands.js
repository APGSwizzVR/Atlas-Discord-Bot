import { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, time, TimestampStyles } from 'discord.js';
import { cfg } from './config.js';
import { store } from './db.js';
import { api } from './api.js';

const makeEmbed = (title, description) => new EmbedBuilder().setColor(0x2878C8).setTitle(String(title).slice(0,256)).setDescription(description ? String(description).slice(0,4000) : null).setTimestamp();
const success = (title, description) => new EmbedBuilder().setColor(0x23865B).setTitle(title).setDescription(description).setTimestamp();
const text = (value, max=900) => String(value ?? '—').slice(0,max);
const count = value => Number.isFinite(Number(value)) ? new Intl.NumberFormat('en-IE').format(Number(value)) : 'Unavailable';
const validUrl = value => { try { return ['http:','https:'].includes(new URL(value).protocol); } catch { return false; } };
const roleIds = member => member?.roles?.cache ? [...member.roles.cache.keys()] : (Array.isArray(member?.roles) ? member.roles : []);
const hasRole = (member, ids) => ids.some(id => roleIds(member).includes(id));
const isAdmin = i => Boolean(i.memberPermissions?.has(PermissionFlagsBits.Administrator) || hasRole(i.member,cfg.adminRoles));
const isMod = i => Boolean(isAdmin(i) || i.memberPermissions?.has(PermissionFlagsBits.ModerateMembers) || hasRole(i.member,cfg.moderatorRoles));
const isStaff = i => Boolean(isMod(i) || hasRole(i.member,cfg.staffRoles));
const needMod = i => { if (!isMod(i)) throw Error('You do not have permission to use this command.'); };
const needAdmin = i => { if (!isAdmin(i)) throw Error('This action requires an Atlas administrator.'); };
const needStaff = i => { if (!isStaff(i)) throw Error('You do not have permission to use this command.'); };
const needBot = (i,p) => { if (!i.guild.members.me.permissions.has(p)) throw Error('The bot is missing a required Discord permission.'); };
const addUser = b => b.addUserOption(o=>o.setName('user').setDescription('Discord user').setRequired(true));
const addReason = b => b.addStringOption(o=>o.setName('reason').setDescription('Reason').setRequired(false).setMaxLength(500));
const addRobloxUser = b => b.addStringOption(o=>o.setName('roblox_user').setDescription('Roblox username or numeric user ID').setRequired(true).setMaxLength(32));

function record(i, action, target, reason, metadata) {
  store.audit({guildId:i.guildId,targetId:target?.id,targetLabel:target?.tag || target?.user?.tag,moderatorId:i.user.id,action,reason,metadata});
}
async function checkTarget(i, member) {
  if ([i.user.id,i.client.user.id,i.guild.ownerId].includes(member.id)) throw Error('That member cannot be moderated.');
  const actor = await i.guild.members.fetch(i.user.id);
  if (i.guild.ownerId !== i.user.id && actor.roles.highest.comparePositionTo(member.roles.highest) <= 0) throw Error('Your highest role must be above the target member.');
  if (i.guild.members.me.roles.highest.comparePositionTo(member.roles.highest) <= 0) throw Error('The bot role must be above the target member.');
}
async function logAction(i, title, description) {
  if (!cfg.logChannelId) return;
  const channel = await i.guild.channels.fetch(cfg.logChannelId).catch(()=>null);
  if (channel?.isTextBased()) await channel.send({embeds:[makeEmbed(title,description)]}).catch(()=>null);
}
async function setMuted(guild, member, enabled) {
  if (!cfg.muteRoleId) throw Error('MUTE_ROLE_ID is not configured. Create a dedicated muted role and set its ID.');
  const role = await guild.roles.fetch(cfg.muteRoleId).catch(()=>null);
  if (!role) throw Error('The configured muted role does not exist.');
  if (guild.members.me.roles.highest.comparePositionTo(role) <= 0) throw Error('The bot role must be above the muted role.');
  await guild.channels.fetch();
  const failedChannels = [];
  for (const channel of guild.channels.cache.values()) {
    if (!channel.permissionOverwrites?.edit) continue;
    const overwrite = channel.isVoiceBased()
      ? {Speak:enabled ? false : null, Stream:enabled ? false : null}
      : {AddReactions:enabled ? false : null, UseExternalEmojis:enabled ? false : null, UseExternalStickers:enabled ? false : null};
    try {
      await channel.permissionOverwrites.edit(role,overwrite);
    } catch {
      failedChannels.push(channel.name);
    }
  }
  if (failedChannels.length) {
    throw Error('Could not update muted-role permissions in: ' + failedChannels.slice(0,5).join(', ') + '. Give the bot Manage Channels permission.');
  }
  if (enabled) await member.roles.add(role,'Atlas mute');
  else await member.roles.remove(role,'Atlas unmute');
}

const commands = [];
commands.push({data:addReason(addUser(new SlashCommandBuilder().setName('ban').setDescription('Ban a member from this server.'))),async execute(i){
  needMod(i); needBot(i,PermissionFlagsBits.BanMembers);
  const u=i.options.getUser('user',true), why=i.options.getString('reason')||'No reason provided';
  const m=await i.guild.members.fetch(u.id).catch(()=>null); if(m) await checkTarget(i,m);
  await i.guild.members.ban(u,{reason:i.user.tag+': '+why}); record(i,'ban',u,why);
  await logAction(i,'Member banned',u.tag+' · '+why);
  return i.reply({embeds:[success('Member banned',u.tag+' was banned. Reason: '+text(why))],ephemeral:true});
}});
commands.push({data:addReason(addUser(new SlashCommandBuilder().setName('kick').setDescription('Kick a member from this server.'))),async execute(i){
  needMod(i); needBot(i,PermissionFlagsBits.KickMembers);
  const u=i.options.getUser('user',true), why=i.options.getString('reason')||'No reason provided';
  const m=await i.guild.members.fetch(u.id).catch(()=>null); if(!m) throw Error('That user is not a member of this server.');
  await checkTarget(i,m); await m.kick(i.user.tag+': '+why); record(i,'kick',m,why);
  await logAction(i,'Member kicked',u.tag+' · '+why);
  return i.reply({embeds:[success('Member kicked',u.tag+' was kicked.')],ephemeral:true});
}});
commands.push({data:addReason(addUser(new SlashCommandBuilder().setName('timeout').setDescription('Timeout a member for a number of minutes.').addIntegerOption(o=>o.setName('minutes').setDescription('1–40320 minutes').setRequired(true).setMinValue(1).setMaxValue(40320)))),async execute(i){
  needMod(i); needBot(i,PermissionFlagsBits.ModerateMembers);
  const u=i.options.getUser('user',true),m=await i.guild.members.fetch(u.id),mins=i.options.getInteger('minutes',true),why=i.options.getString('reason')||'No reason provided';
  await checkTarget(i,m); await m.timeout(mins*60000,i.user.tag+': '+why); record(i,'timeout',m,why,{minutes:mins});
  await logAction(i,'Member timed out',u.tag+' · '+mins+' minutes · '+why);
  return i.reply({embeds:[success('Member timed out',u.tag+' · '+mins+' minutes.')],ephemeral:true});
}});
commands.push({data:addReason(addUser(new SlashCommandBuilder().setName('mute').setDescription('Apply the configured muted role.'))),async execute(i){
  needMod(i); const u=i.options.getUser('user',true),m=await i.guild.members.fetch(u.id),why=i.options.getString('reason')||'No reason provided';
  await checkTarget(i,m); await setMuted(i.guild,m,true); record(i,'mute',m,why); await logAction(i,'Member muted',u.tag+' · '+why);
  return i.reply({embeds:[success('Member muted',u.tag+' received the muted role.')],ephemeral:true});
}});
commands.push({data:new SlashCommandBuilder().setName('unban').setDescription('Remove a server ban.').addStringOption(o=>o.setName('user_id').setDescription('Discord user ID').setRequired(true).setMinLength(17).setMaxLength(22)).addStringOption(o=>o.setName('reason').setDescription('Reason').setMaxLength(500)),async execute(i){
  needMod(i); needBot(i,PermissionFlagsBits.BanMembers);
  const id=i.options.getString('user_id',true),why=i.options.getString('reason')||'No reason provided';
  await i.guild.bans.remove(id,i.user.tag+': '+why); record(i,'unban',{id,tag:id},why); await logAction(i,'Member unbanned',id+' · '+why);
  return i.reply({embeds:[success('Ban removed','User '+id+' was unbanned.')],ephemeral:true});
}});
commands.push({data:addReason(addUser(new SlashCommandBuilder().setName('unmute').setDescription('Remove the configured muted role.'))),async execute(i){
  needMod(i); const u=i.options.getUser('user',true),m=await i.guild.members.fetch(u.id),why=i.options.getString('reason')||'No reason provided';
  await checkTarget(i,m); await setMuted(i.guild,m,false); record(i,'unmute',m,why); await logAction(i,'Member unmuted',u.tag+' · '+why);
  return i.reply({embeds:[success('Member unmuted',u.tag+' had the muted role removed.')],ephemeral:true});
}});
commands.push({data:addReason(addUser(new SlashCommandBuilder().setName('warn').setDescription('Issue a persistent warning.'))),async execute(i){
  needMod(i); const u=i.options.getUser('user',true),why=i.options.getString('reason')||'No reason provided';
  const m=await i.guild.members.fetch(u.id).catch(()=>null); if(m) await checkTarget(i,m);
  const id=store.warn(i.guildId,u.id,i.user.id,why); record(i,'warn',u,why,{warningId:id}); await logAction(i,'Warning issued',u.tag+' · '+why);
  return i.reply({embeds:[success('Warning issued',u.tag+' received warning #'+id+'. Reason: '+text(why))],ephemeral:true});
}});
commands.push({data:addUser(new SlashCommandBuilder().setName('warnings').setDescription('View a member’s recent warnings.')),async execute(i){
  needMod(i); const u=i.options.getUser('user',true),d=store.warnings(i.guildId,u.id),e=makeEmbed('Warnings · '+u.tag,'Total recorded warnings: **'+d.total+'**');
  if(d.items.length)e.addFields({name:'Recent warnings',value:d.items.map(w=>'**#'+w.id+'** '+text(w.reason,160)+'\\nModerator: <@'+w.moderatorId+'> · '+time(new Date(w.createdAt.replace(' ','T')+'Z'),TimestampStyles.RelativeTime)).join('\\n\\n').slice(0,1024)});
  return i.reply({embeds:[e],ephemeral:true});
}});
commands.push({data:addUser(new SlashCommandBuilder().setName('clearwarnings').setDescription('Clear all warnings for a member.')),async execute(i){
  needAdmin(i); const u=i.options.getUser('user',true),n=store.clearWarnings(i.guildId,u.id); record(i,'clearwarnings',u,'Warnings cleared',{count:n});
  await logAction(i,'Warnings cleared',u.tag+' · '+n+' record(s)');
  return i.reply({embeds:[success('Warnings cleared','Removed '+n+' warning record(s) for '+u.tag+'.')],ephemeral:true});
}});
commands.push({data:new SlashCommandBuilder().setName('purge').setDescription('Delete recent messages.').addIntegerOption(o=>o.setName('amount').setDescription('Number of messages to delete').setRequired(true).setMinValue(2).setMaxValue(cfg.maxPurge)),async execute(i){
  needMod(i); needBot(i,PermissionFlagsBits.ManageMessages);
  const amount=i.options.getInteger('amount',true),deleted=await i.channel.bulkDelete(amount,true);
  record(i,'purge',null,'Bulk deletion',{requested:amount,deleted:deleted.size,channelId:i.channelId});
  return i.reply({content:'Deleted '+deleted.size+' message(s). Messages older than 14 days cannot be bulk-deleted.',ephemeral:true});
}});
commands.push({data:addUser(new SlashCommandBuilder().setName('userinfo').setDescription('Show information about a server member.')),async execute(i){
  needStaff(i); const u=i.options.getUser('user',true),m=await i.guild.members.fetch(u.id).catch(()=>null),e=makeEmbed('User information · '+u.tag);
  e.setThumbnail(u.displayAvatarURL()).addFields(
    {name:'User ID',value:u.id,inline:true},{name:'Account created',value:'<t:'+Math.floor(u.createdTimestamp/1000)+':R>',inline:true},
    {name:'Joined server',value:m?'<t:'+Math.floor(m.joinedTimestamp/1000)+':R>':'Not a member',inline:true},
    {name:'Bot account',value:u.bot?'Yes':'No',inline:true},
    {name:'Roles',value:m?(m.roles.cache.filter(r=>r.id!==i.guild.id).map(r=>r.toString()).join(', ').slice(0,1024)||'None'):'—'}
  );
  return i.reply({embeds:[e],ephemeral:true});
}});
commands.push({data:new SlashCommandBuilder().setName('stafflist').setDescription('List configured staff members.'),async execute(i){
  needStaff(i); await i.guild.members.fetch(); const ids=[...new Set([...cfg.adminRoles,...cfg.moderatorRoles,...cfg.staffRoles])],fields=[];
  for(const id of ids){const role=await i.guild.roles.fetch(id).catch(()=>null);if(!role)continue;const names=role.members.map(m=>m.user.tag).slice(0,25);fields.push({name:role.name,value:names.join('\\n')||'No members assigned',inline:true});}
  const e=makeEmbed('Atlas staff',fields.length?'Configured staff roles and members.':'No staff roles are configured.'); if(fields.length)e.addFields(fields.slice(0,25));
  return i.reply({embeds:[e],ephemeral:true});
}});

commands.push({data:new SlashCommandBuilder().setName('flight').setDescription('Show flight details and its flight plan.').addStringOption(o=>o.setName('callsign').setDescription('Flight callsign').setRequired(true).setMaxLength(16)),async execute(i){
  const callsign=i.options.getString('callsign',true).toUpperCase(),f=await api.flight(callsign);
  if(!f)return i.reply({content:'No active flight found for '+callsign+'.',ephemeral:true});
  const e=makeEmbed(f.callsign||f.flightNumber||'Flight',f.status?'Status: **'+text(f.status,80)+'**':null);
  for(const [name,value] of [['Airline',f.airline],['Flight number',f.flightNumber],['Aircraft',f.aircraft],['Registration',f.registration],['Departure',f.departure],['Arrival',f.arrival],['Altitude',f.altitude],['Ground speed',f.groundSpeed],['Route',f.route],['Flight plan',f.flightPlan]])if(value)e.addFields({name,value:text(value,1024),inline:!['Route','Flight plan'].includes(name)});
  if(validUrl(f.imageUrl))e.setThumbnail(f.imageUrl); return i.reply({embeds:[e]});
}});
commands.push({data:new SlashCommandBuilder().setName('flights').setDescription('List all currently active flights.'),async execute(i){
  const r=await api.flights(),flights=Array.isArray(r)?r:r?.flights;
  if(!Array.isArray(flights)||!flights.length)return i.reply({content:'There are currently no active flights.',ephemeral:true});
  const lines=flights.slice(0,25).map(f=>'**'+text(f.callsign||f.flightNumber||'Unknown',32)+'** · '+text(f.departure,8)+' → '+text(f.arrival,8)+' · '+text(f.aircraft,45));
  const e=makeEmbed('Active flights · '+flights.length,lines.join('\\n')); if(flights.length>25)e.setFooter({text:'Showing 25 of '+flights.length});
  return i.reply({embeds:[e]});
}});
commands.push({data:new SlashCommandBuilder().setName('flightcount').setDescription('Show the current active-flight count.'),async execute(i){
  const r=await api.flightCount(),n=r?.activeFlights??r?.active??r?.count;
  if(!Number.isFinite(Number(n)))throw Error('The API response is missing an active flight count.');
  return i.reply({embeds:[makeEmbed('Active flights','**'+count(n)+'** active flights')]});
}});
commands.push({data:new SlashCommandBuilder().setName('chart').setDescription('Open an airport chart privately.').addStringOption(o=>o.setName('icao').setDescription('Four-letter ICAO code').setRequired(true).setMinLength(4).setMaxLength(4)),async execute(i){
  const icao=i.options.getString('icao',true).toUpperCase(); if(!/^[A-Z]{4}$/.test(icao))throw Error('Enter a valid four-letter ICAO code.');
  const r=await api.chart(icao),link=r?.chartUrl||r?.url; if(!validUrl(link))throw Error('No valid chart URL was returned for this airport.');
  const e=makeEmbed(icao+' airport chart',r?.title||'Open the airport chart using the link below.').setURL(link); if(validUrl(r?.imageUrl))e.setImage(r.imageUrl);
  return i.reply({embeds:[e],ephemeral:true});
}});
commands.push({data:new SlashCommandBuilder().setName('playercount').setDescription('Show live and historical player statistics.'),async execute(i){
  const s=await api.playerStats(),n=s?.current??s?.online??s?.playersOnline;
  if(!Number.isFinite(Number(n)))throw Error('The API response is missing the current player count.');
  const e=makeEmbed('Player statistics','Currently online: **'+count(n)+'**').addFields(
    {name:'Last 24 hours',value:count(s.last24Hours??s['24h']),inline:true},
    {name:'Last 7 days',value:count(s.last7Days??s['7d']),inline:true},
    {name:'Last 365 days',value:count(s.last365Days??s['365d']),inline:true}
  );
  return i.reply({embeds:[e]});
}});
for(const [commandName,description,adminOnly] of [['gameban','Ban a Roblox player from the Atlas experience.',true],['gamekick','Kick a Roblox player from their active session.',false],['gameunban','Remove a Roblox experience ban.',true]]){
  commands.push({data:addReason(addRobloxUser(new SlashCommandBuilder().setName(commandName).setDescription(description))),async execute(i){
    if(adminOnly)needAdmin(i);else needMod(i);
    const username=i.options.getString('roblox_user',true),why=i.options.getString('reason')||'No reason provided';
    const result=await api.game(commandName.replace('game',''),{username,reason:why,moderatorDiscordId:i.user.id});
    if(result?.success===false)throw Error(result.message||'The game moderation API rejected the action.');
    record(i,commandName,{id:result?.robloxUserId||username,tag:username},why,result);
    const title=commandName==='gameban'?'Roblox player banned':commandName==='gamekick'?'Roblox player kicked':'Roblox ban removed';
    return i.reply({embeds:[success(title,text(result?.username||username,80)+' · '+text(result?.message||'Request accepted by Atlas API',300))],ephemeral:true});
  }});
}
export { commands };