import { Server as HTTPServer } from 'http';
import { Server, Socket } from 'socket.io';
import { gameStateManager } from './gameState';
import { playerManager } from './playerManager';
import { dispatchEngine } from './dispatchEngine';
import { eventSystem } from './eventSystem';
import { marketSystem } from './marketSystem';
import { guildSystem } from './guildSystem';
import { leaderboardSystem, reportSystem } from './reportSystem';
import { GameState } from './types';

let io: Server;
const playerSockets: Map<string, Set<string>> = new Map();

export function initWebSocket(httpServer: HTTPServer) {
  io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    }
  });

  io.on('connection', (socket: Socket) => {
    console.log('Socket connected:', socket.id);

    socket.on('player:login', (playerId: string) => {
      if (!playerSockets.has(playerId)) {
        playerSockets.set(playerId, new Set());
      }
      playerSockets.get(playerId)!.add(socket.id);
      socket.data.playerId = playerId;
      console.log(`Player ${playerId} connected via socket ${socket.id}`);

      const state = gameStateManager.getState();
      socket.emit('game:state', state);

      const player = playerManager.getPlayer(playerId);
      if (player) {
        socket.emit('player:update', player);
      }

      const vehicles = playerManager.getPlayerVehicles(playerId);
      socket.emit('vehicles:update', vehicles);

      const routes = playerManager.getPlayerRoutes(playerId);
      socket.emit('routes:update', routes);

      const trips = dispatchEngine.getActiveTrips(playerId);
      socket.emit('trips:update', trips);

      const events = eventSystem.getPendingEvents(playerId);
      socket.emit('events:update', events);
    });

    socket.on('disconnect', () => {
      const playerId = socket.data.playerId;
      if (playerId && playerSockets.has(playerId)) {
        playerSockets.get(playerId)!.delete(socket.id);
        if (playerSockets.get(playerId)!.size === 0) {
          playerSockets.delete(playerId);
        }
      }
      console.log('Socket disconnected:', socket.id);
    });
  });

  gameStateManager.subscribe((state: GameState) => {
    io.emit('game:state', state);
  });

  console.log('WebSocket initialized');
}

export function broadcastToPlayer(playerId: string, event: string, data: any) {
  const sockets = playerSockets.get(playerId);
  if (sockets) {
    sockets.forEach(socketId => {
      io.to(socketId).emit(event, data);
    });
  }
}

export function broadcastToAll(event: string, data: any) {
  io.emit(event, data);
}

export function broadcastPlayerUpdate(playerId: string) {
  const player = playerManager.getPlayer(playerId);
  if (player) {
    broadcastToPlayer(playerId, 'player:update', player);
  }
}

export function broadcastVehiclesUpdate(playerId: string) {
  const vehicles = playerManager.getPlayerVehicles(playerId);
  broadcastToPlayer(playerId, 'vehicles:update', vehicles);
}

export function broadcastRoutesUpdate(playerId: string) {
  const routes = playerManager.getPlayerRoutes(playerId);
  broadcastToPlayer(playerId, 'routes:update', routes);
}

export function broadcastTripsUpdate(playerId: string) {
  const trips = dispatchEngine.getActiveTrips(playerId);
  broadcastToPlayer(playerId, 'trips:update', trips);
}

export function broadcastEventsUpdate(playerId: string) {
  const events = eventSystem.getPendingEvents(playerId);
  broadcastToPlayer(playerId, 'events:update', events);
}

export function broadcastMarketUpdate() {
  const listings = marketSystem.getActiveListings();
  io.emit('market:update', listings);
}

export function broadcastMarketSale(saleInfo: any) {
  io.emit('market:sale', saleInfo);
}

export function broadcastLeaderboardUpdate() {
  const capacity = leaderboardSystem.getCachedLeaderboard('capacity') || leaderboardSystem.getLeaderboardByCapacity();
  const satisfaction = leaderboardSystem.getCachedLeaderboard('satisfaction') || leaderboardSystem.getLeaderboardBySatisfaction();
  const contribution = leaderboardSystem.getCachedLeaderboard('contribution') || leaderboardSystem.getLeaderboardByContribution();

  io.emit('leaderboard:update', { capacity, satisfaction, contribution });
}

export function broadcastGlobalAnnouncement(message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') {
  io.emit('announcement', { message, type, timestamp: Date.now() });
}

export { io };
