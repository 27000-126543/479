import { v4 as uuidv4 } from 'uuid';
import { getDb } from './database';
import { gameStateManager } from './gameState';
import { playerManager } from './playerManager';
import { ActiveTrip, Vehicle, Route, RouteStop } from './types';
import { broadcastTripsUpdate, broadcastVehiclesUpdate, broadcastRoutesUpdate } from './websocket';

export class DispatchEngine {
  private trips: Map<string, ActiveTrip> = new Map();
  private updateInterval: NodeJS.Timeout | null = null;
  private broadcastInterval: NodeJS.Timeout | null = null;
  private playerBroadcastQueue: Set<string> = new Set();

  addDispatchRecord(playerId: string, vehicleId: string, vehicleName: string, routeId: string, routeName: string, action: 'assign' | 'withdraw' | 'arrive', passengers: number = 0, startStop: string = '', endStop: string = '') {
    const db = getDb();
    db.prepare(`
      INSERT INTO dispatch_records (id, player_id, vehicle_id, vehicle_name, route_id, route_name, action, passengers, start_stop, end_stop, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), playerId, vehicleId, vehicleName, routeId, routeName, action, passengers, startStop, endStop, Date.now());
  }

  getDispatchRecords(playerId: string, limit: number = 20): any[] {
    const db = getDb();
    const rows = db.prepare(`
      SELECT * FROM dispatch_records
      WHERE player_id = ?
      ORDER BY created_at DESC
      LIMIT ?
    `).all(playerId, limit) as any[];

    return rows.map(row => ({
      id: row.id,
      playerId: row.player_id,
      vehicleId: row.vehicle_id,
      vehicleName: row.vehicle_name,
      routeId: row.route_id,
      routeName: row.route_name,
      action: row.action,
      passengers: row.passengers,
      startStop: row.start_stop,
      endStop: row.end_stop,
      createdAt: row.created_at,
    }));
  }

  start(intervalMs: number = 1000) {
    if (!this.updateInterval) {
      this.updateInterval = setInterval(() => this.updateTrips(), intervalMs);
    }
    if (!this.broadcastInterval) {
      this.broadcastInterval = setInterval(() => this.flushBroadcasts(), 2000);
    }
    gameStateManager.subscribe(() => this.recalculateAllFrequencies());
  }

  stop() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
    if (this.broadcastInterval) {
      clearInterval(this.broadcastInterval);
      this.broadcastInterval = null;
    }
  }

  private flushBroadcasts() {
    const playerIds = Array.from(this.playerBroadcastQueue);
    this.playerBroadcastQueue.clear();
    for (const playerId of playerIds) {
      try {
        broadcastTripsUpdate(playerId);
        broadcastVehiclesUpdate(playerId);
        broadcastRoutesUpdate(playerId);
      } catch (e) {}
    }
  }

  private queueBroadcast(playerId: string) {
    this.playerBroadcastQueue.add(playerId);
  }

  getActiveTrips(playerId?: string): ActiveTrip[] {
    if (playerId) {
      return Array.from(this.trips.values()).filter(t => t.playerId === playerId);
    }
    return Array.from(this.trips.values());
  }

  private updateTrips() {
    const state = gameStateManager.getState();
    const now = Date.now();

    for (const trip of this.trips.values()) {
      if (trip.status !== 'in_progress') continue;

      this.updateTripProgress(trip, state);
    }
  }

  private updateTripProgress(trip: ActiveTrip, state: any) {
    const vehicle = playerManager.getVehicle(trip.vehicleId);
    const route = playerManager.getRoute(trip.routeId);
    
    if (!vehicle || !route) return;

    const speedFactor = vehicle.speed / 30;
    const weatherFactor = state.globalMultiplier > 1 ? 1 : state.globalMultiplier;
    const progressIncrement = 0.02 * speedFactor * Math.max(0.5, weatherFactor);

    trip.progress += progressIncrement;

    if (trip.progress >= 1) {
      trip.progress = 0;
      trip.currentStopIndex++;

      if (trip.currentStopIndex >= route.stops.length) {
        this.completeTrip(trip, vehicle, route);
        return;
      } else {
        this.arriveAtStop(trip, vehicle, route, state);
      }
    }

    const db = getDb();
    db.prepare(`
      UPDATE active_trips SET progress = ?, current_stop_index = ?, passengers = ?, status = ?
      WHERE id = ?
    `).run(trip.progress, trip.currentStopIndex, trip.passengers, trip.status, trip.id);

    db.prepare('UPDATE vehicles SET current_stop_index = ?, passengers = ? WHERE id = ?')
      .run(trip.currentStopIndex, trip.passengers, trip.vehicleId);

    this.queueBroadcast(trip.playerId);
  }

  private arriveAtStop(trip: ActiveTrip, vehicle: Vehicle, route: Route, state: any) {
    const stop = route.stops[trip.currentStopIndex];
    if (!stop) return;

    const alightingPassengers = Math.floor(trip.passengers * (0.2 + Math.random() * 0.3));
    trip.passengers = Math.max(0, trip.passengers - alightingPassengers);

    const baseDemand = stop.populationDensity * state.globalMultiplier;
    const popularityFactor = route.popularity / 50;
    const availableSeats = vehicle.capacity - trip.passengers;
    const boardingPassengers = Math.floor(
      Math.min(availableSeats, baseDemand * popularityFactor * (0.5 + Math.random() * 0.5))
    );

    trip.passengers += boardingPassengers;

    const fare = 10 * (route.rarity === 'rare' ? 1.5 : route.rarity === 'epic' ? 2 : route.rarity === 'legendary' ? 3 : 1);
    const revenue = Math.floor(boardingPassengers * fare);

    const db = getDb();
    db.prepare('UPDATE routes SET total_passengers = total_passengers + ?, revenue = revenue + ? WHERE id = ?')
      .run(boardingPassengers, revenue, route.id);

    playerManager.updatePlayerGold(trip.playerId, revenue);

    const energyCost = 2;
    const newEnergy = Math.max(0, vehicle.currentEnergy - energyCost);
    db.prepare('UPDATE vehicles SET current_energy = ? WHERE id = ?').run(newEnergy, vehicle.id);

    if (newEnergy <= 0) {
      trip.status = 'delayed';
      setTimeout(() => {
        trip.status = 'in_progress';
      }, 5000);
    }

    this.queueBroadcast(trip.playerId);
  }

  private completeTrip(trip: ActiveTrip, vehicle: Vehicle, route: Route) {
    trip.status = 'completed';

    const db = getDb();
    const expectedDuration = route.stops.length * 5 * 60 * 1000;
    const actualDuration = Date.now() - trip.startTime;
    const isOnTime = actualDuration <= expectedDuration * 1.1;

    db.prepare(`
      UPDATE vehicles SET 
        total_trips = total_trips + 1,
        on_time_trips = on_time_trips + ?,
        on_time_rate = (on_time_trips + ?) * 100.0 / (total_trips + 1)
      WHERE id = ?
    `).run(isOnTime ? 1 : 0, isOnTime ? 1 : 0, vehicle.id);

    db.prepare('DELETE FROM active_trips WHERE id = ?').run(trip.id);
    this.trips.delete(trip.id);

    this.queueBroadcast(trip.playerId);

    if (vehicle.currentEnergy > vehicle.maxEnergy * 0.2) {
      setTimeout(() => {
        const currentVehicle = playerManager.getVehicle(vehicle.id);
        if (currentVehicle?.status === 'running') {
          const newTrip = this.startTrip(vehicle.id, route.id);
          if (newTrip) {
            this.queueBroadcast(trip.playerId);
          }
        }
      }, 2000);
    } else {
      db.prepare("UPDATE vehicles SET status = 'idle', current_route_id = NULL, passengers = 0 WHERE id = ?")
        .run(vehicle.id);
      
      const updatedRoute = playerManager.getRoute(route.id);
      if (updatedRoute) {
        const vehicleIds = updatedRoute.vehicleIds.filter(id => id !== vehicle.id);
        db.prepare('UPDATE routes SET vehicle_ids = ? WHERE id = ?')
          .run(JSON.stringify(vehicleIds), route.id);
      }
    }
  }

  startTrip(vehicleId: string, routeId: string): ActiveTrip | null {
    const vehicle = playerManager.getVehicle(vehicleId);
    const route = playerManager.getRoute(routeId);

    if (!vehicle || !route) return null;
    if (vehicle.status !== 'running' || !vehicle.currentRouteId) return null;
    if (vehicle.currentEnergy < vehicle.maxEnergy * 0.2) return null;

    const id = uuidv4();
    const expectedDuration = route.stops.length * 5 * 60 * 1000;

    const trip: ActiveTrip = {
      id,
      vehicleId,
      routeId,
      playerId: vehicle.playerId,
      startTime: Date.now(),
      expectedEndTime: Date.now() + expectedDuration,
      currentStopIndex: 0,
      passengers: 0,
      progress: 0,
      status: 'in_progress'
    };

    const db = getDb();
    db.prepare(`
      INSERT INTO active_trips (id, vehicle_id, route_id, player_id, start_time, expected_end_time, current_stop_index, passengers, progress, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, vehicleId, routeId, vehicle.playerId, trip.startTime, trip.expectedEndTime, 0, 0, 0, 'in_progress');

    this.trips.set(id, trip);

    this.queueBroadcast(vehicle.playerId);

    return trip;
  }

  cancelTrip(tripId: string): boolean {
    const trip = this.trips.get(tripId);
    if (!trip) return false;

    const db = getDb();
    db.prepare('DELETE FROM active_trips WHERE id = ?').run(tripId);
    this.trips.delete(tripId);
    this.queueBroadcast(trip.playerId);

    return true;
  }

  cancelTripsForVehicle(vehicleId: string): number {
    const db = getDb();
    let cancelledCount = 0;
    let playerId: string | null = null;

    for (const trip of this.trips.values()) {
      if (trip.vehicleId === vehicleId) {
        playerId = trip.playerId;
        db.prepare('DELETE FROM active_trips WHERE id = ?').run(trip.id);
        this.trips.delete(trip.id);
        cancelledCount++;
      }
    }

    if (playerId) {
      this.queueBroadcast(playerId);
    }

    return cancelledCount;
  }

  calculateOptimalFrequency(route: Route, weatherMultiplier: number): number {
    const baseFreq = route.baseFrequency;
    const demandFactor = route.popularity / 50;
    const vehicleCount = route.vehicleIds.length;

    let optimalFreq = baseFreq / (weatherMultiplier * demandFactor * Math.max(1, vehicleCount * 0.5));
    optimalFreq = Math.max(2, Math.min(60, Math.round(optimalFreq)));

    return optimalFreq;
  }

  recalculateAllFrequencies() {
    const db = getDb();
    const state = gameStateManager.getState();
    const rows = db.prepare('SELECT id, player_id FROM routes').all() as any[];

    const updatedPlayers: Set<string> = new Set();

    for (const row of rows) {
      const route = playerManager.getRoute(row.id);
      if (!route) continue;

      const newFreq = this.calculateOptimalFrequency(route, state.globalMultiplier);
      if (newFreq !== route.currentFrequency) {
        db.prepare('UPDATE routes SET current_frequency = ? WHERE id = ?').run(newFreq, route.id);
        updatedPlayers.add(row.player_id);
      }
    }

    for (const playerId of updatedPlayers) {
      this.queueBroadcast(playerId);
    }
  }

  getHeatmapData(routeId: string): number[] {
    const route = playerManager.getRoute(routeId);
    if (!route) return [];

    return route.stops.map((stop: RouteStop) => {
      const base = stop.populationDensity;
      const variance = (Math.random() - 0.5) * 20;
      return Math.max(0, Math.min(100, base + variance));
    });
  }
}

export const dispatchEngine = new DispatchEngine();
