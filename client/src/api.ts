const API_BASE = '/api';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: '请求失败' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  return response.json();
}

export const api = {
  getGameState: () => request('/game/state'),
  
  registerPlayer: (name: string, companyName: string) => 
    request<any>('/player/register', {
      method: 'POST',
      body: JSON.stringify({ name, companyName }),
    }),
  
  getPlayer: (id: string) => request<any>(`/player/${id}`),
  
  getPlayerVehicles: (id: string) => request<any>(`/player/${id}/vehicles`),
  
  getPlayerRoutes: (id: string) => request<any>(`/player/${id}/routes`),
  
  buyVehicle: (playerId: string, type: string, rarity: string) =>
    request<any>(`/player/${playerId}/vehicles/buy`, {
      method: 'POST',
      body: JSON.stringify({ type, rarity }),
    }),
  
  createRoute: (playerId: string, name: string, stops: any[], rarity: string) =>
    request<any>(`/player/${playerId}/routes/create`, {
      method: 'POST',
      body: JSON.stringify({ name, stops, rarity }),
    }),
  
  assignVehicle: (playerId: string, vehicleId: string, routeId: string) =>
    request<any>(`/player/${playerId}/vehicles/${vehicleId}/assign`, {
      method: 'POST',
      body: JSON.stringify({ routeId }),
    }),
  
  removeVehicle: (playerId: string, vehicleId: string) =>
    request<any>(`/player/${playerId}/vehicles/${vehicleId}/remove`, {
      method: 'POST',
    }),
  
  chargeVehicle: (playerId: string, vehicleId: string, amount: number) =>
    request<any>(`/player/${playerId}/vehicles/${vehicleId}/charge`, {
      method: 'POST',
      body: JSON.stringify({ amount }),
    }),
  
  getEvents: (playerId: string) => request<any>(`/player/${playerId}/events`),
  
  getEventHistory: (playerId: string) => request<any>(`/player/${playerId}/events/history`),
  
  handleEvent: (playerId: string, eventId: string, optionId: string) =>
    request<any>(`/player/${playerId}/events/${eventId}/handle`, {
      method: 'POST',
      body: JSON.stringify({ optionId }),
    }),
  
  getMarketListings: (itemType?: string) => 
    request<any>(`/market${itemType ? `?itemType=${itemType}` : ''}`),
  
  getRecentSales: (limit?: number) =>
    request<any>(`/market/recent-sales${limit ? `?limit=${limit}` : ''}`),
  
  getPlayerListings: (playerId: string) =>
    request<any>(`/market/player/${playerId}`),
  
  createListing: (data: any) =>
    request<any>('/market/list', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  
  buyListing: (listingId: string, buyerId: string) =>
    request<any>(`/market/${listingId}/buy`, {
      method: 'POST',
      body: JSON.stringify({ buyerId }),
    }),
  
  cancelListing: (listingId: string, playerId: string) =>
    request<any>(`/market/${listingId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ playerId }),
    }),
  
  getGuilds: () => request<any>('/guilds'),
  
  getGuild: (id: string) => request<any>(`/guilds/${id}`),
  
  createGuild: (leaderId: string, name: string) =>
    request<any>('/guilds/create', {
      method: 'POST',
      body: JSON.stringify({ leaderId, name }),
    }),
  
  joinGuild: (guildId: string, playerId: string) =>
    request<any>(`/guilds/${guildId}/join`, {
      method: 'POST',
      body: JSON.stringify({ playerId }),
    }),
  
  leaveGuild: (playerId: string) =>
    request<any>('/guilds/leave', {
      method: 'POST',
      body: JSON.stringify({ playerId }),
    }),
  
  contributeGuild: (playerId: string, materials: any, gold: number) =>
    request<any>('/guilds/contribute', {
      method: 'POST',
      body: JSON.stringify({ playerId, materials, gold }),
    }),
  
  upgradeHub: (guildId: string, playerId?: string) =>
    request<any>(`/guilds/${guildId}/upgrade-hub`, {
      method: 'POST',
      body: JSON.stringify({ playerId }),
    }),
  
  getGuildUpgradeProgress: (guildId: string) =>
    request<any>(`/guilds/${guildId}/upgrade-progress`),
  
  getGuildLogs: (guildId: string, limit?: number) =>
    request<any>(`/guilds/${guildId}/logs${limit ? `?limit=${limit}` : ''}`),
  
  getDailyReport: (playerId: string, date?: string) =>
    request<any>(`/reports/${playerId}/daily${date ? `?date=${date}` : ''}`),
  
  getWeeklyReport: (playerId: string) =>
    request<any>(`/reports/${playerId}/weekly`),
  
  getReportPDF: (playerId: string) => 
    `${API_BASE}/reports/${playerId}/pdf`,
  
  getLeaderboard: (category: string) =>
    request<any>(`/leaderboard/${category}`),
  
  getPlayerRank: (playerId: string) =>
    request<any>(`/player/${playerId}/rank`),
  
  getActiveTrips: (playerId: string) =>
    request<any>(`/player/${playerId}/trips`),
  
  getDispatchRecords: (playerId: string, limit?: number) =>
    request<any>(`/player/${playerId}/dispatch-records${limit ? `?limit=${limit}` : ''}`),
};
