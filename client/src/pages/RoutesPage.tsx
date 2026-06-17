import { useState } from 'react';
import { Row, Col, Card, Button, Modal, Form, Input, Select, Tag, message, List, Progress, Divider } from 'antd';
import { 
  PlusOutlined, 
  EnvironmentOutlined,
  DeleteOutlined,
  CarOutlined,
  FireOutlined,
} from '@ant-design/icons';
import { useGameStore } from '../store';
import { api } from '../api';
import { Route, RouteStop, Rarity } from '../types';

const PRESET_STOPS: RouteStop[][] = [
  [
    { id: 's1', name: '魔法学院', x: 100, y: 200, populationDensity: 80 },
    { id: 's2', name: '精灵森林', x: 300, y: 150, populationDensity: 60 },
    { id: 's3', name: '矮人矿城', x: 500, y: 250, populationDensity: 70 },
  ],
  [
    { id: 's1', name: '龙脊山脉', x: 50, y: 100, populationDensity: 40 },
    { id: 's2', name: '人类王都', x: 250, y: 200, populationDensity: 95 },
    { id: 's3', name: '海港新城', x: 450, y: 300, populationDensity: 85 },
    { id: 's4', name: '巫师塔', x: 650, y: 150, populationDensity: 55 },
  ],
  [
    { id: 's1', name: '暗影巷', x: 80, y: 300, populationDensity: 70 },
    { id: 's2', name: '月光广场', x: 200, y: 250, populationDensity: 90 },
    { id: 's3', name: '星光大道', x: 400, y: 200, populationDensity: 85 },
    { id: 's4', name: '彩虹桥', x: 550, y: 150, populationDensity: 65 },
    { id: 's5', name: '云端驿站', x: 700, y: 100, populationDensity: 50 },
  ],
  [
    { id: 's1', name: '魔力核心', x: 100, y: 100, populationDensity: 100 },
    { id: 's2', name: '水晶洞穴', x: 250, y: 180, populationDensity: 75 },
    { id: 's3', name: '风暴之眼', x: 400, y: 250, populationDensity: 60 },
    { id: 's4', name: '永恒花园', x: 550, y: 200, populationDensity: 88 },
    { id: 's5', name: '远古遗迹', x: 700, y: 280, populationDensity: 45 },
    { id: 's6', name: '天空之城', x: 800, y: 150, populationDensity: 92 },
  ],
];

const { Option } = Select;

function RoutesPage() {
  const { player, routes, vehicles, trips, gameState } = useGameStore();
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState<Route | null>(null);
  const [form] = Form.useForm();

  const handleCreateRoute = async (values: any) => {
    if (!player) return;

    try {
      const stopIndex = parseInt(values.preset || '0');
      const stops = PRESET_STOPS[stopIndex] || PRESET_STOPS[0];
      await api.createRoute(player.id, values.name, stops, values.rarity || 'common');
      message.success('线路创建成功！');
      setCreateModalVisible(false);
      form.resetFields();
    } catch (error: any) {
      message.error(error.message || '创建失败');
    }
  };

  const handleAssignVehicle = async (vehicleId: string, routeId: string) => {
    if (!player) return;

    try {
      await api.assignVehicle(player.id, vehicleId, routeId);
      message.success('车辆已分配！');
    } catch (error: any) {
      message.error(error.message || '分配失败');
    }
  };

  const handleRemoveVehicle = async (vehicleId: string) => {
    if (!player) return;

    try {
      await api.removeVehicle(player.id, vehicleId);
      message.success('车辆已移除');
    } catch (error: any) {
      message.error(error.message || '移除失败');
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

  const idleVehicles = vehicles.filter(v => v.status === 'idle');

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ color: '#fff', marginBottom: 4 }}>线路管理</h2>
          <p style={{ color: '#71717a', margin: 0 }}>
            创建和管理你的魔法交通线路
          </p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateModalVisible(true)}>
          创建线路
        </Button>
      </div>

      {routes.length === 0 ? (
        <Card className="glass-card" bordered={false} style={{ textAlign: 'center', padding: '48px 0' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🗺️</div>
          <h3 style={{ color: '#e4e4e7' }}>暂无线路</h3>
          <p style={{ color: '#71717a' }}>创建你的第一条魔法交通线路吧！</p>
        </Card>
      ) : (
        <Row gutter={[16, 16]}>
          {routes.map(route => {
            const routeVehicles = vehicles.filter(v => route.vehicleIds.includes(v.id));
            const runningCount = routeVehicles.filter(v => v.status === 'running').length;
            const routeTrips = trips.filter(t => t.routeId === route.id);
            const runningTrips = routeTrips.filter(t => t.status === 'in_progress' || t.status === 'delayed');
            const totalPassengers = routeTrips.reduce((s, t) => s + (t?.passengers || 0), 0);

            // 动态计算当前频率
            const weatherMult = gameState?.globalMultiplier || 1;
            const demandFactor = route.popularity / 50;
            const vehicleCount = routeVehicles.length;
            let dynamicFreq = route.baseFrequency / (weatherMult * demandFactor * Math.max(1, vehicleCount * 0.5));
            dynamicFreq = Math.max(2, Math.min(60, Math.round(dynamicFreq)));

            return (
              <Col xs={24} lg={12} key={route.id}>
                <Card 
                  className="glass-card" 
                  bordered={false}
                  size="small"
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <EnvironmentOutlined style={{ color: '#60a5fa', fontSize: 18 }} />
                        <span style={{ color: '#fff', fontWeight: 500, fontSize: 16 }}>{route.name}</span>
                        <Tag color={getRarityColor(route.rarity) as any} style={{ marginLeft: 4 }}>
                          {getRarityName(route.rarity)}
                        </Tag>
                      </div>
                      <div style={{ color: '#71717a', fontSize: 12, marginTop: 4 }}>
                        班次间隔: <span style={{ color: '#60a5fa', fontWeight: 600 }}>{dynamicFreq}</span> 分钟
                        {gameState && dynamicFreq !== route.currentFrequency && (
                          <Tag style={{ marginLeft: 6, fontSize: 10, background: 'rgba(96,165,250,0.15)', color: '#60a5fa', border: 'none' }}>
                            {gameState.timePeriod === 'morning_peak' || gameState.timePeriod === 'evening_peak' ? '⚡ 高峰加密' : gameState.weather !== 'sunny' ? '🌧️ 天气调整' : '动态调整'}
                          </Tag>
                        )}
                        <span style={{ marginLeft: 8 }}>人气: {route.popularity.toFixed(0)}</span>
                      </div>
                    </div>
                    <Tag color={route.status === 'active' ? 'green' : 'default'}>
                      {route.status === 'active' ? '运营中' : '停运'}
                    </Tag>
                  </div>

                  <div style={{ marginBottom: 12 }}>
                    <div style={{ color: '#a1a1aa', fontSize: 12, marginBottom: 6 }}>站点路线</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                      {route.stops.map((stop, i) => {
                        const activeTripHere = runningTrips.find(t => t.currentStopIndex === i);
                        return (
                        <span key={stop.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          {i > 0 && <span style={{ color: '#52525b' }}>→</span>}
                          <Tag 
                            style={{ 
                              background: activeTripHere ? 'rgba(124, 58, 237, 0.2)' : 'rgba(59, 130, 246, 0.1)', 
                              borderColor: activeTripHere ? 'rgba(124, 58, 237, 0.4)' : 'rgba(59, 130, 246, 0.3)',
                              color: activeTripHere ? '#a78bfa' : '#60a5fa',
                              fontSize: 11,
                              fontWeight: activeTripHere ? 600 : 400,
                            }}
                          >
                            {activeTripHere && '🚌 '}
                            {stop.name}
                            <span style={{ color: '#71717a', marginLeft: 4, fontSize: 10 }}>
                              人口{stop.populationDensity}
                            </span>
                          </Tag>
                        </span>
                        );
                      })}
                    </div>
                  </div>

                  {runningTrips.length > 0 && (
                    <div style={{ marginBottom: 12 }}>
                      <div style={{ color: '#a1a1aa', fontSize: 12, marginBottom: 6 }}>
                        🚦 运行中班次: {runningTrips.length} 班 · 实时载客: {totalPassengers} 人
                      </div>
                      {runningTrips.map(trip => {
                        const vehicle = vehicles.find(v => v.id === trip.vehicleId);
                        const stop = route.stops[trip.currentStopIndex];
                        return (
                          <div key={trip.id} style={{
                            padding: '6px 10px',
                            background: 'rgba(124, 58, 237, 0.08)',
                            borderRadius: 6,
                            marginBottom: 4,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: 11,
                          }}>
                            <span style={{ color: '#a78bfa' }}>
                              🚌 {vehicle?.name || '未知'} → {stop?.name || '未知站点'}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <Progress
                                percent={Math.round(trip.progress * 100)}
                                showInfo={false}
                                size="small"
                                style={{ width: 80 }}
                                strokeColor="#a78bfa"
                              />
                              <span style={{ color: '#71717a' }}>
                                {trip.passengers}人
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <Row gutter={16} style={{ marginBottom: 12 }}>
                    <Col span={8}>
                      <div style={{ color: '#71717a', fontSize: 11 }}>总客流</div>
                      <div style={{ color: '#34d399', fontSize: 16, fontWeight: 500 }}>
                        {route.totalPassengers.toLocaleString()}
                      </div>
                    </Col>
                    <Col span={8}>
                      <div style={{ color: '#71717a', fontSize: 11 }}>营收</div>
                      <div style={{ color: '#fbbf24', fontSize: 16, fontWeight: 500 }}>
                        {route.revenue.toLocaleString()}
                      </div>
                    </Col>
                    <Col span={8}>
                      <div style={{ color: '#71717a', fontSize: 11 }}>车辆数</div>
                      <div style={{ color: '#60a5fa', fontSize: 16, fontWeight: 500 }}>
                        {runningCount}/{routeVehicles.length}
                      </div>
                    </Col>
                  </Row>

                  {routeVehicles.length > 0 && (
                    <div style={{ marginBottom: 8 }}>
                      <div style={{ color: '#a1a1aa', fontSize: 12, marginBottom: 6 }}>已分配车辆</div>
                      {routeVehicles.map(v => (
                        <div key={v.id} style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between', 
                          alignItems: 'center',
                          padding: '6px 8px',
                          background: 'rgba(255,255,255,0.03)',
                          borderRadius: 6,
                          marginBottom: 4,
                        }}>
                          <span style={{ color: '#e4e4e7', fontSize: 12 }}>
                            {v.name} 
                            <Tag color={v.status === 'running' ? 'green' : 'gold'} style={{ marginLeft: 8, fontSize: 10 }}>
                              {v.status === 'running' ? '运行中' : '空闲'}
                            </Tag>
                          </span>
                          <Button 
                            size="small" 
                            type="link" 
                            danger 
                            icon={<DeleteOutlined />}
                            onClick={() => handleRemoveVehicle(v.id)}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  <Divider style={{ margin: '8px 0' }} />

                  <div style={{ display: 'flex', gap: 8 }}>
                    {idleVehicles.length > 0 && (
                      <Button size="small" type="primary" icon={<CarOutlined />} block
                        onClick={() => {
                          handleAssignVehicle(idleVehicles[0].id, route.id);
                        }}
                      >
                        分配空闲车辆
                      </Button>
                    )}
                  </div>
                </Card>
              </Col>
            );
          })}
        </Row>
      )}

      <Modal
        title="创建新线路"
        open={createModalVisible}
        onCancel={() => setCreateModalVisible(false)}
        footer={null}
        width={520}
      >
        <Form form={form} layout="vertical" onFinish={handleCreateRoute}>
          <Form.Item
            label="线路名称"
            name="name"
            rules={[{ required: true, message: '请输入线路名称' }]}
          >
            <Input placeholder="例如：星空快线" />
          </Form.Item>

          <Form.Item
            label="预设路线"
            name="preset"
            initialValue="0"
          >
            <Select>
              <Option value="0">短途线 (3站) - 魔法学院 → 精灵森林 → 矮人矿城</Option>
              <Option value="1">中途线 (4站) - 龙脊山脉 → 人类王都 → 海港新城 → 巫师塔</Option>
              <Option value="2">长途线 (5站) - 暗影巷 → 月光广场 → 星光大道 → 彩虹桥 → 云端驿站</Option>
              <Option value="3">特快线 (6站) - 魔力核心 → 水晶洞穴 → 风暴之眼 → 永恒花园 → 远古遗迹 → 天空之城</Option>
            </Select>
          </Form.Item>

          <Form.Item
            label="品质等级"
            name="rarity"
            initialValue="common"
          >
            <Select>
              <Option value="common">普通 (创建费用 x1)</Option>
              <Option value="uncommon">优秀 (创建费用 x1.2)</Option>
              <Option value="rare">稀有 (创建费用 x1.5)</Option>
              <Option value="epic">史诗 (创建费用 x2)</Option>
              <Option value="legendary">传说 (创建费用 x3)</Option>
            </Select>
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              确认创建
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default RoutesPage;
