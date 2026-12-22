import { cfg } from './config.js';
export class ApiNotConfigured extends Error {
 constructor(){super('Atlas API is not configured. Add ATLAS_API_BASE_URL and ATLAS_API_KEY when your API is ready.');this.code='API_NOT_CONFIGURED';}
}
export class AtlasApi {
 get configured(){return Boolean(cfg.apiBase&&cfg.apiKey);}
 async request(route,{method='GET',body}={}){
  if(!this.configured)throw new ApiNotConfigured();
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),cfg.apiTimeoutMs);
  try{
   const response=await fetch(new URL(route,`${cfg.apiBase}/`),{method,signal:controller.signal,headers:{Accept:'application/json',Authorization:`Bearer ${cfg.apiKey}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
   if(response.status===204)return null;
   if(!response.ok)throw new Error(`Atlas API returned HTTP ${response.status}`);
   return await response.json();
  }catch(e){if(e.name==='AbortError')throw new Error('Atlas API request timed out.');throw e;}
  finally{clearTimeout(timer);}
 }
 health(){return this.request(cfg.healthPath);}
 flight(c){return this.request(`${cfg.flightsPath}/${encodeURIComponent(c)}`);}
 flights(){return this.request(`${cfg.flightsPath}?status=active`);}
 flightCount(){return this.request(cfg.flightCountPath);}
 playerStats(){return this.request(cfg.playerStatsPath);}
 chart(icao){return this.request(cfg.chartPath.replace('{icao}',encodeURIComponent(icao)));}
 game(action,payload){return this.request(`${cfg.gamePath}/${action}`,{method:'POST',body:payload});}
 robloxHealth(){return this.request(cfg.robloxHealthPath);}
}
export const api=new AtlasApi();
