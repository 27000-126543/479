import { useState, useEffect, useCallback } from 'react';
import { Row, Col, Card, Button, Tag, List, InputNumber, Select, message, Tabs, Badge, Statistic, Divider, Timeline, Empty } from 'antd';
import { 
  ShoppingOutlined, 
  DollarOutlined, 
  TagOutlined, 
  SwapOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  HistoryOutlined,
  ShopOutlined,
  GlobalOutlined,
} from '@ant-design/icons';
import { useGameStore } from '../store';
import { api } from '../api';
import { MarketListing, Rarity } from '../types';
import { useSocketEvent } from '../socket';

const { Option } = Select;

interface SaleRecord {
  id: string;
  listingId?: string;
  itemType: string;
  itemId: string;
  itemName: string;
  itemRarity: Rarity;
  price: number;
  sellerId: string;
  sellerName: string;
  buyerId: string;
  buyerName: string;
  soldAt: number;
}

function MarketPage() {
  const { player, refreshPlayerData } = useGameStore();
  const [listings, setListings] = useState<MarketListing[]>([]);
  const [myListings, setMyListings] = useState<MarketListing[]>([]);
  const [recentSales, setRecentSales] = useState<SaleRecord[]>([]);
  const [filterType, setFilterType] = useState<string>('');
  const [activeTab, setActiveTab] = useState('all');
  const [sellModalVisible, setSellModalVisible] = useState(false);
  const [sellForm, setSellForm] = useState({
    itemType: 'route_license' as 'route_license' | 'vehicle_blueprint',
    itemName: '',
    itemRarity: 'common' as Rarity,
    price: 5000,
  });

  useEffect(() => {
    if (activeTab === 'all') {
      loadListings();
    } else if (activeTab === 'mine' && player?.id) {
      loadMyListings();
    }
  }, [filterType, activeTab, player?.id]);

  useEffect(() => {
    loadRecentSales();
  }, []);

  useSocketEvent<SaleRecord>('market:sale', useCallback((sale) => {
    setRecentSales(prev => [sale, ...prev].slice(0, 20));
    setListings(prev => prev.filter(l => l.id !== sale.listingId || l.id !== sale.id));
    setMyListings(prev => prev.map(l => 
      (l.id === sale.listingId || l.id === sale.id) && l.status === 'active' 
        ? { ...l, status: 'sold' } 
        : l
    ));
  }, []));

  const loadListings = async () => {
    try {
      const data = await api.getMarketListings(filterType || undefined);
      setListings(data);
    } catch (error) {
      console.error(error);
    }
  };

  const loadMyListings = async () => {
    if (!player) return;
    try {
      const data = await api.getPlayerListings(player.id);
      setMyListings(data);
    } catch (error) {
      console.error(error);
    }
  };

  const loadRecentSales = async () => {
    try {
      const data = await api.getRecentSales(20);
      setRecentSales(data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleBuy = async (listingId: string) => {
    if (!player) {
      message.error('请先登录或注册账号');
      return;
    }

    const listing = listings.find(l => l.id === listingId) || myListings.find(l => l.id === listingId);
    if (!listing) {
      message.error('商品不存在，请刷新列表');
      loadListings();
      return;
    }

    if (listing.status !== 'active') {
      message.error('商品已售出或已取消');
      loadListings();
      loadMyListings();
      return;
    }

    if (player.id === listing.sellerId) {
      message.error('不能购买自己上架的商品');
      return;
    }

    if (player.gold < listing.price) {
      message.error(`💰 金币不足！需要 ${listing.price.toLocaleString()} 金币，当前只有 ${player.gold.toLocaleString()} 金币`);
      return;
    }

    try {
      const result = await api.buyListing(listingId, player.id);
      message.success(result.message);
      await Promise.all([
        refreshPlayerData(player.id),
        loadListings(),
        loadMyListings(),
        loadRecentSales(),
      ]);
    } catch (error: any) {
      const msg = error.message || '购买失败';
      if (msg.includes('金币不足')) {
        message.error('💰 金币不足，无法购买此商品');
      } else if (msg.includes('自己的商品')) {
        message.error('不能购买自己上架的商品');
      } else if (msg.includes('已售出') || msg.includes('不存在')) {
        message.error('商品已售出或不存在，列表已自动刷新');
        loadListings();
        loadMyListings();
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
        loadMyListings(),
        refreshPlayerData(player.id),
      ]);
    } catch (error: any) {
      message.error(error.message || '上架失败');
    }
  };

  const handleCancelListing = async (listingId: string) => {
    if (!player) return;

    try {
      const result = await api.cancelListing(listingId, player.id);
      message.success(result.message);
      await Promise.all([loadListings(), loadMyListings()]);
    } catch (error: any) {
      message.error(error.message || '取消失败');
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

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`;
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'active': return '在售中';
      case 'sold': return '已售出';
      case 'cancelled': return '已取消';
      case 'expired': return '已过期';
      default: return status;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return '#22c55e';
      case 'sold': return '#3b82f6';
      case 'cancelled': return '#9ca3af';
      case 'expired': return '#f59e0b';
      default: return '#9ca3af';
    }
  };

  const tabItems = [
    { 
      key: 'all', 
      label: <span><GlobalOutlined /> 全市场</span>,
    },
    { 
      key: 'mine', 
      label: <span><ShopOutlined /> 我的摊位</span>,
    },
  ];

  const renderListingCard = (listing: MarketListing, showCancel: boolean = false) => (
    <Card className="glass-card" bordered={false} size="small" key={listing.id}>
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
            {listing.status !== 'active' && (
              <Tag style={{ 
                background: `${getStatusColor(listing.status)}22`,
                borderColor: `${getStatusColor(listing.status)}44`,
                color: getStatusColor(listing.status),
                fontSize: 11,
              }}>
                {getStatusText(listing.status)}
              </Tag>
            )}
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

      {listing.status === 'active' ? (
        showCancel ? (
          <Button 
            danger 
            block 
            size="small"
            icon={<CloseCircleOutlined />}
            onClick={() => handleCancelListing(listing.id)}
          >
            取消上架
          </Button>
        ) : (
          <Button 
            type="primary" 
            block 
            icon={<DollarOutlined />}
            onClick={() => handleBuy(listing.id)}
          >
            立即购买
          </Button>
        )
      ) : (
        <Button disabled block>
          {getStatusText(listing.status)}
        </Button>
      )}
    </Card>
  );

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

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card className="glass-card" bordered={false} size="small" style={{ marginBottom: 16 }}>
            <Tabs 
              activeKey={activeTab} 
              onChange={setActiveTab} 
              items={tabItems}
              style={{ marginBottom: 0 }}
            />
            
            {activeTab === 'all' && (
              <div style={{ marginBottom: 12, display: 'flex', gap: 8 }}>
                <Button type={filterType === '' ? 'primary' : 'default'} size="small" onClick={() => setFilterType('')}>
                  全部
                </Button>
                <Button type={filterType === 'route_license' ? 'primary' : 'default'} size="small" onClick={() => setFilterType('route_license')}>
                  🗺️ 路线授权
                </Button>
                <Button type={filterType === 'vehicle_blueprint' ? 'primary' : 'default'} size="small" onClick={() => setFilterType('vehicle_blueprint')}>
                  📐 车辆图纸
                </Button>
              </div>
            )}

            {activeTab === 'all' && listings.length === 0 ? (
              <Empty 
                description="市场暂无商品" 
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                style={{ color: '#71717a', padding: '32px 0' }}
              />
            ) : activeTab === 'mine' && myListings.length === 0 ? (
              <Empty 
                description="还没有上架任何商品" 
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                style={{ color: '#71717a', padding: '32px 0' }}
              />
            ) : (
              <Row gutter={[12, 12]}>
                {(activeTab === 'all' ? listings : myListings).map(listing => (
                  <Col xs={24} sm={12} xl={8} key={listing.id}>
                    {renderListingCard(listing, activeTab === 'mine' && listing.status === 'active')}
                  </Col>
                ))}
              </Row>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card 
            title={<span style={{ color: '#e4e4e7', fontSize: 14 }}><HistoryOutlined /> 最近成交</span>} 
            className="glass-card" 
            bordered={false} 
            size="small"
          >
            {recentSales.length === 0 ? (
              <Empty 
                description="暂无成交记录" 
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                style={{ color: '#71717a', padding: '16px 0' }}
              />
            ) : (
              <Timeline
                style={{ margin: 0 }}
                items={recentSales.slice(0, 10).map(sale => ({
                  color: getRarityColor(sale.itemRarity),
                  dot: <CheckCircleOutlined style={{ fontSize: 12 }} />,
                  children: (
                    <div style={{ fontSize: 12, lineHeight: 1.6 }}>
                      <div style={{ color: '#e4e4e7', marginBottom: 2 }}>
                        {getItemTypeIcon(sale.itemType)} <span style={{ color: getRarityColor(sale.itemRarity) }}>{sale.itemName}</span>
                      </div>
                      <div style={{ color: '#fbbf24', fontWeight: 600, marginBottom: 2 }}>
                        💰 {formatPrice(sale.price)}
                      </div>
                      <div style={{ color: '#71717a', fontSize: 11 }}>
                        {sale.buyerName} ← {sale.sellerName}
                      </div>
                      <div style={{ color: '#52525b', fontSize: 10, marginTop: 2 }}>
                        <ClockCircleOutlined /> {formatTime(sale.soldAt)}
                      </div>
                    </div>
                  ),
                }))}
              />
            )}
          </Card>

          {player && (
            <Card 
              title={<span style={{ color: '#e4e4e7', fontSize: 14 }}><TagOutlined /> 我的数据</span>} 
              className="glass-card" 
              bordered={false} 
              size="small"
              style={{ marginTop: 16 }}
            >
              <Row gutter={[8, 8]}>
                <Col span={12}>
                  <Statistic
                    title={<span style={{ color: '#a1a1aa', fontSize: 11 }}>在售商品</span>}
                    value={myListings.filter(l => l.status === 'active').length}
                    valueStyle={{ color: '#22c55e', fontSize: 18 }}
                  />
                </Col>
                <Col span={12}>
                  <Statistic
                    title={<span style={{ color: '#a1a1aa', fontSize: 11 }}>已售出</span>}
                    value={myListings.filter(l => l.status === 'sold').length}
                    valueStyle={{ color: '#3b82f6', fontSize: 18 }}
                  />
                </Col>
              </Row>
            </Card>
          )}
        </Col>
      </Row>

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
                maxLength={50}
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
                max={9999999}
                precision={0}
                value={sellForm.price}
                onChange={v => setSellForm({...sellForm, price: v || 5000})}
                style={{ width: '100%' }}
                formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              />
            </Col>
          </Row>
          <Divider />
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <Button onClick={() => setSellModalVisible(false)}>取消</Button>
            <Button type="primary" onClick={handleSell}>确认上架</Button>
          </div>
        </Card>
      )}
    </div>
  );
}

export default MarketPage;
