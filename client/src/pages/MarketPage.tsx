import { useState, useEffect } from 'react';
import { Row, Col, Card, Button, Tag, List, InputNumber, Select, message, Tabs, Badge, Statistic, Divider } from 'antd';
import { 
  ShoppingOutlined, 
  DollarOutlined, 
  TagOutlined, 
  SwapOutlined,
  CheckCircleOutlined,
  CrownOutlined,
} from '@ant-design/icons';
import { useGameStore } from '../store';
import { api } from '../api';
import { MarketListing, Rarity } from '../types';

const { Option } = Select;

function MarketPage() {
  const { player, refreshPlayerData } = useGameStore();
  const [listings, setListings] = useState<MarketListing[]>([]);
  const [filterType, setFilterType] = useState<string>('');
  const [sellModalVisible, setSellModalVisible] = useState(false);
  const [sellForm, setSellForm] = useState({
    itemType: 'route_license' as 'route_license' | 'vehicle_blueprint',
    itemName: '',
    itemRarity: 'common' as Rarity,
    price: 5000,
  });

  useEffect(() => {
    loadListings();
  }, [filterType]);

  const loadListings = async () => {
    try {
      const data = await api.getMarketListings(filterType || undefined);
      setListings(data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleBuy = async (listingId: string) => {
    if (!player) return;

    try {
      const result = await api.buyListing(listingId, player.id);
      message.success(result.message);
      await Promise.all([
        refreshPlayerData(player.id),
        loadListings(),
      ]);
    } catch (error: any) {
      const msg = error.message || '购买失败';
      if (msg.includes('金币不足')) {
        message.error('💰 金币不足，无法购买此商品');
      } else if (msg.includes('自己的商品')) {
        message.error('不能购买自己上架的商品');
      } else if (msg.includes('已售出') || msg.includes('不存在')) {
        message.error('商品已售出或不存在，请刷新列表');
        loadListings();
      } else {
        message.error(msg);
      }
    }
  };

  const handleSell = async () => {
    if (!player) return;

    if (!sellForm.itemName.trim()) {
      message.error('请输入商品名称');
      return;
    }
    if (!sellForm.price || sellForm.price <= 0) {
      message.error('价格必须大于0');
      return;
    }
    if (!Number.isInteger(sellForm.price)) {
      message.error('价格必须是整数');
      return;
    }

    try {
      const result = await api.createListing({
        sellerId: player.id,
        itemType: sellForm.itemType,
        itemId: `item_${Date.now()}`,
        itemName: sellForm.itemName.trim(),
        itemRarity: sellForm.itemRarity,
        price: sellForm.price,
      });
      message.success(result.message);
      setSellModalVisible(false);
      setSellForm({
        itemType: 'route_license',
        itemName: '',
        itemRarity: 'common',
        price: 5000,
      });
      await Promise.all([
        loadListings(),
        refreshPlayerData(player.id),
      ]);
    } catch (error: any) {
      message.error(error.message || '上架失败');
    }
  };

  const getRarityName = (rarity: Rarity) => {
    const names: Record<Rarity, string> = {
      common: '普通', uncommon: '优秀', rare: '稀有', epic: '史诗', legendary: '传说'
    };
    return names[rarity];
  };

  const getRarityColor = (rarity: Rarity) => {
    const colors: Record<Rarity, string> = {
      common: '#9ca3af', uncommon: '#22c55e', rare: '#3b82f6', epic: '#a855f7', legendary: '#f59e0b'
    };
    return colors[rarity];
  };

  const getItemTypeName = (type: string) => {
    return type === 'route_license' ? '路线授权' : '车辆图纸';
  };

  const getItemTypeIcon = (type: string) => {
    return type === 'route_license' ? '🗺️' : '📐';
  };

  const formatPrice = (price: number) => {
    return price.toLocaleString();
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ color: '#fff', marginBottom: 4 }}>交易市场</h2>
          <p style={{ color: '#71717a', margin: 0 }}>
            交易稀有路线授权和高效车辆图纸
          </p>
        </div>
        <Button type="primary" icon={<ShoppingOutlined />} onClick={() => setSellModalVisible(true)}>
          我要出售
        </Button>
      </div>

      <div style={{ marginBottom: 16, display: 'flex', gap: 8 }}>
        <Button type={filterType === '' ? 'primary' : 'default'} onClick={() => setFilterType('')}>
          全部
        </Button>
        <Button type={filterType === 'route_license' ? 'primary' : 'default'} onClick={() => setFilterType('route_license')}>
          🗺️ 路线授权
        </Button>
        <Button type={filterType === 'vehicle_blueprint' ? 'primary' : 'default'} onClick={() => setFilterType('vehicle_blueprint')}>
          📐 车辆图纸
        </Button>
      </div>

      {listings.length === 0 ? (
        <Card className="glass-card" bordered={false} style={{ textAlign: 'center', padding: '48px 0' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🏪</div>
          <h3 style={{ color: '#e4e4e7' }}>市场暂无商品</h3>
          <p style={{ color: '#71717a' }}>成为第一个卖家吧！</p>
        </Card>
      ) : (
        <Row gutter={[16, 16]}>
          {listings.map(listing => (
            <Col xs={24} sm={12} lg={8} key={listing.id}>
              <Card className="glass-card" bordered={false} size="small">
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
                  <div style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    background: `${getRarityColor(listing.itemRarity)}22`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 24,
                  }}>
                    {getItemTypeIcon(listing.itemType)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: '#fff', fontWeight: 500 }}>{listing.itemName}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                      <Tag style={{ 
                        background: `${getRarityColor(listing.itemRarity)}22`,
                        borderColor: `${getRarityColor(listing.itemRarity)}44`,
                        color: getRarityColor(listing.itemRarity),
                        fontSize: 11,
                      }}>
                        {getRarityName(listing.itemRarity)}
                      </Tag>
                      <Tag style={{ fontSize: 11 }}>{getItemTypeName(listing.itemType)}</Tag>
                    </div>
                  </div>
                </div>

                <div style={{ 
                  padding: '10px 14px', 
                  background: 'rgba(251, 191, 36, 0.08)', 
                  borderRadius: 8,
                  marginBottom: 12,
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#fbbf24', fontSize: 20, fontWeight: 700 }}>
                      {formatPrice(listing.price)}
                    </span>
                    <span style={{ color: '#71717a', fontSize: 12 }}>金币</span>
                  </div>
                  <div style={{ color: '#71717a', fontSize: 11, marginTop: 4 }}>
                    建议价格区间: {formatPrice(listing.suggestedMinPrice)} ~ {formatPrice(listing.suggestedMaxPrice)}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <span style={{ color: '#71717a', fontSize: 12 }}>
                    卖家: {listing.sellerName}
                  </span>
                </div>

                <Button 
                  type="primary" 
                  block 
                  icon={<DollarOutlined />}
                  onClick={() => handleBuy(listing.id)}
                  disabled={!player || player.gold < listing.price || player.id === listing.sellerId}
                >
                  {player?.id === listing.sellerId ? '自己的商品' : '立即购买'}
                </Button>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {sellModalVisible && (
        <Card className="glass-card" bordered={false} style={{ marginTop: 24 }}>
          <h3 style={{ color: '#e4e4e7', marginBottom: 16 }}>上架商品</h3>
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={6}>
              <div style={{ color: '#a1a1aa', fontSize: 12, marginBottom: 6 }}>商品类型</div>
              <Select 
                value={sellForm.itemType} 
                onChange={v => setSellForm({...sellForm, itemType: v})}
                style={{ width: '100%' }}
              >
                <Option value="route_license">🗺️ 路线授权</Option>
                <Option value="vehicle_blueprint">📐 车辆图纸</Option>
              </Select>
            </Col>
            <Col xs={24} sm={6}>
              <div style={{ color: '#a1a1aa', fontSize: 12, marginBottom: 6 }}>商品名称</div>
              <input
                style={{
                  width: '100%',
                  padding: '6px 12px',
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 6,
                  color: '#e4e4e7',
                  outline: 'none',
                }}
                value={sellForm.itemName}
                onChange={e => setSellForm({...sellForm, itemName: e.target.value})}
                placeholder="例如：星空航线授权"
              />
            </Col>
            <Col xs={24} sm={6}>
              <div style={{ color: '#a1a1aa', fontSize: 12, marginBottom: 6 }}>品质等级</div>
              <Select 
                value={sellForm.itemRarity} 
                onChange={v => setSellForm({...sellForm, itemRarity: v as Rarity})}
                style={{ width: '100%' }}
              >
                <Option value="common">普通</Option>
                <Option value="uncommon">优秀</Option>
                <Option value="rare">稀有</Option>
                <Option value="epic">史诗</Option>
                <Option value="legendary">传说</Option>
              </Select>
            </Col>
            <Col xs={24} sm={6}>
              <div style={{ color: '#a1a1aa', fontSize: 12, marginBottom: 6 }}>售价 (金币)</div>
              <InputNumber
                min={1}
                value={sellForm.price}
                onChange={v => setSellForm({...sellForm, price: v || 5000})}
                style={{ width: '100%' }}
                formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              />
            </Col>
          </Row>
          <Divider />
          <Button type="primary" onClick={handleSell} block>
            确认上架
          </Button>
        </Card>
      )}
    </div>
  );
}

export default MarketPage;
