import { v4 as uuidv4 } from 'uuid';
import { getDb } from './database';
import { playerManager } from './playerManager';
import { MarketListing, Rarity } from './types';

const BASE_PRICES: Record<string, number> = {
  'route_license_common': 5000,
  'route_license_uncommon': 10000,
  'route_license_rare': 25000,
  'route_license_epic': 50000,
  'route_license_legendary': 100000,
  'vehicle_blueprint_common': 3000,
  'vehicle_blueprint_uncommon': 6000,
  'vehicle_blueprint_rare': 15000,
  'vehicle_blueprint_epic': 30000,
  'vehicle_blueprint_legendary': 60000
};

export class MarketSystem {
  private cleanupInterval: NodeJS.Timeout | null = null;

  start() {
    if (!this.cleanupInterval) {
      this.cleanupInterval = setInterval(() => this.cleanupExpired(), 60000);
    }
  }

  stop() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  createListing(
    sellerId: string,
    itemType: 'route_license' | 'vehicle_blueprint',
    itemId: string,
    itemName: string,
    itemRarity: Rarity,
    price: number
  ): { success: boolean; listing?: MarketListing; message: string } {
    const db = getDb();
    const seller = playerManager.getPlayer(sellerId);
    if (!seller) return { success: false, message: '玩家不存在' };

    if (!itemName || !itemName.trim()) {
      return { success: false, message: '商品名称不能为空' };
    }
    if (itemName.trim().length > 50) {
      return { success: false, message: '商品名称不能超过50个字符' };
    }
    if (!price || price <= 0) {
      return { success: false, message: '价格必须大于0' };
    }
    if (!Number.isInteger(price)) {
      return { success: false, message: '价格必须是整数' };
    }
    if (price > 9999999) {
      return { success: false, message: '价格不能超过9,999,999金币' };
    }

    const history = this.getPriceHistory(itemType, itemRarity);
    let suggestedMin: number, suggestedMax: number;

    if (history.length >= 3) {
      const avgPrice = history.reduce((sum, h) => sum + h.price, 0) / history.length;
      suggestedMin = Math.floor(avgPrice * 0.8);
      suggestedMax = Math.floor(avgPrice * 1.2);
    } else {
      const baseKey = `${itemType}_${itemRarity}`;
      const basePrice = BASE_PRICES[baseKey] || 5000;
      suggestedMin = Math.floor(basePrice * 0.7);
      suggestedMax = Math.floor(basePrice * 1.3);
    }

    const id = uuidv4();
    const now = Date.now();
    const expiresAt = now + 7 * 24 * 60 * 60 * 1000;

    db.prepare(`
      INSERT INTO market_listings (
        id, seller_id, seller_name, item_type, item_id, item_name, item_rarity,
        price, suggested_min_price, suggested_max_price, created_at, expires_at, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
    `).run(
      id, sellerId, seller.name, itemType, itemId, itemName, itemRarity,
      price, suggestedMin, suggestedMax, now, expiresAt
    );

    const listing = this.getListing(id);
    return { success: true, listing: listing ?? undefined, message: '上架成功' };
  }

  getListing(listingId: string): MarketListing | null {
    const db = getDb();
    const row = db.prepare('SELECT * FROM market_listings WHERE id = ?').get(listingId) as any;
    return row ? this.rowToListing(row) : null;
  }

  getActiveListings(itemType?: string): MarketListing[] {
    const db = getDb();
    let query = "SELECT * FROM market_listings WHERE status = 'active'";
    const params: any[] = [];

    if (itemType) {
      query += ' AND item_type = ?';
      params.push(itemType);
    }

    query += ' ORDER BY created_at DESC';
    const rows = db.prepare(query).all(...params) as any[];

    return rows.map(row => this.rowToListing(row));
  }

  getPlayerListings(playerId: string): MarketListing[] {
    const db = getDb();
    const rows = db.prepare('SELECT * FROM market_listings WHERE seller_id = ? ORDER BY created_at DESC')
      .all(playerId) as any[];
    return rows.map(row => this.rowToListing(row));
  }

  buyListing(buyerId: string, listingId: string): { success: boolean; message: string; listing?: MarketListing; saleInfo?: any } {
    const db = getDb();
    
    const tx = db.transaction(() => {
      const listingRow = db.prepare("SELECT * FROM market_listings WHERE id = ? AND status = 'active'")
        .get(listingId) as any;
      
      if (!listingRow) {
        return { success: false, message: '商品不存在或已售出' };
      }

      if (listingRow.seller_id === buyerId) {
        return { success: false, message: '不能购买自己的商品' };
      }

      const buyer = playerManager.getPlayer(buyerId);
      if (!buyer || buyer.gold < listingRow.price) {
        return { success: false, message: '金币不足' };
      }

      playerManager.updatePlayerGold(buyerId, -listingRow.price);
      playerManager.updatePlayerGold(listingRow.seller_id, Math.floor(listingRow.price * 0.95));

      db.prepare("UPDATE market_listings SET status = 'sold' WHERE id = ?").run(listingId);

      db.prepare(`
        INSERT INTO market_history (id, item_type, item_id, item_name, item_rarity, price, seller_id, seller_name, buyer_id, buyer_name, sold_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(uuidv4(), listingRow.item_type, listingRow.item_id, listingRow.item_name, listingRow.item_rarity, listingRow.price, listingRow.seller_id, listingRow.seller_name, buyerId, buyer.name, Date.now());

      const updatedListing = this.getListing(listingId);
      return { 
        success: true, 
        message: `购买成功！已花费 ${listingRow.price} 金币（5%手续费）`,
        listing: updatedListing,
        saleInfo: {
          id: listingId,
          listingId,
          itemType: listingRow.item_type,
          itemId: listingRow.item_id,
          itemName: listingRow.item_name,
          itemRarity: listingRow.item_rarity,
          price: listingRow.price,
          sellerId: listingRow.seller_id,
          sellerName: listingRow.seller_name,
          buyerId,
          buyerName: buyer.name,
          soldAt: Date.now(),
        }
      };
    });

    return tx();
  }

  cancelListing(playerId: string, listingId: string): { success: boolean; message: string } {
    const db = getDb();
    const listing = this.getListing(listingId);

    if (!listing) return { success: false, message: '商品不存在' };
    if (listing.sellerId !== playerId) return { success: false, message: '无权取消' };
    if (listing.status !== 'active') return { success: false, message: '商品已售出或过期' };

    db.prepare("UPDATE market_listings SET status = 'cancelled' WHERE id = ?").run(listingId);
    return { success: true, message: '已取消上架' };
  }

  getPriceHistory(itemType: string, itemRarity: Rarity, days: number = 7): { price: number; soldAt: number }[] {
    const db = getDb();
    const since = Date.now() - days * 24 * 60 * 60 * 1000;

    const rows = db.prepare(`
      SELECT price, sold_at FROM market_history
      WHERE item_type = ? AND item_rarity = ? AND sold_at >= ?
      ORDER BY sold_at DESC
      LIMIT 50
    `).all(itemType, itemRarity, since) as { price: number; sold_at: number }[];

    return rows.map(row => ({ price: row.price, soldAt: row.sold_at }));
  }

  getRecentSales(limit: number = 20): any[] {
    const db = getDb();
    const rows = db.prepare(`
      SELECT * FROM market_history
      ORDER BY sold_at DESC
      LIMIT ?
    `).all(limit) as any[];

    return rows.map(row => ({
      id: row.id,
      itemType: row.item_type,
      itemId: row.item_id,
      itemName: row.item_name,
      itemRarity: row.item_rarity,
      price: row.price,
      sellerId: row.seller_id,
      sellerName: row.seller_name,
      buyerId: row.buyer_id,
      buyerName: row.buyer_name,
      soldAt: row.sold_at,
    }));
  }

  private cleanupExpired() {
    const db = getDb();
    const now = Date.now();
    db.prepare("UPDATE market_listings SET status = 'expired' WHERE status = 'active' AND expires_at < ?").run(now);
  }

  private rowToListing(row: any): MarketListing {
    return {
      id: row.id,
      sellerId: row.seller_id,
      sellerName: row.seller_name,
      itemType: row.item_type as any,
      itemId: row.item_id,
      itemName: row.item_name,
      itemRarity: row.item_rarity as Rarity,
      price: row.price,
      suggestedMinPrice: row.suggested_min_price,
      suggestedMaxPrice: row.suggested_max_price,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      status: row.status as any
    };
  }
}

export const marketSystem = new MarketSystem();
