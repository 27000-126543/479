import { v4 as uuidv4 } from 'uuid';
import { getDb } from './database';
import { Player, Vehicle, Route, Rarity, VehicleType, RouteStop } from './types';

const VEHICLE_TEMPLATES: Record<VehicleType, { capacity: number; energy: number; speed: number; basePrice: number }> = {
  magic_bus: { capacity: 50, energy: 100, speed: 30, basePrice: 5000 },
  floating_tram: { capacity: 80, energy: 150, speed: 25, basePrice: 8000 },
  portal: { capacity: 200, energy: 300, speed: 100, basePrice: 20000 }
};

const RARITY_MULTIPLIERS: Record<Rarity, number> = {
  common: 1,
  uncommon: 1.2,
  rare: 1.5,
  epic: 2,
  legendary: 3
};

export class PlayerManager {
  createPlayer(name: string, companyName: string): Player {
    const db = getDb();
    const id = uuidv4();
    const now = Date.now();

    const stmt = db.prepare(`
      INSERT INTO players (id, name, company_name, gold, reputation, satisfaction, total_capacity, created_at, last_login)
      VALUES (?, ?, ?, 20000, 50, 75, 0, ?, ?)
    `);
    stmt.run(id, name, companyName, now, now);

    return this.getPlayer(id)!;
  }

  getPlayer(playerId: string): Player | null {
    const db = getDb();
    const row = db.prepare('SELECT * FROM players WHERE id = ?').get(playerId) as any;
    
    if (!row) return null;

    return {
      id: row.id,
      name: row.name,
      companyName: row.company_name,
      gold: row.gold,
      reputation: row.reputation,
      satisfaction: row.satisfaction,
      totalCapacity: row.total_capacity,
      guildId: row.guild_id,
      createdAt: row.created_at,
      lastLogin: row.last_login
    };
  }

  getPlayerByName(name: string): Player | null {
    const db = getDb();
    const row = db.prepare('SELECT * FROM players WHERE name = ?').get(name) as any;
    
    if (!row) return null;

    return {
      id: row.id,
      name: row.name,
      companyName: row.company_name,
      gold: row.gold,
      reputation: row.reputation,
      satisfaction: row.satisfaction,
      totalCapacity: row.total_capacity,
      guildId: row.guild_id,
      createdAt: row.created_at,
      lastLogin: row.last_login
    };
  }

  updatePlayerGold(playerId: string, amount: number): boolean {
    const db = getDb();
    const player = this.getPlayer(playerId);
    if (!player) return false;
    if (player.gold + amount < 0) return false;

    db.prepare('UPDATE players SET gold = gold + ? WHERE id = ?').run(amount, playerId);
    return true;
  }

  updatePlayerReputation(playerId: string, amount: number) {
    const db = getDb();
    db.prepare('UPDATE players SET reputation = MIN(100, MAX(0, reputation + ?)) WHERE id = ?').run(amount, playerId);
  }

  updatePlayerSatisfaction(playerId: string, amount: number) {
    const db = getDb();
    db.prepare('UPDATE players SET satisfaction = MIN(100, MAX(0, satisfaction + ?)) WHERE id = ?').run(amount, playerId);
  }

  updateTotalCapacity(playerId: string) {
    const db = getDb();
    const row = db.prepare(`
      SELECT SUM(capacity) as total FROM vehicles WHERE player_id = ? AND status != 'broken'
    `).get(playerId) as any;
    
    const total = row?.total || 0;
    db.prepare('UPDATE players SET total_capacity = ? WHERE id = ?').run(total, playerId);
  }

  purchaseVehicle(playerId: string, type: VehicleType, rarity: Rarity = 'common'): Vehicle | null {
    const db = getDb();
    const player = this.getPlayer(playerId);
    if (!player) return null;

    const template = VEHICLE_TEMPLATES[type];
    const rarityMult = RARITY_MULTIPLIERS[rarity];
    const price = Math.floor(template.basePrice * rarityMult);

    if (player.gold < price) return null;

    this.updatePlayerGold(playerId, -price);

    const id = uuidv4();
    const capacity = Math.floor(template.capacity * rarityMult);
    const maxEnergy = Math.floor(template.energy * rarityMult);
    
    const names: Record<VehicleType, string[]> = {
      magic_bus: ['星辰号', '月光号', '彩虹号', '魔法巴士', '精灵号'],
      floating_tram: ['云端号', '极光号', '悬浮电车', '银河号', '彗星号'],
      portal: ['传送门α', '传送门β', '传送门γ', '时空门', '次元门']
    };
    
    const name = names[type][Math.floor(Math.random() * names[type].length)] + ` #${Math.floor(Math.random() * 1000)}`;

    db.prepare(`
      INSERT INTO vehicles (id, player_id, name, type, capacity, max_energy, current_energy, speed, level, status, rarity)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'idle', ?)
    `).run(id, playerId, name, type, capacity, maxEnergy, maxEnergy, template.speed * rarityMult, rarity);

    this.updateTotalCapacity(playerId);

    return this.getVehicle(id);
  }

  getVehicle(vehicleId: string): Vehicle | null {
    const db = getDb();
    const row = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicleId) as any;
    
    if (!row) return null;

    return {
      id: row.id,
      playerId: row.player_id,
      name: row.name,
      type: row.type as VehicleType,
      capacity: row.capacity,
      maxEnergy: row.max_energy,
      currentEnergy: row.current_energy,
      speed: row.speed,
      level: row.level,
      status: row.status as any,
      currentRouteId: row.current_route_id,
      currentStopIndex: row.current_stop_index,
      passengers: row.passengers,
      onTimeRate: row.on_time_rate,
      totalTrips: row.total_trips,
      onTimeTrips: row.on_time_trips,
      rarity: row.rarity as Rarity
    };
  }

  getPlayerVehicles(playerId: string): Vehicle[] {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM vehicles WHERE player_id = ?').all(playerId) as any[];
    
    return rows.map(row => ({
      id: row.id,
      playerId: row.player_id,
      name: row.name,
      type: row.type as VehicleType,
      capacity: row.capacity,
      maxEnergy: row.max_energy,
      currentEnergy: row.current_energy,
      speed: row.speed,
      level: row.level,
      status: row.status as any,
      currentRouteId: row.current_route_id,
      currentStopIndex: row.current_stop_index,
      passengers: row.passengers,
      onTimeRate: row.on_time_rate,
      totalTrips: row.total_trips,
      onTimeTrips: row.on_time_trips,
      rarity: row.rarity as Rarity
    }));
  }

  createRoute(playerId: string, name: string, stops: RouteStop[], rarity: Rarity = 'common'): Route | null {
    const db = getDb();
    const player = this.getPlayer(playerId);
    if (!player) return null;

    const cost = 2000 * stops.length * RARITY_MULTIPLIERS[rarity];
    if (player.gold < cost) return null;

    this.updatePlayerGold(playerId, -cost);

    const id = uuidv4();
    const baseFrequency = Math.max(5, 30 - stops.length * 2);

    db.prepare(`
      INSERT INTO routes (id, player_id, name, stops, base_frequency, current_frequency, rarity)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, playerId, name, JSON.stringify(stops), baseFrequency, baseFrequency, rarity);

    return this.getRoute(id);
  }

  getRoute(routeId: string): Route | null {
    const db = getDb();
    const row = db.prepare('SELECT * FROM routes WHERE id = ?').get(routeId) as any;
    
    if (!row) return null;

    return {
      id: row.id,
      playerId: row.player_id,
      name: row.name,
      stops: JSON.parse(row.stops),
      vehicleIds: JSON.parse(row.vehicle_ids || '[]'),
      baseFrequency: row.base_frequency,
      currentFrequency: row.current_frequency,
      popularity: row.popularity,
      totalPassengers: row.total_passengers,
      revenue: row.revenue,
      status: row.status as any,
      rarity: row.rarity as Rarity
    };
  }

  getPlayerRoutes(playerId: string): Route[] {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM routes WHERE player_id = ?').all(playerId) as any[];
    
    return rows.map(row => ({
      id: row.id,
      playerId: row.player_id,
      name: row.name,
      stops: JSON.parse(row.stops),
      vehicleIds: JSON.parse(row.vehicle_ids || '[]'),
      baseFrequency: row.base_frequency,
      currentFrequency: row.current_frequency,
      popularity: row.popularity,
      totalPassengers: row.total_passengers,
      revenue: row.revenue,
      status: row.status as any,
      rarity: row.rarity as Rarity
    }));
  }

  assignVehicleToRoute(playerId: string, vehicleId: string, routeId: string): boolean {
    const db = getDb();
    const vehicle = this.getVehicle(vehicleId);
    const route = this.getRoute(routeId);

    if (!vehicle || !route || vehicle.playerId !== playerId || route.playerId !== playerId) {
      return false;
    }

    if (vehicle.status !== 'idle') return false;

    db.prepare("UPDATE vehicles SET status = 'running', current_route_id = ?, current_stop_index = 0 WHERE id = ?")
      .run(routeId, vehicleId);

    const vehicleIds = [...route.vehicleIds, vehicleId];
    db.prepare('UPDATE routes SET vehicle_ids = ? WHERE id = ?')
      .run(JSON.stringify(vehicleIds), routeId);

    return true;
  }

  removeVehicleFromRoute(playerId: string, vehicleId: string): boolean {
    const db = getDb();
    const vehicle = this.getVehicle(vehicleId);
    
    if (!vehicle || vehicle.playerId !== playerId) return false;
    if (!vehicle.currentRouteId) return false;

    const route = this.getRoute(vehicle.currentRouteId);
    if (!route) return false;

    db.prepare("UPDATE vehicles SET status = 'idle', current_route_id = NULL, current_stop_index = 0, passengers = 0 WHERE id = ?")
      .run(vehicleId);

    const vehicleIds = route.vehicleIds.filter(id => id !== vehicleId);
    db.prepare('UPDATE routes SET vehicle_ids = ? WHERE id = ?')
      .run(JSON.stringify(vehicleIds), route.id);

    return true;
  }

  chargeVehicle(vehicleId: string, amount: number): boolean {
    const db = getDb();
    const vehicle = this.getVehicle(vehicleId);
    if (!vehicle) return false;

    const cost = amount * 5;
    if (!this.updatePlayerGold(vehicle.playerId, -cost)) return false;

    const newEnergy = Math.min(vehicle.maxEnergy, vehicle.currentEnergy + amount);
    db.prepare('UPDATE vehicles SET current_energy = ? WHERE id = ?').run(newEnergy, vehicleId);

    return true;
  }
}

export const playerManager = new PlayerManager();
