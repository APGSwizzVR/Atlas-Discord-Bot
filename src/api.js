import { cfg } from './config.js';

export class ApiNotConfigured extends Error {
  constructor() {
    super('Atlas API is not configured. Add ATLAS_API_BASE_URL and ATLAS_API_KEY when your API is ready.');
    this.code = 'API_NOT_CONFIGURED';
  }
}

export class AtlasApi {
  get configured() { return Boolean(cfg.apiBase && cfg.apiKey); }

  async request(route, { method = 'GET', body } = {}) {
    if (!this.configured) throw new ApiNotConfigured();
    const url = new URL(route, cfg.apiBase + '/');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.apiTimeoutMs);
    const started = Date.now();
    try {
      const response = await fetch(url, {
        method,
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          Authorization: 'Bearer ' + cfg.apiKey,
          ...(body ? { 'Content-Type': 'application/json' } : {})
        },
        ...(body ? { body: JSON.stringify(body) } : {})
      });
      const latencyMs = Date.now() - started;
      if (!response.ok) {
        console.warn(JSON.stringify({ level: 'warn', event: 'atlas_api_failure', route, status: response.status, latencyMs }));
        throw new Error('Atlas API returned HTTP ' + response.status);
      }
      console.info(JSON.stringify({ level: 'debug', event: 'atlas_api_response', route, status: response.status, latencyMs }));
      if (response.status === 204) return null;
      return await response.json();
    } catch (error) {
      const latencyMs = Date.now() - started;
      if (error.name === 'AbortError') {
        console.warn(JSON.stringify({ level: 'warn', event: 'atlas_api_timeout', route, latencyMs }));
        throw new Error('Atlas API request timed out.');
      }
      if (!String(error.message).startsWith('Atlas API returned HTTP ')) {
        console.warn(JSON.stringify({ level: 'warn', event: 'atlas_api_unreachable', route, latencyMs, message: error.message }));
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  health() { return this.request(cfg.healthPath); }
  flight(callsign) { return this.request(cfg.flightsPath + '/' + encodeURIComponent(callsign)); }
  flights() { return this.request(cfg.flightsPath + '?status=active'); }
  flightCount() { return this.request(cfg.flightCountPath); }
  playerStats() { return this.request(cfg.playerStatsPath); }
  chart(icao) { return this.request(cfg.chartPath.replace('{icao}', encodeURIComponent(icao))); }
  game(action, payload) { return this.request(cfg.gamePath + '/' + action, { method: 'POST', body: payload }); }
  robloxHealth() { return this.request(cfg.robloxHealthPath); }
}

export const api = new AtlasApi();
