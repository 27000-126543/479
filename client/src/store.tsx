import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { Player, Vehicle, Route, GameEvent, GameState, ActiveTrip } from './types';
import { api } from './api';
import { initSocket, useSocketEvent, loginSocket } from './socket';
import { message } from 'antd';

export interface GameStoreContextType {
  player: Player | null;
  vehicles: Vehicle[];
  routes: Route[];
  events: GameEvent[];
  trips: ActiveTrip[];
  gameState: GameState | null;
  isLoading: boolean;
  initPlayer: (playerId: string) => Promise<boolean>;
  registerNewPlayer: (name: string, companyName: string) => Promise<Player>;
  setPlayer: (player: Player | null) => void;
  logout: () => void;
  refreshPlayerData: (playerId: string) => Promise<void>;
}

const GameStoreContext = createContext<GameStoreContextType | null>(null);

export function GameStoreProvider({ children }: { children: ReactNode }) {
  const [player, setPlayer] = useState<Player | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [trips, setTrips] = useState<ActiveTrip[]>([]);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    initSocket();
  }, []);

  useSocketEvent<GameState>('game:state', useCallback((data) => {
    setGameState(data);
  }, []));

  useSocketEvent<Player>('player:update', useCallback((data) => {
    setPlayer(data);
  }, []));

  useSocketEvent<Vehicle[]>('vehicles:update', useCallback((data) => {
    setVehicles(data);
  }, []));

  useSocketEvent<Route[]>('routes:update', useCallback((data) => {
    setRoutes(data);
  }, []));

  useSocketEvent<ActiveTrip[]>('trips:update', useCallback((data) => {
    setTrips(data);
  }, []));

  useSocketEvent<GameEvent[]>('events:update', useCallback((data) => {
    setEvents(data);
    if (data.length > 0) {
      message.warning(`有 ${data.length} 个新事件需要处理！`);
    }
  }, []));

  useSocketEvent<{ message: string; type: string }>('announcement', useCallback((data) => {
    if (data.type === 'success') {
      message.success(data.message);
    } else if (data.type === 'warning') {
      message.warning(data.message);
    } else if (data.type === 'error') {
      message.error(data.message);
    } else {
      message.info(data.message);
    }
  }, []));

  const refreshPlayerData = useCallback(async (playerId: string) => {
    try {
      const [playerData, vehiclesData, routesData, eventsData, tripsData] = await Promise.all([
        api.getPlayer(playerId),
        api.getPlayerVehicles(playerId),
        api.getPlayerRoutes(playerId),
        api.getEvents(playerId),
        api.getActiveTrips(playerId),
      ]);
      
      if (playerData) {
        setPlayer(playerData);
        setVehicles(vehiclesData);
        setRoutes(routesData);
        setEvents(eventsData);
        setTrips(tripsData);
      }
    } catch (e) {
      console.error('Refresh player data failed', e);
    }
  }, []);

  const initPlayer = useCallback(async (playerId: string) => {
    try {
      setIsLoading(true);
      const [playerData, vehiclesData, routesData, eventsData, tripsData] = await Promise.all([
        api.getPlayer(playerId),
        api.getPlayerVehicles(playerId),
        api.getPlayerRoutes(playerId),
        api.getEvents(playerId),
        api.getActiveTrips(playerId),
      ]);
      
      if (!playerData) {
        throw new Error('玩家不存在');
      }
      
      setPlayer(playerData);
      setVehicles(vehiclesData);
      setRoutes(routesData);
      setEvents(eventsData);
      setTrips(tripsData);
      
      loginSocket(playerId);
      return true;
    } catch (error: any) {
      localStorage.removeItem('playerId');
      setPlayer(null);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const registerNewPlayer = useCallback(async (name: string, companyName: string) => {
    try {
      setIsLoading(true);
      const result = await api.registerPlayer(name, companyName);
      const playerId = result.player.id;
      
      const [playerData, vehiclesData, routesData, eventsData, tripsData] = await Promise.all([
        api.getPlayer(playerId),
        api.getPlayerVehicles(playerId),
        api.getPlayerRoutes(playerId),
        api.getEvents(playerId),
        api.getActiveTrips(playerId),
      ]);
      
      setPlayer(playerData);
      setVehicles(vehiclesData);
      setRoutes(routesData);
      setEvents(eventsData);
      setTrips(tripsData);
      
      loginSocket(playerId);
      
      localStorage.setItem('playerId', playerId);
      return playerData;
    } catch (error: any) {
      message.error(error.message || '注册失败');
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('playerId');
    setPlayer(null);
    setVehicles([]);
    setRoutes([]);
    setEvents([]);
    setTrips([]);
  }, []);

  const value: GameStoreContextType = {
    player,
    vehicles,
    routes,
    events,
    trips,
    gameState,
    isLoading,
    initPlayer,
    registerNewPlayer,
    setPlayer,
    logout,
    refreshPlayerData,
  };

  return (
    <GameStoreContext.Provider value={value}>
      {children}
    </GameStoreContext.Provider>
  );
}

export function useGameStore() {
  const context = useContext(GameStoreContext);
  if (!context) {
    throw new Error('useGameStore must be used within a GameStoreProvider');
  }
  return context;
}
