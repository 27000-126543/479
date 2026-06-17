import { Router, Request, Response } from 'express';
import { playerManager } from './playerManager';
import { gameStateManager } from './gameState';
import { dispatchEngine } from './dispatchEngine';
import { eventSystem } from './eventSystem';
import { marketSystem } from './marketSystem';
import { guildSystem } from './guildSystem';
import { reportSystem, leaderboardSystem } from './reportSystem';
import { 
  broadcastPlayerUpdate, 
  broadcastVehiclesUpdate, 
  broadcastRoutesUpdate,
  broadcastTripsUpdate,
  broadcastMarketUpdate,
  broadcastMarketSale,
  broadcastGlobalAnnouncement
} from './websocket';
import { VehicleType, Rarity, RouteStop } from './types';
import fs from 'fs';

const router = Router();

router.get('/game/state', (req: Request, res: Response) => {
  res.json(gameStateManager.getState());
});

router.post('/player/register', (req: Request, res: Response) => {
  const { name, companyName } = req.body;
  
  if (!name || !companyName) {
    return res.status(400).json({ error: '名称不能为空' });
  }

  const existing = playerManager.getPlayerByName(name);
  if (existing) {
    return res.status(400).json({ error: '玩家名称已存在' });
  }

  const player = playerManager.createPlayer(name, companyName);
  
  const starterStops: RouteStop[] = [
    { id: 's1', name: '魔法学院', x: 100, y: 200, populationDensity: 80 },
    { id: 's2', name: '精灵森林', x: 300, y: 150, populationDensity: 60 },
    { id: 's3', name: '矮人矿城', x: 500, y: 250, populationDensity: 70 },
    { id: 's4', name: '人类王都', x: 700, y: 200, populationDensity: 90 }
  ];
  playerManager.createRoute(player.id, '1号线', starterStops, 'common');
  
  playerManager.purchaseVehicle(player.id, 'magic_bus', 'common');
  playerManager.purchaseVehicle(player.id, 'magic_bus', 'common');

  res.json({ player });
});

router.get('/player/:id', (req: Request, res: Response) => {
  const player = playerManager.getPlayer(req.params.id);
  if (!player) {
    return res.status(404).json({ error: '玩家不存在' });
  }
  res.json(player);
});

router.get('/player/:id/vehicles', (req: Request, res: Response) => {
  const vehicles = playerManager.getPlayerVehicles(req.params.id);
  res.json(vehicles);
});

router.get('/player/:id/routes', (req: Request, res: Response) => {
  const routes = playerManager.getPlayerRoutes(req.params.id);
  res.json(routes);
});

router.post('/player/:id/vehicles/buy', (req: Request, res: Response) => {
  const { type, rarity } = req.body;
  const vehicle = playerManager.purchaseVehicle(req.params.id, type as VehicleType, rarity as Rarity);
  
  if (!vehicle) {
    return res.status(400).json({ error: '购买失败' });
  }

  broadcastPlayerUpdate(req.params.id);
  broadcastVehiclesUpdate(req.params.id);
  
  res.json({ success: true, vehicle });
});

router.post('/player/:id/routes/create', (req: Request, res: Response) => {
  const { name, stops, rarity } = req.body;
  
  if (!name || !stops || stops.length < 2) {
    return res.status(400).json({ error: '线路至少需要2个站点' });
  }

  const route = playerManager.createRoute(req.params.id, name, stops, rarity as Rarity);
  
  if (!route) {
    return res.status(400).json({ error: '创建线路失败' });
  }

  broadcastRoutesUpdate(req.params.id);
  broadcastPlayerUpdate(req.params.id);
  
  res.json({ success: true, route });
});

router.post('/player/:id/vehicles/:vehicleId/assign', (req: Request, res: Response) => {
  const { routeId } = req.body;
  const success = playerManager.assignVehicleToRoute(req.params.id, req.params.vehicleId, routeId);
  
  if (!success) {
    return res.status(400).json({ error: '分配失败' });
  }

  const vehicle = playerManager.getVehicle(req.params.vehicleId);
  const route = playerManager.getRoute(routeId);
  
  if (vehicle && route) {
    dispatchEngine.addDispatchRecord(
      req.params.id,
      vehicle.id,
      vehicle.name,
      route.id,
      route.name,
      'assign',
      0,
      route.stops[0]?.name || '',
      route.stops[route.stops.length - 1]?.name || ''
    );
  }

  if (vehicle && vehicle.status === 'running') {
    dispatchEngine.startTrip(req.params.vehicleId, routeId);
  }

  broadcastVehiclesUpdate(req.params.id);
  broadcastRoutesUpdate(req.params.id);
  
  res.json({ success: true });
});

router.post('/player/:id/vehicles/:vehicleId/remove', (req: Request, res: Response) => {
  const vehicle = playerManager.getVehicle(req.params.vehicleId);
  const route = vehicle?.currentRouteId ? playerManager.getRoute(vehicle.currentRouteId) : null;
  
  let passengers = 0;
  let currentStop = '';
  
  const trips = dispatchEngine.getActiveTrips(req.params.id);
  const vehicleTrip = trips.find((t: any) => t.vehicleId === req.params.vehicleId);
  if (vehicleTrip) {
    passengers = (vehicleTrip as any).passengers || 0;
    if (route) {
      const stopIdx = (vehicleTrip as any).currentStopIndex || 0;
      currentStop = route.stops[stopIdx]?.name || '';
    }
  }

  dispatchEngine.cancelTripsForVehicle(req.params.vehicleId);
  const success = playerManager.removeVehicleFromRoute(req.params.id, req.params.vehicleId);
  
  if (!success) {
    return res.status(400).json({ error: '移除失败' });
  }

  if (vehicle && route) {
    dispatchEngine.addDispatchRecord(
      req.params.id,
      vehicle.id,
      vehicle.name,
      route.id,
      route.name,
      'withdraw',
      passengers,
      currentStop,
      route.stops[route.stops.length - 1]?.name || ''
    );
  }

  broadcastVehiclesUpdate(req.params.id);
  broadcastRoutesUpdate(req.params.id);
  broadcastTripsUpdate(req.params.id);
  
  res.json({ success: true });
});

router.post('/player/:id/vehicles/:vehicleId/charge', (req: Request, res: Response) => {
  const { amount } = req.body;
  const success = playerManager.chargeVehicle(req.params.vehicleId, amount);
  
  if (!success) {
    return res.status(400).json({ error: '充能失败' });
  }

  broadcastVehiclesUpdate(req.params.id);
  broadcastPlayerUpdate(req.params.id);
  
  res.json({ success: true });
});

router.get('/player/:id/events', (req: Request, res: Response) => {
  const events = eventSystem.getPendingEvents(req.params.id);
  res.json(events);
});

router.get('/player/:id/events/history', (req: Request, res: Response) => {
  const events = eventSystem.getEventHistory(req.params.id);
  res.json(events);
});

router.post('/player/:id/events/:eventId/handle', (req: Request, res: Response) => {
  const { optionId } = req.body;
  const result = eventSystem.handleEvent(req.params.id, req.params.eventId, optionId);
  
  if (!result.success) {
    return res.status(400).json({ error: result.message });
  }

  broadcastPlayerUpdate(req.params.id);
  
  res.json(result);
});

router.get('/market', (req: Request, res: Response) => {
  const { itemType } = req.query;
  const listings = marketSystem.getActiveListings(itemType as string | undefined);
  res.json(listings);
});

router.get('/market/recent-sales', (req: Request, res: Response) => {
  const { limit } = req.query;
  const sales = marketSystem.getRecentSales(Number(limit) || 20);
  res.json(sales);
});

router.get('/market/player/:playerId', (req: Request, res: Response) => {
  const listings = marketSystem.getPlayerListings(req.params.playerId);
  res.json(listings);
});

router.get('/market/history', (req: Request, res: Response) => {
  const { itemType, itemRarity } = req.query;
  const history = marketSystem.getPriceHistory(
    itemType as string,
    itemRarity as Rarity
  );
  res.json(history);
});

router.post('/market/list', (req: Request, res: Response) => {
  const { sellerId, itemType, itemId, itemName, itemRarity, price } = req.body;
  
  const result = marketSystem.createListing(
    sellerId,
    itemType,
    itemId,
    itemName,
    itemRarity as Rarity,
    price
  );

  if (!result.success) {
    return res.status(400).json({ error: result.message });
  }

  broadcastMarketUpdate();
  
  res.json(result);
});

router.post('/market/:listingId/buy', (req: Request, res: Response) => {
  const { buyerId } = req.body;
  const result = marketSystem.buyListing(buyerId, req.params.listingId);
  
  if (!result.success) {
    return res.status(400).json({ error: result.message });
  }

  broadcastPlayerUpdate(buyerId);
  broadcastMarketSale(result.saleInfo);
  
  const listing = result.listing;
  if (listing) {
    broadcastPlayerUpdate(listing.sellerId);
    broadcastGlobalAnnouncement(
      `🎉 恭喜！${listing.itemName} 以 ${listing.price.toLocaleString()} 金币成交！`,
      'success'
    );
  }
  
  res.json(result);
});

router.post('/market/:listingId/cancel', (req: Request, res: Response) => {
  const { playerId } = req.body;
  const result = marketSystem.cancelListing(playerId, req.params.listingId);
  
  if (!result.success) {
    return res.status(400).json({ error: result.message });
  }

  broadcastMarketUpdate();
  
  res.json(result);
});

router.get('/guilds', (req: Request, res: Response) => {
  const guilds = guildSystem.listAllGuilds();
  res.json(guilds);
});

router.get('/guilds/:id', (req: Request, res: Response) => {
  const guild = guildSystem.getGuild(req.params.id);
  if (!guild) {
    return res.status(404).json({ error: '公会不存在' });
  }
  res.json(guild);
});

router.post('/guilds/create', (req: Request, res: Response) => {
  const { leaderId, name } = req.body;
  const result = guildSystem.createGuild(leaderId, name);
  
  if (!result.success) {
    return res.status(400).json({ error: result.message });
  }

  broadcastPlayerUpdate(leaderId);
  
  res.json(result);
});

router.post('/guilds/:id/join', (req: Request, res: Response) => {
  const { playerId } = req.body;
  const result = guildSystem.joinGuild(playerId, req.params.id);
  
  if (!result.success) {
    return res.status(400).json({ error: result.message });
  }

  broadcastPlayerUpdate(playerId);
  
  res.json(result);
});

router.post('/guilds/leave', (req: Request, res: Response) => {
  const { playerId } = req.body;
  const result = guildSystem.leaveGuild(playerId);
  
  if (!result.success) {
    return res.status(400).json({ error: result.message });
  }

  broadcastPlayerUpdate(playerId);
  
  res.json(result);
});

router.post('/guilds/contribute', (req: Request, res: Response) => {
  const { playerId, materials, gold } = req.body;
  const result = guildSystem.contributeMaterials(playerId, materials || {}, gold || 0);
  
  if (!result.success) {
    return res.status(400).json({ error: result.message });
  }

  broadcastPlayerUpdate(playerId);
  
  res.json(result);
});

router.get('/guilds/:id/logs', (req: Request, res: Response) => {
  const { limit } = req.query;
  const logs = guildSystem.getGuildLogs(req.params.id, Number(limit) || 30);
  res.json(logs);
});

router.post('/guilds/:id/upgrade-hub', (req: Request, res: Response) => {
  const { playerId } = req.body;
  const result = guildSystem.upgradeHub(req.params.id, playerId);
  
  if (!result.success) {
    return res.status(400).json({ error: result.message });
  }
  
  res.json(result);
});

router.get('/guilds/:id/upgrade-progress', (req: Request, res: Response) => {
  const progress = guildSystem.getHubUpgradeProgress(req.params.id);
  if (!progress) {
    return res.status(404).json({ error: '公会不存在' });
  }
  res.json(progress);
});

router.get('/reports/:playerId/daily', (req: Request, res: Response) => {
  const { date } = req.query;
  const reportDate = date as string || new Date().toISOString().split('T')[0];
  const report = reportSystem.getDailyReport(req.params.playerId, reportDate);
  
  if (!report) {
    const newReport = reportSystem.generateDailyReport(req.params.playerId);
    return res.json(newReport);
  }
  
  res.json(report);
});

router.get('/reports/:playerId/weekly', (req: Request, res: Response) => {
  const player = playerManager.getPlayer(req.params.playerId);
  if (!player) {
    return res.status(404).json({ error: '玩家不存在' });
  }
  
  // 检查并生成最近7天的日报（如果不存在）
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const existing = reportSystem.getDailyReport(req.params.playerId, dateStr);
    if (!existing) {
      reportSystem.generateDailyReportWithDate(req.params.playerId, dateStr);
    }
  }
  
  const summary = reportSystem.generateWeeklySummary(req.params.playerId);
  res.json(summary);
});

router.get('/reports/:playerId/pdf', (req: Request, res: Response) => {
  const filePath = reportSystem.generatePDFReportSync(req.params.playerId);
  
  if (!filePath) {
    return res.status(400).json({ error: '生成失败' });
  }

  const fileName = `每周运营报告.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  
  const fileStream = fs.createReadStream(filePath);
  fileStream.pipe(res);
});

router.get('/leaderboard/:category', (req: Request, res: Response) => {
  const { category } = req.params;
  
  if (category !== 'capacity' && category !== 'satisfaction' && category !== 'contribution') {
    return res.status(400).json({ error: '无效的排行榜类型' });
  }

  const data = leaderboardSystem.getCachedLeaderboard(category as any);
  if (data) {
    return res.json(data);
  }

  let result;
  switch (category) {
    case 'capacity':
      result = leaderboardSystem.getLeaderboardByCapacity();
      break;
    case 'satisfaction':
      result = leaderboardSystem.getLeaderboardBySatisfaction();
      break;
    case 'contribution':
      result = leaderboardSystem.getLeaderboardByContribution();
      break;
  }

  res.json(result);
});

router.get('/player/:id/rank', (req: Request, res: Response) => {
  const rank = leaderboardSystem.getPlayerRank(req.params.id);
  res.json(rank);
});

router.get('/player/:id/trips', (req: Request, res: Response) => {
  const trips = dispatchEngine.getActiveTrips(req.params.id);
  res.json(trips);
});

router.get('/player/:id/dispatch-records', (req: Request, res: Response) => {
  const { limit } = req.query;
  const records = dispatchEngine.getDispatchRecords(req.params.id, Number(limit) || 20);
  res.json(records);
});

export default router;
