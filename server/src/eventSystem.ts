import { v4 as uuidv4 } from 'uuid';
import { getDb } from './database';
import { gameStateManager } from './gameState';
import { playerManager } from './playerManager';
import { GameEvent, EventType, EventStatus, EventOption } from './types';

const EVENT_TEMPLATES: Record<EventType, Array<{
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  options: EventOption[];
}>> = {
  vehicle_breakdown: [
    {
      title: '魔法引擎故障',
      description: '一辆巴士的魔法引擎突然熄火，需要紧急维修。',
      severity: 'medium',
      options: [
        { id: 'opt1', text: '派维修队快速修复', cost: { gold: 500 }, successRate: 0.85, successReward: { satisfaction: 2 }, failurePenalty: { satisfaction: -5, gold: -200 } },
        { id: 'opt2', text: '调用备用车辆', cost: { gold: 300 }, successRate: 0.95, successReward: { satisfaction: 3 }, failurePenalty: { satisfaction: -3 } },
        { id: 'opt3', text: '等待自然恢复', successRate: 0.4, successReward: { gold: 0 }, failurePenalty: { satisfaction: -10, reputation: -3 } }
      ]
    },
    {
      title: '悬浮系统失灵',
      description: '悬浮电车的反重力装置出现异常，车辆正在缓慢下降。',
      severity: 'high',
      options: [
        { id: 'opt1', text: '紧急启动备用悬浮核心', cost: { gold: 1000 }, successRate: 0.9, successReward: { reputation: 3 }, failurePenalty: { satisfaction: -15, gold: -500 } },
        { id: 'opt2', text: '就近迫降并疏散乘客', cost: { gold: 200 }, successRate: 0.99, successReward: { satisfaction: 1 }, failurePenalty: { reputation: -2 } },
      ]
    }
  ],
  passenger_dispute: [
    {
      title: '乘客争执',
      description: '两名乘客因为座位问题发生争吵，影响了其他乘客的体验。',
      severity: 'low',
      options: [
        { id: 'opt1', text: '派乘务员调解', cost: { gold: 50 }, successRate: 0.9, successReward: { satisfaction: 1 }, failurePenalty: { satisfaction: -2 } },
        { id: 'opt2', text: '升级座位作为补偿', cost: { gold: 100 }, successRate: 1.0, successReward: { satisfaction: 3 }, failurePenalty: {} },
        { id: 'opt3', text: '不予理会', successRate: 0.3, successReward: {}, failurePenalty: { satisfaction: -5, reputation: -1 } }
      ]
    },
    {
      title: '票务纠纷',
      description: '乘客对票价提出质疑，认为收费不合理。',
      severity: 'medium',
      options: [
        { id: 'opt1', text: '耐心解释并提供优惠券', cost: { gold: 100 }, successRate: 0.95, successReward: { reputation: 2 }, failurePenalty: { satisfaction: -3 } },
        { id: 'opt2', text: '坚持原价拒绝妥协', successRate: 0.5, successReward: { gold: 50 }, failurePenalty: { satisfaction: -8, reputation: -2 } },
        { id: 'opt3', text: '全额退款息事宁人', cost: { gold: 200 }, successRate: 1.0, successReward: { satisfaction: 2 }, failurePenalty: {} }
      ]
    }
  ],
  magic_tide: [
    {
      title: '魔力潮汐来袭',
      description: '突如其来的魔力潮汐增强了所有交通工具的能量，但也带来了不确定性。',
      severity: 'medium',
      options: [
        { id: 'opt1', text: '全力加速运营', cost: { gold: 300 }, successRate: 0.7, successReward: { gold: 1000, reputation: 3 }, failurePenalty: { gold: -500, satisfaction: -5 } },
        { id: 'opt2', text: '稳健运营保持安全', successRate: 0.95, successReward: { gold: 300 }, failurePenalty: { satisfaction: -2 } },
        { id: 'opt3', text: '关闭线路等待退潮', successRate: 1.0, successReward: {}, failurePenalty: { gold: -200 } }
      ]
    }
  ],
  route_obstacle: [
    {
      title: '线路障碍物',
      description: '前方线路上出现了不明障碍物，需要立即处理。',
      severity: 'high',
      options: [
        { id: 'opt1', text: '紧急改道绕行', cost: { gold: 400 }, successRate: 0.8, successReward: { satisfaction: 2 }, failurePenalty: { satisfaction: -10, reputation: -3 } },
        { id: 'opt2', text: '派人清理障碍物', cost: { gold: 600 }, successRate: 0.9, successReward: { reputation: 2 }, failurePenalty: { gold: -300, satisfaction: -5 } },
        { id: 'opt3', text: '暂停线路等待', successRate: 1.0, successReward: {}, failurePenalty: { gold: -200, satisfaction: -3 } }
      ]
    }
  ],
  energy_shortage: [
    {
      title: '能量短缺',
      description: '魔力能源供应紧张，部分车辆可能无法正常运行。',
      severity: 'medium',
      options: [
        { id: 'opt1', text: '紧急采购能量水晶', cost: { gold: 800 }, successRate: 1.0, successReward: { satisfaction: 2 }, failurePenalty: {} },
        { id: 'opt2', text: '减少班次节约能量', successRate: 0.9, successReward: { gold: 200 }, failurePenalty: { satisfaction: -5 } },
        { id: 'opt3', text: '使用备用能量储备', cost: { gold: 300 }, successRate: 0.85, successReward: { satisfaction: 1 }, failurePenalty: { satisfaction: -3 } }
      ]
    }
  ]
};

export class EventSystem {
  private eventInterval: NodeJS.Timeout | null = null;
  private pendingEvents: Map<string, NodeJS.Timeout> = new Map();

  start(checkIntervalMs: number = 30000) {
    if (!this.eventInterval) {
      this.eventInterval = setInterval(() => this.tryTriggerEvents(), checkIntervalMs);
    }
  }

  stop() {
    if (this.eventInterval) {
      clearInterval(this.eventInterval);
      this.eventInterval = null;
    }
    this.pendingEvents.forEach(timeout => clearTimeout(timeout));
    this.pendingEvents.clear();
  }

  private tryTriggerEvents() {
    const db = getDb();
    const players = db.prepare('SELECT id FROM players').all() as { id: string }[];

    players.forEach(player => {
      const eventChance = 0.15;
      if (Math.random() < eventChance) {
        this.triggerRandomEvent(player.id);
      }
    });
  }

  triggerRandomEvent(playerId: string): GameEvent | null {
    const db = getDb();
    
    const pendingCount = db.prepare("SELECT COUNT(*) as count FROM events WHERE player_id = ? AND status = 'pending'")
      .get(playerId) as { count: number };
    
    if (pendingCount.count >= 3) return null;

    const eventTypes: EventType[] = ['vehicle_breakdown', 'passenger_dispute', 'magic_tide', 'route_obstacle', 'energy_shortage'];
    const weights = [0.2, 0.25, 0.15, 0.2, 0.2];
    
    let random = Math.random();
    let eventType: EventType = 'passenger_dispute';
    for (let i = 0; i < weights.length; i++) {
      random -= weights[i];
      if (random <= 0) {
        eventType = eventTypes[i];
        break;
      }
    }

    const templates = EVENT_TEMPLATES[eventType];
    const template = templates[Math.floor(Math.random() * templates.length)];

    const vehicles = playerManager.getPlayerVehicles(playerId);
    const routes = playerManager.getPlayerRoutes(playerId);
    
    let relatedVehicleId: string | undefined;
    let relatedRouteId: string | undefined;

    if (vehicles.length > 0 && (eventType === 'vehicle_breakdown' || eventType === 'energy_shortage')) {
      const runningVehicles = vehicles.filter(v => v.status === 'running');
      if (runningVehicles.length > 0) {
        relatedVehicleId = runningVehicles[Math.floor(Math.random() * runningVehicles.length)].id;
      }
    }

    if (routes.length > 0 && (eventType === 'route_obstacle' || eventType === 'magic_tide')) {
      relatedRouteId = routes[Math.floor(Math.random() * routes.length)].id;
    }

    const id = uuidv4();
    const now = Date.now();

    const event: GameEvent = {
      id,
      playerId,
      type: eventType,
      title: template.title,
      description: template.description,
      severity: template.severity,
      status: 'pending',
      createdAt: now,
      resolvedAt: null,
      reward: {},
      penalty: {},
      relatedVehicleId,
      relatedRouteId,
      options: template.options
    };

    db.prepare(`
      INSERT INTO events (id, player_id, type, title, description, severity, status, created_at, related_vehicle_id, related_route_id, options)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, playerId, eventType, event.title, event.description,
      event.severity, 'pending', now,
      relatedVehicleId || null, relatedRouteId || null,
      JSON.stringify(template.options)
    );

    const timeout = setTimeout(() => {
      this.autoResolveEvent(id);
    }, 120000);
    this.pendingEvents.set(id, timeout);

    return event;
  }

  getPendingEvents(playerId: string): GameEvent[] {
    const db = getDb();
    const rows = db.prepare("SELECT * FROM events WHERE player_id = ? AND status = 'pending' ORDER BY created_at DESC")
      .all(playerId) as any[];

    return rows.map(row => this.rowToEvent(row));
  }

  getEventHistory(playerId: string, limit: number = 20): GameEvent[] {
    const db = getDb();
    const rows = db.prepare("SELECT * FROM events WHERE player_id = ? ORDER BY created_at DESC LIMIT ?")
      .all(playerId, limit) as any[];

    return rows.map(row => this.rowToEvent(row));
  }

  handleEvent(playerId: string, eventId: string, optionId: string): { success: boolean; result: GameEvent | null; message: string } {
    const db = getDb();
    const eventRow = db.prepare("SELECT * FROM events WHERE id = ? AND player_id = ? AND status = 'pending'")
      .get(eventId, playerId) as any;

    if (!eventRow) {
      return { success: false, result: null, message: '事件不存在或已处理' };
    }

    const event = this.rowToEvent(eventRow);
    const option = event.options.find(o => o.id === optionId);

    if (!option) {
      return { success: false, result: null, message: '无效的选项' };
    }

    if (option.cost?.gold) {
      const player = playerManager.getPlayer(playerId);
      if (!player || player.gold < option.cost.gold) {
        return { success: false, result: null, message: '金币不足' };
      }
      playerManager.updatePlayerGold(playerId, -option.cost.gold);
    }

    const isSuccess = Math.random() < option.successRate;
    const result = isSuccess ? option.successReward : option.failurePenalty;

    if (result.gold) playerManager.updatePlayerGold(playerId, result.gold);
    if (result.reputation) playerManager.updatePlayerReputation(playerId, result.reputation);
    if (result.satisfaction) playerManager.updatePlayerSatisfaction(playerId, result.satisfaction);

    db.prepare(`
      UPDATE events SET status = 'resolved', resolved_at = ?, reward = ?, penalty = ?
      WHERE id = ?
    `).run(Date.now(), JSON.stringify(isSuccess ? option.successReward : {}), JSON.stringify(isSuccess ? {} : option.failurePenalty), eventId);

    const timeout = this.pendingEvents.get(eventId);
    if (timeout) {
      clearTimeout(timeout);
      this.pendingEvents.delete(eventId);
    }

    const updatedEvent = this.getEvent(eventId);

    return {
      success: true,
      result: updatedEvent,
      message: isSuccess ? '处理成功！' : '处理失败...'
    };
  }

  private autoResolveEvent(eventId: string) {
    const db = getDb();
    const eventRow = db.prepare("SELECT * FROM events WHERE id = ? AND status = 'pending'").get(eventId) as any;
    
    if (!eventRow) {
      this.pendingEvents.delete(eventId);
      return;
    }

    const event = this.rowToEvent(eventRow);

    const penalty = { satisfaction: -5, reputation: -2 };
    playerManager.updatePlayerSatisfaction(event.playerId, penalty.satisfaction);
    playerManager.updatePlayerReputation(event.playerId, penalty.reputation);

    db.prepare(`
      UPDATE events SET status = 'failed', resolved_at = ?, penalty = ?
      WHERE id = ?
    `).run(Date.now(), JSON.stringify(penalty), eventId);

    this.pendingEvents.delete(eventId);
  }

  private getEvent(eventId: string): GameEvent | null {
    const db = getDb();
    const row = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as any;
    return row ? this.rowToEvent(row) : null;
  }

  private rowToEvent(row: any): GameEvent {
    return {
      id: row.id,
      playerId: row.player_id,
      type: row.type as EventType,
      title: row.title,
      description: row.description,
      severity: row.severity as any,
      status: row.status as EventStatus,
      createdAt: row.created_at,
      resolvedAt: row.resolved_at,
      reward: JSON.parse(row.reward || '{}'),
      penalty: JSON.parse(row.penalty || '{}'),
      relatedVehicleId: row.related_vehicle_id,
      relatedRouteId: row.related_route_id,
      options: JSON.parse(row.options || '[]')
    };
  }
}

export const eventSystem = new EventSystem();
