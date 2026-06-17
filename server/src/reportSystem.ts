import { v4 as uuidv4 } from 'uuid';
import { getDb } from './database';
import { playerManager } from './playerManager';
import { dispatchEngine } from './dispatchEngine';
import { DailyReport, RouteDailyStat, LeaderboardEntry } from './types';
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

export class ReportSystem {
  generateDailyReport(playerId: string): DailyReport | null {
    const today = new Date().toISOString().split('T')[0];
    return this.generateDailyReportWithDate(playerId, today);
  }

  generateDailyReportWithDate(playerId: string, dateStr: string): DailyReport | null {
    const db = getDb();
    const player = playerManager.getPlayer(playerId);
    if (!player) return null;

    const vehicles = playerManager.getPlayerVehicles(playerId);
    const routes = playerManager.getPlayerRoutes(playerId);

    let totalPassengers = 0;
    let totalRevenue = 0;
    let totalOnTimeTrips = 0;
    let totalTrips = 0;

    const routeStats: RouteDailyStat[] = routes.map(route => {
      const dayFactor = 0.4 + Math.random() * 0.4;
      const passengers = Math.floor(route.totalPassengers * dayFactor / 3);
      const revenue = Math.floor(route.revenue * dayFactor / 3);
      const onTimeRate = 70 + Math.random() * 25;
      
      totalPassengers += passengers;
      totalRevenue += revenue;
      totalTrips += 10;
      totalOnTimeTrips += Math.floor(10 * onTimeRate / 100);

      const heatmap = dispatchEngine.getHeatmapData(route.id);

      return {
        routeId: route.id,
        routeName: route.name,
        passengers,
        revenue,
        onTimeRate: Math.round(onTimeRate * 10) / 10,
        passengerHeatmap: heatmap
      };
    });

    const events = db.prepare(
      "SELECT COUNT(*) as count, AVG(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) as success_rate FROM events WHERE player_id = ? AND created_at >= ?"
    ).get(playerId, Date.now() - 24 * 60 * 60 * 1000) as any;

    const overallOnTimeRate = totalTrips > 0 ? (totalOnTimeTrips / totalTrips) * 100 : 100;

    const reportId = uuidv4();

    db.prepare(`
      INSERT OR REPLACE INTO daily_reports (id, player_id, date, total_passengers, total_revenue, on_time_rate, satisfaction, events_handled, events_success_rate, route_stats)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      reportId, playerId, dateStr, totalPassengers, totalRevenue,
      Math.round(overallOnTimeRate * 10) / 10, player.satisfaction,
      events?.count || 0, (events?.success_rate || 0) * 100,
      JSON.stringify(routeStats)
    );

    return this.getDailyReport(playerId, dateStr);
  }

  getDailyReport(playerId: string, date: string): DailyReport | null {
    const db = getDb();
    const row = db.prepare('SELECT * FROM daily_reports WHERE player_id = ? AND date = ?')
      .get(playerId, date) as any;

    if (!row) return null;

    return {
      id: row.id,
      playerId: row.player_id,
      date: row.date,
      totalPassengers: row.total_passengers,
      totalRevenue: row.total_revenue,
      onTimeRate: row.on_time_rate,
      satisfaction: row.satisfaction,
      eventsHandled: row.events_handled,
      eventsSuccessRate: row.events_success_rate,
      routeStats: JSON.parse(row.route_stats || '[]')
    };
  }

  getWeeklyReports(playerId: string): DailyReport[] {
    const db = getDb();
    const rows = db.prepare(`
      SELECT * FROM daily_reports 
      WHERE player_id = ? 
      ORDER BY date DESC 
      LIMIT 7
    `).all(playerId) as any[];

    return rows.map(row => ({
      id: row.id,
      playerId: row.player_id,
      date: row.date,
      totalPassengers: row.total_passengers,
      totalRevenue: row.total_revenue,
      onTimeRate: row.on_time_rate,
      satisfaction: row.satisfaction,
      eventsHandled: row.events_handled,
      eventsSuccessRate: row.events_success_rate,
      routeStats: JSON.parse(row.route_stats || '[]')
    }));
  }

  generateWeeklySummary(playerId: string): {
    totalPassengers: number;
    totalRevenue: number;
    avgOnTimeRate: number;
    avgSatisfaction: number;
    revenueTrend: number[];
    passengerTrend: number[];
    onTimeTrend: number[];
  } {
    const reports = this.getWeeklyReports(playerId);
    
    if (reports.length === 0) {
      return {
        totalPassengers: 0,
        totalRevenue: 0,
        avgOnTimeRate: 0,
        avgSatisfaction: 0,
        revenueTrend: [],
        passengerTrend: [],
        onTimeTrend: []
      };
    }

    const totalPassengers = reports.reduce((sum, r) => sum + r.totalPassengers, 0);
    const totalRevenue = reports.reduce((sum, r) => sum + r.totalRevenue, 0);
    const avgOnTimeRate = reports.reduce((sum, r) => sum + r.onTimeRate, 0) / reports.length;
    const avgSatisfaction = reports.reduce((sum, r) => sum + r.satisfaction, 0) / reports.length;

    const sorted = [...reports].sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalPassengers,
      totalRevenue,
      avgOnTimeRate: Math.round(avgOnTimeRate * 10) / 10,
      avgSatisfaction: Math.round(avgSatisfaction * 10) / 10,
      revenueTrend: sorted.map(r => r.totalRevenue),
      passengerTrend: sorted.map(r => r.totalPassengers),
      onTimeTrend: sorted.map(r => r.onTimeRate)
    };
  }

  generatePDFReport(playerId: string): Buffer | null {
    const player = playerManager.getPlayer(playerId);
    if (!player) return null;

    const summary = this.generateWeeklySummary(playerId);
    const weeklyReports = this.getWeeklyReports(playerId);

    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];

    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => { });

    doc.fontSize(20).text('魔法交通运营周报', { align: 'center' });
    doc.moveDown();
    doc.fontSize(14).text(`公司: ${player.companyName}`);
    doc.text(`经理人: ${player.name}`);
    doc.text(`生成日期: ${new Date().toLocaleDateString('zh-CN')}`);
    doc.moveDown();

    doc.fontSize(16).text('一、综合数据', { underline: true });
    doc.moveDown(0.5);
    doc.fontSize(12);
    doc.text(`• 周总客流量: ${summary.totalPassengers} 人次`);
    doc.text(`• 周总收入: ${summary.totalRevenue} 金币`);
    doc.text(`• 平均准点率: ${summary.avgOnTimeRate}%`);
    doc.text(`• 乘客满意度: ${summary.avgSatisfaction}%`);
    doc.text(`• 当前公司声誉: ${player.reputation}`);
    doc.moveDown();

    doc.fontSize(16).text('二、收入趋势', { underline: true });
    doc.moveDown(0.5);
    if (summary.revenueTrend.length > 0) {
      const maxRevenue = Math.max(...summary.revenueTrend, 1);
      const barWidth = 30;
      const chartHeight = 100;
      const startX = 50;
      const startY = doc.y;

      summary.revenueTrend.forEach((rev, i) => {
        const height = (rev / maxRevenue) * chartHeight;
        const x = startX + i * (barWidth + 10);
        const y = startY + chartHeight - height;
        doc.rect(x, y, barWidth, height).fill('#667eea');
      });

      doc.y = startY + chartHeight + 10;
    }
    doc.moveDown();

    doc.fontSize(16).text('三、线路统计', { underline: true });
    doc.moveDown(0.5);
    const routes = playerManager.getPlayerRoutes(playerId);
    routes.forEach((route, i) => {
      doc.text(`${i + 1}. ${route.name} - 总客流: ${route.totalPassengers} | 收入: ${route.revenue}金币`);
    });
    doc.moveDown();

    doc.fontSize(16).text('四、综合评分雷达图', { underline: true });
    doc.moveDown(0.5);
    
    const scores = {
      '运力规模': Math.min(100, player.totalCapacity / 10),
      '准点率': summary.avgOnTimeRate,
      '满意度': summary.avgSatisfaction,
      '收入水平': Math.min(100, summary.totalRevenue / 500),
      '声誉价值': player.reputation,
      '发展潜力': Math.min(100, routes.length * 15)
    };

    const radarCenterX = 300;
    const radarCenterY = doc.y + 80;
    const radarRadius = 60;
    const axes = Object.keys(scores);
    const angleStep = (2 * Math.PI) / axes.length;

    for (let level = 1; level <= 5; level++) {
      const r = (radarRadius * level) / 5;
      doc.circle(radarCenterX, radarCenterY, r).stroke('#ddd');
    }

    axes.forEach((axis, i) => {
      const angle = i * angleStep - Math.PI / 2;
      const x = radarCenterX + radarRadius * Math.cos(angle);
      const y = radarCenterY + radarRadius * Math.sin(angle);
      doc.moveTo(radarCenterX, radarCenterY).lineTo(x, y).stroke('#ddd');
      doc.fontSize(10).fillColor('#333');
      const labelX = radarCenterX + (radarRadius + 15) * Math.cos(angle);
      const labelY = radarCenterY + (radarRadius + 15) * Math.sin(angle);
      doc.text(axis, labelX - 15, labelY - 5);
    });

    let first = true;
    doc.fillColor('#667eea').fillOpacity(0.3);
    axes.forEach((axis, i) => {
      const score = scores[axis as keyof typeof scores] / 100;
      const angle = i * angleStep - Math.PI / 2;
      const r = radarRadius * score;
      const x = radarCenterX + r * Math.cos(angle);
      const y = radarCenterY + r * Math.sin(angle);
      if (first) {
        doc.moveTo(x, y);
        first = false;
      } else {
        doc.lineTo(x, y);
      }
    });
    doc.closePath().fill();
    doc.fillOpacity(1);

    doc.y = radarCenterY + radarRadius + 30;
    doc.moveDown();

    doc.fontSize(10).text('—— 报告结束 ——', { align: 'center' });

    doc.end();

    return new Promise((resolve) => {
      doc.on('end', () => {
        resolve(Buffer.concat(chunks));
      });
    }) as any;
  }

  generatePDFReportSync(playerId: string): string | null {
    const player = playerManager.getPlayer(playerId);
    if (!player) return null;

    const summary = this.generateWeeklySummary(playerId);
    const routes = playerManager.getPlayerRoutes(playerId);

    const reportsDir = path.join(process.cwd(), 'data', 'reports');
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }

    const filePath = path.join(reportsDir, `report_${playerId}_${Date.now()}.pdf`);
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    doc.fontSize(20).text('魔法交通运营周报', { align: 'center' });
    doc.moveDown();
    doc.fontSize(14).text(`公司: ${player.companyName}`);
    doc.text(`经理人: ${player.name}`);
    doc.text(`生成日期: ${new Date().toLocaleDateString('zh-CN')}`);
    doc.moveDown();

    doc.fontSize(16).text('一、综合数据', { underline: true });
    doc.moveDown(0.5);
    doc.fontSize(12);
    doc.text(`• 周总客流量: ${summary.totalPassengers} 人次`);
    doc.text(`• 周总收入: ${summary.totalRevenue} 金币`);
    doc.text(`• 平均准点率: ${summary.avgOnTimeRate}%`);
    doc.text(`• 乘客满意度: ${summary.avgSatisfaction}%`);
    doc.text(`• 当前公司声誉: ${player.reputation}`);
    doc.moveDown();

    doc.fontSize(16).text('二、收入趋势', { underline: true });
    doc.moveDown(0.5);
    if (summary.revenueTrend.length > 0) {
      const maxRevenue = Math.max(...summary.revenueTrend, 1);
      const barWidth = 30;
      const chartHeight = 100;
      const startX = 50;
      const startY = doc.y;

      summary.revenueTrend.forEach((rev, i) => {
        const height = (rev / maxRevenue) * chartHeight;
        const x = startX + i * (barWidth + 10);
        const y = startY + chartHeight - height;
        doc.rect(x, y, barWidth, height).fill('#667eea');
      });

      doc.y = startY + chartHeight + 20;
    }
    doc.moveDown();

    doc.fontSize(16).text('三、线路统计', { underline: true });
    doc.moveDown(0.5);
    routes.forEach((route, i) => {
      doc.text(`${i + 1}. ${route.name} - 总客流: ${route.totalPassengers} | 收入: ${route.revenue}金币`);
    });
    doc.moveDown();

    doc.fontSize(16).text('四、综合评分雷达图', { underline: true });
    doc.moveDown(1);

    const scores = {
      '运力规模': Math.min(100, player.totalCapacity / 10),
      '准点率': summary.avgOnTimeRate,
      '满意度': summary.avgSatisfaction,
      '收入水平': Math.min(100, summary.totalRevenue / 500),
      '声誉价值': player.reputation,
      '发展潜力': Math.min(100, routes.length * 15)
    };

    const radarCenterX = 300;
    const radarCenterY = doc.y + 80;
    const radarRadius = 60;
    const axes = Object.keys(scores);
    const angleStep = (2 * Math.PI) / axes.length;

    for (let level = 1; level <= 5; level++) {
      const r = (radarRadius * level) / 5;
      doc.circle(radarCenterX, radarCenterY, r).stroke('#ddd');
    }

    axes.forEach((axis, i) => {
      const angle = i * angleStep - Math.PI / 2;
      const x = radarCenterX + radarRadius * Math.cos(angle);
      const y = radarCenterY + radarRadius * Math.sin(angle);
      doc.moveTo(radarCenterX, radarCenterY).lineTo(x, y).stroke('#ddd');
      doc.fontSize(10).fillColor('#333');
      const labelX = radarCenterX + (radarRadius + 18) * Math.cos(angle);
      const labelY = radarCenterY + (radarRadius + 18) * Math.sin(angle);
      doc.text(axis, labelX - 20, labelY - 5);
    });

    let first = true;
    doc.fillColor('#667eea').fillOpacity(0.3);
    axes.forEach((axis, i) => {
      const score = scores[axis as keyof typeof scores] / 100;
      const angle = i * angleStep - Math.PI / 2;
      const r = radarRadius * score;
      const x = radarCenterX + r * Math.cos(angle);
      const y = radarCenterY + r * Math.sin(angle);
      if (first) {
        doc.moveTo(x, y);
        first = false;
      } else {
        doc.lineTo(x, y);
      }
    });
    doc.closePath().fill();
    doc.fillOpacity(1);

    doc.y = radarCenterY + radarRadius + 40;
    doc.moveDown();

    doc.fontSize(16).text('五、评分明细', { underline: true });
    doc.moveDown(0.5);
    doc.fontSize(12);
    for (const [key, value] of Object.entries(scores)) {
      doc.text(`• ${key}: ${value.toFixed(1)} 分`);
    }
    doc.moveDown();

    const totalScore = Object.values(scores).reduce((a, b) => a + b, 0) / Object.keys(scores).length;
    doc.fontSize(14).text(`综合评分: ${totalScore.toFixed(1)} / 100`, { align: 'center' });
    doc.moveDown();

    doc.fontSize(10).text('—— 魔法交通管理局 出品 ——', { align: 'center' });

    doc.end();

    return filePath;
  }
}

export class LeaderboardSystem {
  private cacheInterval: NodeJS.Timeout | null = null;

  start() {
    this.updateLeaderboards();
    if (!this.cacheInterval) {
      this.cacheInterval = setInterval(() => this.updateLeaderboards(), 60000);
    }
  }

  stop() {
    if (this.cacheInterval) {
      clearInterval(this.cacheInterval);
      this.cacheInterval = null;
    }
  }

  private updateLeaderboards() {
    const db = getDb();

    const capacityData = this.getLeaderboardByCapacity();
    const satisfactionData = this.getLeaderboardBySatisfaction();
    const contributionData = this.getLeaderboardByContribution();

    const now = Date.now();

    db.prepare('DELETE FROM leaderboard_cache WHERE category = ?').run('capacity');
    db.prepare('INSERT INTO leaderboard_cache (category, data, updated_at) VALUES (?, ?, ?)')
      .run('capacity', JSON.stringify(capacityData), now);

    db.prepare('DELETE FROM leaderboard_cache WHERE category = ?').run('satisfaction');
    db.prepare('INSERT INTO leaderboard_cache (category, data, updated_at) VALUES (?, ?, ?)')
      .run('satisfaction', JSON.stringify(satisfactionData), now);

    db.prepare('DELETE FROM leaderboard_cache WHERE category = ?').run('contribution');
    db.prepare('INSERT INTO leaderboard_cache (category, data, updated_at) VALUES (?, ?, ?)')
      .run('contribution', JSON.stringify(contributionData), now);
  }

  getLeaderboardByCapacity(limit: number = 20): LeaderboardEntry[] {
    const db = getDb();
    const rows = db.prepare(`
      SELECT id as player_id, name, company_name, total_capacity, satisfaction
      FROM players
      ORDER BY total_capacity DESC
      LIMIT ?
    `).all(limit) as any[];

    return rows.map((row, index) => ({
      playerId: row.player_id,
      playerName: row.name,
      companyName: row.company_name,
      totalCapacity: row.total_capacity,
      satisfaction: row.satisfaction,
      guildContribution: 0,
      rank: index + 1
    }));
  }

  getLeaderboardBySatisfaction(limit: number = 20): LeaderboardEntry[] {
    const db = getDb();
    const rows = db.prepare(`
      SELECT id as player_id, name, company_name, total_capacity, satisfaction
      FROM players
      ORDER BY satisfaction DESC
      LIMIT ?
    `).all(limit) as any[];

    return rows.map((row, index) => ({
      playerId: row.player_id,
      playerName: row.name,
      companyName: row.company_name,
      totalCapacity: row.total_capacity,
      satisfaction: row.satisfaction,
      guildContribution: 0,
      rank: index + 1
    }));
  }

  getLeaderboardByContribution(limit: number = 20): LeaderboardEntry[] {
    const db = getDb();
    const rows = db.prepare(`
      SELECT 
        p.id as player_id, 
        p.name, 
        p.company_name, 
        p.total_capacity, 
        p.satisfaction,
        g.total_contribution
      FROM players p
      JOIN guilds g ON p.guild_id = g.id
      ORDER BY g.total_contribution DESC
      LIMIT ?
    `).all(limit) as any[];

    return rows.map((row, index) => ({
      playerId: row.player_id,
      playerName: row.name,
      companyName: row.company_name,
      totalCapacity: row.total_capacity,
      satisfaction: row.satisfaction,
      guildContribution: row.total_contribution,
      rank: index + 1
    }));
  }

  getPlayerRank(playerId: string): { capacityRank: number; satisfactionRank: number; totalPlayers: number } {
    const db = getDb();
    
    const totalResult = db.prepare('SELECT COUNT(*) as count FROM players').get() as { count: number };
    const totalPlayers = totalResult.count;

    const player = db.prepare('SELECT total_capacity, satisfaction FROM players WHERE id = ?')
      .get(playerId) as any;
    
    if (!player) {
      return { capacityRank: -1, satisfactionRank: -1, totalPlayers };
    }

    const capacityRow = db.prepare(`
      SELECT COUNT(*) + 1 as rank FROM players WHERE total_capacity > ?
    `).get(player.total_capacity) as { rank: number };

    const satisfactionRow = db.prepare(`
      SELECT COUNT(*) + 1 as rank FROM players WHERE satisfaction > ?
    `).get(player.satisfaction) as { rank: number };

    return {
      capacityRank: capacityRow.rank,
      satisfactionRank: satisfactionRow.rank,
      totalPlayers
    };
  }

  getCachedLeaderboard(category: 'capacity' | 'satisfaction' | 'contribution'): LeaderboardEntry[] | null {
    const db = getDb();
    const row = db.prepare('SELECT data FROM leaderboard_cache WHERE category = ?').get(category) as any;
    
    if (!row) return null;
    return JSON.parse(row.data);
  }
}

export const reportSystem = new ReportSystem();
export const leaderboardSystem = new LeaderboardSystem();
