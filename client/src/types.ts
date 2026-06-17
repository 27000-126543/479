export type VehicleType = 'magic_bus' | 'floating_tram' | 'portal';

export type Weather = 'sunny' | 'cloudy' | 'rainy' | 'stormy' | 'magic_tide';

export type TimePeriod = 'morning_peak' | 'daytime' | 'evening_peak' | 'night';

export type EventType = 'vehicle_breakdown' | 'passenger_dispute' | 'magic_tide' | 'route_obstacle' | 'energy_shortage';

export type EventStatus = 'pending' | 'handling' | 'resolved' | 'failed';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface Player {
  id: string;
  name: string;
  companyName: string;
  gold: number;
  reputation: number;
  satisfaction: number;
  totalCapacity: number;
  guildId: string | null;
  createdAt: number;
  lastLogin: number;
}

export interface Vehicle {
  id: string;
  playerId: string;
  name: string;
  type: VehicleType;
  capacity: number;
  maxEnergy: number;
  currentEnergy: number;
  speed: number;
  level: number;
  status: 'idle' | 'running' | 'maintenance' | 'broken';
  currentRouteId: string | null;
  currentStopIndex: number;
  passengers: number;
  onTimeRate: number;
  totalTrips: number;
  onTimeTrips: number;
  rarity: Rarity;
}

export interface Route {
  id: string;
  playerId: string;
  name: string;
  stops: RouteStop[];
  vehicleIds: string[];
  baseFrequency: number;
  currentFrequency: number;
  popularity: number;
  totalPassengers: number;
  revenue: number;
  status: 'active' | 'inactive';
  rarity: Rarity;
}

export interface RouteStop {
  id: string;
  name: string;
  x: number;
  y: number;
  populationDensity: number;
}

export interface ActiveTrip {
  id: string;
  vehicleId: string;
  routeId: string;
  playerId: string;
  startTime: number;
  expectedEndTime: number;
  currentStopIndex: number;
  passengers: number;
  progress: number;
  status: 'in_progress' | 'completed' | 'delayed';
}

export interface GameEvent {
  id: string;
  playerId: string;
  type: EventType;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: EventStatus;
  createdAt: number;
  resolvedAt: number | null;
  reward: { gold?: number; reputation?: number; satisfaction?: number };
  penalty: { gold?: number; reputation?: number; satisfaction?: number };
  relatedVehicleId?: string;
  relatedRouteId?: string;
  options: EventOption[];
}

export interface EventOption {
  id: string;
  text: string;
  cost?: { gold?: number; energy?: number };
  successRate: number;
  successReward: { gold?: number; reputation?: number; satisfaction?: number };
  failurePenalty: { gold?: number; reputation?: number; satisfaction?: number };
}

export interface MarketListing {
  id: string;
  sellerId: string;
  sellerName: string;
  itemType: 'route_license' | 'vehicle_blueprint';
  itemId: string;
  itemName: string;
  itemRarity: Rarity;
  price: number;
  suggestedMinPrice: number;
  suggestedMaxPrice: number;
  createdAt: number;
  expiresAt: number;
  status: 'active' | 'sold' | 'expired' | 'cancelled';
}

export interface Guild {
  id: string;
  name: string;
  leaderId: string;
  members: string[];
  level: number;
  hubLevel: number;
  materials: Record<string, number>;
  gold: number;
  totalContribution: number;
  createdAt: number;
  buffs: {
    dispatchEfficiency: number;
    energyBonus: number;
    revenueBonus: number;
  };
}

export interface DailyReport {
  id: string;
  playerId: string;
  date: string;
  totalPassengers: number;
  totalRevenue: number;
  onTimeRate: number;
  satisfaction: number;
  eventsHandled: number;
  eventsSuccessRate: number;
  routeStats: RouteDailyStat[];
}

export interface RouteDailyStat {
  routeId: string;
  routeName: string;
  passengers: number;
  revenue: number;
  onTimeRate: number;
  passengerHeatmap: number[];
}

export interface LeaderboardEntry {
  playerId: string;
  playerName: string;
  companyName: string;
  totalCapacity: number;
  satisfaction: number;
  guildContribution: number;
  rank: number;
}

export interface GameState {
  time: number;
  timePeriod: TimePeriod;
  weather: Weather;
  day: number;
  isMagicTide: boolean;
  globalMultiplier: number;
}

export interface WeeklySummary {
  totalPassengers: number;
  totalRevenue: number;
  avgOnTimeRate: number;
  avgSatisfaction: number;
  revenueTrend: number[];
  passengerTrend: number[];
  onTimeTrend: number[];
}
