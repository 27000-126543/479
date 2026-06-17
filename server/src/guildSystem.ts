import { v4 as uuidv4 } from 'uuid';
import { getDb } from './database';
import { playerManager } from './playerManager';
import { Guild } from './types';

const HUB_UPGRADE_COSTS = [
  { materials: { wood: 100, stone: 50 }, gold: 5000, buffs: { dispatchEfficiency: 5, energyBonus: 5, revenueBonus: 3 } },
  { materials: { wood: 300, stone: 200, crystal: 50 }, gold: 15000, buffs: { dispatchEfficiency: 10, energyBonus: 10, revenueBonus: 6 } },
  { materials: { wood: 800, stone: 500, crystal: 200 }, gold: 40000, buffs: { dispatchEfficiency: 18, energyBonus: 18, revenueBonus: 10 } },
  { materials: { wood: 2000, stone: 1200, crystal: 600, magic_core: 50 }, gold: 100000, buffs: { dispatchEfficiency: 30, energyBonus: 30, revenueBonus: 18 } },
];

const MATERIAL_NAMES: Record<string, string> = {
  wood: '木材',
  stone: '石材',
  crystal: '水晶',
  magic_core: '魔力核心'
};

const MATERIAL_ICONS: Record<string, string> = {
  wood: '🪵',
  stone: '🪨',
  crystal: '💎',
  magic_core: '🔮'
};

export class GuildSystem {
  createGuild(leaderId: string, name: string): { success: boolean; guild?: Guild; message: string } {
    const db = getDb();
    const leader = playerManager.getPlayer(leaderId);

    if (!leader) return { success: false, message: '玩家不存在' };
    if (leader.guildId) return { success: false, message: '您已加入公会' };
    if (leader.gold < 10000) return { success: false, message: '创建公会需要10000金币' };

    const existing = db.prepare('SELECT id FROM guilds WHERE name = ?').get(name);
    if (existing) return { success: false, message: '公会名称已存在' };

    playerManager.updatePlayerGold(leaderId, -10000);

    const id = uuidv4();
    const now = Date.now();

    db.prepare(`
      INSERT INTO guilds (id, name, leader_id, members, level, hub_level, materials, gold, total_contribution, created_at, buffs)
      VALUES (?, ?, ?, ?, 1, 0, '{}', 0, 0, ?, '{"dispatchEfficiency":0,"energyBonus":0,"revenueBonus":0}')
    `).run(id, name, leaderId, JSON.stringify([leaderId]), now);

    db.prepare('UPDATE players SET guild_id = ? WHERE id = ?').run(id, leaderId);

    const guild = this.getGuild(id);
    return { success: true, guild: guild ?? undefined, message: '公会创建成功！' };
  }

  getGuild(guildId: string): Guild | null {
    const db = getDb();
    const row = db.prepare('SELECT * FROM guilds WHERE id = ?').get(guildId) as any;
    return row ? this.rowToGuild(row) : null;
  }

  getGuildByName(name: string): Guild | null {
    const db = getDb();
    const row = db.prepare('SELECT * FROM guilds WHERE name = ?').get(name) as any;
    return row ? this.rowToGuild(row) : null;
  }

  getPlayerGuild(playerId: string): Guild | null {
    const player = playerManager.getPlayer(playerId);
    if (!player?.guildId) return null;
    return this.getGuild(player.guildId);
  }

  joinGuild(playerId: string, guildId: string): { success: boolean; message: string } {
    const db = getDb();
    const player = playerManager.getPlayer(playerId);
    const guild = this.getGuild(guildId);

    if (!player) return { success: false, message: '玩家不存在' };
    if (player.guildId) return { success: false, message: '您已加入公会' };
    if (!guild) return { success: false, message: '公会不存在' };
    if (guild.members.length >= 50) return { success: false, message: '公会成员已满' };

    const members = [...guild.members, playerId];
    db.prepare('UPDATE guilds SET members = ? WHERE id = ?').run(JSON.stringify(members), guildId);
    db.prepare('UPDATE players SET guild_id = ? WHERE id = ?').run(guildId, playerId);

    return { success: true, message: '加入公会成功！' };
  }

  leaveGuild(playerId: string): { success: boolean; message: string } {
    const db = getDb();
    const player = playerManager.getPlayer(playerId);
    
    if (!player?.guildId) return { success: false, message: '您未加入公会' };

    const guild = this.getGuild(player.guildId);
    if (!guild) return { success: false, message: '公会不存在' };

    if (guild.leaderId === playerId) {
      return { success: false, message: '会长不能退出公会，请先转让会长' };
    }

    const members = guild.members.filter(id => id !== playerId);
    db.prepare('UPDATE guilds SET members = ? WHERE id = ?').run(JSON.stringify(members), guild.id);
    db.prepare('UPDATE players SET guild_id = NULL WHERE id = ?').run(playerId);

    return { success: true, message: '已退出公会' };
  }

  contributeMaterials(playerId: string, materials: Record<string, number>, gold: number = 0): { success: boolean; message: string; contribution?: number } {
    const db = getDb();
    const player = playerManager.getPlayer(playerId);
    
    if (!player?.guildId) return { success: false, message: '您未加入公会' };

    const validMaterials = ['wood', 'stone', 'crystal', 'magic_core'];
    const cleanedMaterials: Record<string, number> = {};
    let totalMaterialAmount = 0;
    const MAX_PER_MATERIAL = 99999;

    for (const [material, amount] of Object.entries(materials)) {
      if (!validMaterials.includes(material)) continue;
      
      const num = Number(amount);
      if (!Number.isFinite(num) || !Number.isInteger(num)) {
        return { success: false, message: `${MATERIAL_NAMES[material] || material}数量必须是整数` };
      }
      if (num < 0) {
        return { success: false, message: `${MATERIAL_NAMES[material] || material}数量不能为负数` };
      }
      if (num > MAX_PER_MATERIAL) {
        return { success: false, message: `${MATERIAL_NAMES[material] || material}单次最多贡献 ${MAX_PER_MATERIAL.toLocaleString()}` };
      }
      if (num > 0) {
        cleanedMaterials[material] = num;
        totalMaterialAmount += num;
      }
    }

    const goldNum = Number(gold);
    if (goldNum < 0) {
      return { success: false, message: '金币不能为负数' };
    }
    if (!Number.isInteger(goldNum)) {
      return { success: false, message: '金币必须是整数' };
    }
    if (goldNum > 9999999) {
      return { success: false, message: '单次金币贡献最多 9,999,999' };
    }

    if (totalMaterialAmount <= 0 && goldNum <= 0) {
      return { success: false, message: '请至少贡献一种资源' };
    }

    if (goldNum > 0 && player.gold < goldNum) {
      return { success: false, message: '金币不足' };
    }

    const guild = this.getGuild(player.guildId);
    if (!guild) return { success: false, message: '公会不存在' };

    const newMaterials = { ...guild.materials };
    let totalValue = 0;

    for (const [material, amount] of Object.entries(cleanedMaterials)) {
      newMaterials[material] = (newMaterials[material] || 0) + amount;
      totalValue += amount * 10;
    }

    if (goldNum > 0) {
      playerManager.updatePlayerGold(playerId, -goldNum);
      totalValue += goldNum;
    }

    const contribution = Math.floor(totalValue / 10);

    db.prepare(`
      UPDATE guilds SET materials = ?, gold = gold + ?, total_contribution = total_contribution + ?
      WHERE id = ?
    `).run(JSON.stringify(newMaterials), goldNum, contribution, guild.id);

    return { success: true, message: `贡献成功！获得 ${contribution} 贡献值`, contribution };
  }

  upgradeHub(guildId: string): { success: boolean; message: string } {
    const db = getDb();
    const guild = this.getGuild(guildId);

    if (!guild) return { success: false, message: '公会不存在' };
    if (guild.hubLevel >= HUB_UPGRADE_COSTS.length) {
      return { success: false, message: '换乘枢纽已达最高等级' };
    }

    const cost = HUB_UPGRADE_COSTS[guild.hubLevel];
    
    for (const [material, amount] of Object.entries(cost.materials)) {
      if ((guild.materials[material] || 0) < amount) {
        return { success: false, message: `材料不足：${material} 需要 ${amount}` };
      }
    }

    if (guild.gold < cost.gold) {
      return { success: false, message: `公会金币不足，需要 ${cost.gold}` };
    }

    const newMaterials = { ...guild.materials };
    for (const [material, amount] of Object.entries(cost.materials)) {
      newMaterials[material] -= amount;
    }

    const newBuffs = {
      dispatchEfficiency: (guild.buffs.dispatchEfficiency || 0) + cost.buffs.dispatchEfficiency,
      energyBonus: (guild.buffs.energyBonus || 0) + cost.buffs.energyBonus,
      revenueBonus: (guild.buffs.revenueBonus || 0) + cost.buffs.revenueBonus
    };

    db.prepare(`
      UPDATE guilds SET hub_level = hub_level + 1, materials = ?, gold = gold - ?, buffs = ?
      WHERE id = ?
    `).run(JSON.stringify(newMaterials), cost.gold, JSON.stringify(newBuffs), guildId);

    return { success: true, message: `换乘枢纽升级成功！当前等级 ${guild.hubLevel + 1}` };
  }

  getHubUpgradeProgress(guildId: string) {
    const guild = this.getGuild(guildId);
    if (!guild) return null;

    const nextLevel = guild.hubLevel;
    if (nextLevel >= HUB_UPGRADE_COSTS.length) {
      return {
        currentLevel: guild.hubLevel,
        maxLevel: HUB_UPGRADE_COSTS.length,
        isMaxLevel: true,
        nextCost: null,
        progress: null,
      };
    }

    const cost = HUB_UPGRADE_COSTS[nextLevel];
    const materialProgress: Record<string, { current: number; required: number; icon: string; name: string; percent: number }> = {};
    let totalProgress = 0;
    let totalItems = 0;

    for (const [material, required] of Object.entries(cost.materials)) {
      const current = guild.materials[material] || 0;
      const percent = Math.min(100, Math.round((current / required) * 100));
      materialProgress[material] = {
        current,
        required,
        icon: MATERIAL_ICONS[material] || '📦',
        name: MATERIAL_NAMES[material] || material,
        percent,
      };
      totalProgress += percent;
      totalItems++;
    }

    const goldPercent = Math.min(100, Math.round((guild.gold / cost.gold) * 100));
    totalProgress += goldPercent;
    totalItems++;

    const overallPercent = Math.round(totalProgress / totalItems);

    return {
      currentLevel: guild.hubLevel,
      maxLevel: HUB_UPGRADE_COSTS.length,
      isMaxLevel: false,
      nextLevel: guild.hubLevel + 1,
      overallPercent,
      nextCost: {
        materials: cost.materials,
        gold: cost.gold,
        buffs: cost.buffs,
      },
      goldProgress: {
        current: guild.gold,
        required: cost.gold,
        percent: goldPercent,
      },
      materialProgress,
    };
  }

  listAllGuilds(): Guild[] {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM guilds ORDER BY total_contribution DESC LIMIT 50').all() as any[];
    return rows.map(row => this.rowToGuild(row));
  }

  private rowToGuild(row: any): Guild {
    return {
      id: row.id,
      name: row.name,
      leaderId: row.leader_id,
      members: JSON.parse(row.members || '[]'),
      level: row.level,
      hubLevel: row.hub_level,
      materials: JSON.parse(row.materials || '{}'),
      gold: row.gold,
      totalContribution: row.total_contribution,
      createdAt: row.created_at,
      buffs: JSON.parse(row.buffs || '{}')
    };
  }
}

export const guildSystem = new GuildSystem();
