import {REST,Routes} from 'discord.js';
import {cfg,validateConfig} from './config.js';
import {commands} from './commands.js';
validateConfig();
const rest=new REST({version:'10'}).setToken(cfg.token);
try{
 await rest.put(Routes.applicationGuildCommands(cfg.clientId,cfg.guildId),{body:commands.map(c=>c.data.toJSON())});
 console.log(JSON.stringify({level:'info',message:'Slash commands deployed',count:commands.length,guildId:cfg.guildId}));
}catch(e){console.error(JSON.stringify({level:'error',message:'Command deployment failed',error:e.message}));process.exitCode=1;}
