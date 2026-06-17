import { useState, useEffect } from 'react';
import { Row, Col, Card, Button, Modal, Form, Select, Progress, Tag, Divider, message, List, Avatar } from 'antd';
import { 
  PlusOutlined, 
  ThunderboltOutlined, 
  CarOutlined,
  RocketOutlined,
  SwapOutlined,
  EnvironmentOutlined,
  CheckCircleOutlined,
  ToolOutlined,
  HistoryOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { useGameStore } from '../store';
import { api } from '../api';
import { VehicleType, Rarity, Vehicle } from '../types';

const { Option } = Select;

const VEHICLE_PRICES: Record<VehicleType, number> = {
  magic_bus: 5000,
  floating_tram: 8000,
  portal: 20000,
};

const RARITY_MULT: Record<Rarity, number> = {
  common: 1,
  uncommon: 1.2,
  rare: 1.5,
  epic: 2,
  legendary: 3,
};

const formatDispatchTime = (timestamp: number) => {
  const date = new Date(timestamp);
  const h = date.getHours().toString().padStart(2, '0');
  const m = date.getMinutes().toString().padStart(2, '0');
  const s = date.getSeconds().toString().padStart(2, '0');
  const mo = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${mo}-${d} ${h}:${m}:${s}`;
};

function VehiclesPage() {
  const { player, vehicles, routes, trips, refreshPlayerData } = useGameStore();
  const [buyModalVisible, setBuyModalVisible] = useState(false);
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [dispatchRecords, setDispatchRecords] = useState<any[]>([]);
  const [form] = Form.useForm();

  useEffect(() => {
    if (player?.id) {
      loadDispatchRecords();
    }
  }, [player?.id]);

  const loadDispatchRecords = async () => {
    if (!player) return;
    try {
      const records = await api.getDispatchRecords(player.id, 15);
      setDispatchRecords(records);
    } catch (error) {
      console.error(error);
    }
  };

  const handleBuyVehicle = async (values: any) => {
    if (!player) return;
    
    try {
      await api.buyVehicle(player.id, values.type, values.rarity);
      message.success('购买成功！');
      setBuyModalVisible(false);
      form.resetFields();
    } catch (error: any) {
      message.error(error.message || '购买失败');
    }
  };

  const handleAssignVehicle = async (routeId: string) => {
    if (!player || !selectedVehicle) return;
    
    try {
      await api.assignVehicle(player.id, selectedVehicle.id, routeId);
      message.success('车辆已分配到线路！');
      setAssignModalVisible(false);
      setSelectedVehicle(null);
      await Promise.all([refreshPlayerData(player.id), loadDispatchRecords()]);
    } catch (error: any) {
      message.error(error.message || '分配失败');
    }
  };

  const handleRemoveVehicle = async (vehicleId: string) => {
    if (!player) return;
    
    try {
      await api.removeVehicle(player.id, vehicleId);
      message.success('车辆已从线路移除');
      await Promise.all([refreshPlayerData(player.id), loadDispatchRecords()]);
    } catch (error: any) {
      message.error(error.message || '移除失败');
    }
  };

  const handleChargeVehicle = async (vehicleId: string) => {
    if (!player) return;
    
    try {
      await api.chargeVehicle(player.id, vehicleId, 50);
      message.success('充能成功！');
    } catch (error: any) {
      message.error(error.message || '充能失败');
    }
  };

  const getVehicleIcon = (type: VehicleType) => {
    switch (type) {
      case 'magic_bus': return '🚌';
      case 'floating_tram': return '🚋';
      case 'portal': return '🌀';
      default: return '🚗';
    }
  };

  const getVehicleTypeName = (type: VehicleType) => {
    switch (type) {
      case 'magic_bus': return '魔法巴士';
      case 'floating_tram': return '悬浮电车';
      case 'portal': return '传送门';
      default: return '未知';
    }
  };

  const getRarityName = (rarity: Rarity) => {
    switch (rarity) {
      case 'common': return '普通';
      case 'uncommon': return '优秀';
      case 'rare': return '稀有';
      case 'epic': return '史诗';
      case 'legendary': return '传说';
    }
  };

  const getStatusName = (status: string) => {
    switch (status) {
      case 'running': return { text: '运行中', color: 'green' };
      case 'idle': return { text: '空闲', color: 'gold' };
      case 'broken': return { text: '故障', color: 'red' };
      case 'maintenance': return { text: '维护中', color: 'default' };
      default: return { text: '未知', color: 'default' };
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ color: '#fff', marginBottom: 4 }}>车辆管理</h2>
          <p style={{ color: '#71717a', margin: 0 }}>
            管理你的魔法车队，购买和调度各种交通工具
          </p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setBuyModalVisible(true)}>
          购买车辆
        </Button>
      </div>

      <Row gutter={[16, 16]}>
        {vehicles.length === 0 ? (
          <Col span={24}>
            <Card className="glass-card" bordered={false} style={{ textAlign: 'center', padding: '48px 0' }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>🚍</div>
              <h3 style={{ color: '#e4e4e7' }}>暂无车辆</h3>
              <p style={{ color: '#71717a' }}>点击上方按钮购买你的第一辆魔法交通工具！</p>
            </Card>
          </Col>
        ) : (
          vehicles.map(vehicle => {
            const status = getStatusName(vehicle.status);
            const route = routes.find(r => r.id === vehicle.currentRouteId);
            const trip = trips.find(t => t.vehicleId === vehicle.id);
            const energyPercent = (vehicle.currentEnergy / vehicle.maxEnergy) * 100;
            const currentStopName = route && trip ? route.stops[trip.currentStopIndex]?.name : null;
            const progress = trip ? trip.progress * 100 : 0;
            const livePassengers = trip ? trip.passengers : vehicle.passengers;

            return (
              <Col xs={24} sm={12} lg={8} key={vehicle.id}>
                <Card 
                  className="glass-card" 
                  bordered={false}
                  size="small"
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
                    <div style={{ 
                      width: 48, 
                      height: 48, 
                      borderRadius: 12, 
                      background: `linear-gradient(135deg, ${
                        vehicle.type === 'magic_bus' ? '#f59e0b' : 
                        vehicle.type === 'floating_tram' ? '#3b82f6' : '#8b5cf6'
                      }, ${
                        vehicle.type === 'magic_bus' ? '#d97706' : 
                        vehicle.type === 'floating_tram' ? '#2563eb' : '#7c3aed'
                      })`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 24,
                    }}>
                      {getVehicleIcon(vehicle.type)}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: '#fff', fontWeight: 500 }}>{vehicle.name}</span>
                        <Tag color={status.color as any}>{status.text}</Tag>
                      </div>
                      <div style={{ color: '#71717a', fontSize: 12, marginTop: 2 }}>
                        {getVehicleTypeName(vehicle.type)} · 
                        <span className={`rarity-${vehicle.rarity}`} style={{ marginLeft: 4 }}>
                          {getRarityName(vehicle.rarity)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ color: '#a1a1aa', fontSize: 12 }}>能量</span>
                      <span style={{ color: energyPercent > 30 ? '#34d399' : '#f87171', fontSize: 12 }}>
                        {vehicle.currentEnergy}/{vehicle.maxEnergy}
                      </span>
                    </div>
                    <Progress 
                      percent={energyPercent} 
                      showInfo={false} 
                      size="small"
                      strokeColor={energyPercent > 30 ? '#34d399' : '#f87171'}
                    />
                  </div>

                  <Row gutter={8} style={{ marginBottom: 12 }}>
                    <Col span={8}>
                      <div style={{ color: '#71717a', fontSize: 11 }}>载客量</div>
                      <div style={{ color: '#e4e4e7', fontSize: 14, fontWeight: 500 }}>
                        {vehicle.status === 'running' ? livePassengers : 0}/{vehicle.capacity}
                      </div>
                    </Col>
                    <Col span={8}>
                      <div style={{ color: '#71717a', fontSize: 11 }}>准点率</div>
                      <div style={{ color: '#34d399', fontSize: 14, fontWeight: 500 }}>
                        {vehicle.onTimeRate.toFixed(1)}%
                      </div>
                    </Col>
                    <Col span={8}>
                      <div style={{ color: '#71717a', fontSize: 11 }}>总行程</div>
                      <div style={{ color: '#60a5fa', fontSize: 14, fontWeight: 500 }}>
                        {vehicle.totalTrips}
                      </div>
                    </Col>
                  </Row>

                  {route && (
                    <div style={{ 
                      padding: '8px 12px', 
                      background: 'rgba(59, 130, 246, 0.1)', 
                      borderRadius: 6,
                      marginBottom: 12,
                      fontSize: 12,
                      color: '#60a5fa',
                    }}>
                      <EnvironmentOutlined /> 当前线路: {route.name}
                      {currentStopName && (
                        <div style={{ color: '#93c5fd', fontSize: 11, marginTop: 4 }}>
                          📍 当前站点: {currentStopName}
                        </div>
                      )}
                      {trip && trip.status === 'in_progress' && (
                        <div style={{ marginTop: 6 }}>
                          <Progress 
                            percent={Math.round(progress)} 
                            showInfo={false} 
                            size="small" 
                            strokeColor="#60a5fa"
                          />
                          <div style={{ color: '#71717a', fontSize: 10, marginTop: 2, textAlign: 'right' }}>
                            行程进度 {Math.round(progress)}%
                          </div>
                        </div>
                      )}
                      {trip && trip.status === 'delayed' && (
                        <Tag color="red" style={{ marginTop: 4, fontSize: 10 }}>
                          晚点/延误
                        </Tag>
                      )}
                    </div>
                  )}

                  <Divider style={{ margin: '12px 0' }} />

                  <div style={{ display: 'flex', gap: 8 }}>
                    {vehicle.status === 'idle' ? (
                      <Button 
                        size="small" 
                        type="primary" 
                        icon={<SwapOutlined />}
                        block
                        onClick={() => {
                          setSelectedVehicle(vehicle);
                          setAssignModalVisible(true);
                        }}
                      >
                        分配线路
                      </Button>
                    ) : (
                      <Button 
                        size="small" 
                        danger
                        icon={<ToolOutlined />}
                        block
                        onClick={() => handleRemoveVehicle(vehicle.id)}
                      >
                        撤回车辆
                      </Button>
                    )}
                    <Button 
                      size="small" 
                      icon={<ThunderboltOutlined />}
                      onClick={() => handleChargeVehicle(vehicle.id)}
                      disabled={vehicle.currentEnergy >= vehicle.maxEnergy}
                    >
                      充能
                    </Button>
                  </div>
                </Card>
              </Col>
            );
          })
        )}
      </Row>

      {dispatchRecords.length > 0 && (
        <Card 
          title={<span style={{ color: '#e4e4e7', fontSize: 14 }}><HistoryOutlined /> 最近调度记录</span>} 
          className="glass-card" 
          bordered={false} 
          size="small"
          style={{ marginTop: 16 }}
        >
          <Row gutter={[12, 12]}>
            {dispatchRecords.slice(0, 6).map(record => (
              <Col xs={24} sm={12} lg={8} xl={4} key={record.id}>
                <div style={{
                  padding: '12px 14px',
                  background: record.action === 'assign' 
                    ? 'rgba(34, 197, 94, 0.06)' 
                    : record.action === 'withdraw'
                      ? 'rgba(248, 113, 113, 0.06)'
                      : 'rgba(59, 130, 246, 0.06)',
                  borderRadius: 10,
                  border: `1px solid ${record.action === 'assign' 
                    ? 'rgba(34, 197, 94, 0.15)' 
                    : record.action === 'withdraw'
                      ? 'rgba(248, 113, 113, 0.15)'
                      : 'rgba(59, 130, 246, 0.15)'}`,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span style={{ fontSize: 18 }}>
                      {record.action === 'assign' ? '✅' : record.action === 'withdraw' ? '⬅️' : '📍'}
                    </span>
                    <span style={{ 
                      color: record.action === 'assign' ? '#22c55e' : record.action === 'withdraw' ? '#f87171' : '#3b82f6',
                      fontSize: 12,
                      fontWeight: 600,
                    }}>
                      {record.action === 'assign' ? '分配线路' : record.action === 'withdraw' ? '撤回车辆' : '到站'}
                    </span>
                  </div>
                  <div style={{ color: '#e4e4e7', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>
                    {record.vehicleName}
                  </div>
                  <div style={{ color: '#a1a1aa', fontSize: 11, marginBottom: 2 }}>
                    线路: {record.routeName}
                  </div>
                  {record.action === 'withdraw' && record.passengers > 0 && (
                    <div style={{ color: '#fbbf24', fontSize: 11, marginBottom: 2 }}>
                      撤回时载客: {record.passengers} 人
                    </div>
                  )}
                  {record.startStop && (
                    <div style={{ color: '#71717a', fontSize: 10, marginTop: 4 }}>
                      {record.action === 'assign' 
                        ? `${record.startStop} → ...`
                        : record.action === 'withdraw'
                          ? `当前站点: ${record.startStop || '未知'}`
                          : `${record.startStop} → ${record.endStop}`}
                    </div>
                  )}
                  <div style={{ color: '#52525b', fontSize: 10, marginTop: 6 }}>
                    <ClockCircleOutlined style={{ marginRight: 3 }} />
                    {formatDispatchTime(record.createdAt)}
                  </div>
                </div>
              </Col>
            ))}
          </Row>
        </Card>
      )}

      <Modal
        title="购买交通工具"
        open={buyModalVisible}
        onCancel={() => setBuyModalVisible(false)}
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={handleBuyVehicle}>
          <Form.Item
            label="车辆类型"
            name="type"
            rules={[{ required: true, message: '请选择车辆类型' }]}
            initialValue="magic_bus"
          >
            <Select>
              <Option value="magic_bus">🚌 魔法巴士 - 5,000 金币</Option>
              <Option value="floating_tram">🚋 悬浮电车 - 8,000 金币</Option>
              <Option value="portal">🌀 传送门 - 20,000 金币</Option>
            </Select>
          </Form.Item>

          <Form.Item
            label="品质等级"
            name="rarity"
            rules={[{ required: true, message: '请选择品质' }]}
            initialValue="common"
          >
            <Select>
              <Option value="common">普通 (x1.0 倍率)</Option>
              <Option value="uncommon">优秀 (x1.2 倍率)</Option>
              <Option value="rare">稀有 (x1.5 倍率)</Option>
              <Option value="epic">史诗 (x2.0 倍率)</Option>
              <Option value="legendary">传说 (x3.0 倍率)</Option>
            </Select>
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" block>
              确认购买
            </Button>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="分配线路"
        open={assignModalVisible}
        onCancel={() => {
          setAssignModalVisible(false);
          setSelectedVehicle(null);
        }}
        footer={null}
      >
        <p style={{ color: '#71717a', marginBottom: 16 }}>
          选择要分配 <strong>{selectedVehicle?.name}</strong> 的线路：
        </p>
        {routes.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 0', color: '#71717a' }}>
            暂无可用线路，请先创建线路
          </div>
        ) : (
          <List
            dataSource={routes}
            renderItem={route => (
              <List.Item 
                style={{ cursor: 'pointer', padding: '12px', borderRadius: 8 }}
                onClick={() => handleAssignVehicle(route.id)}
                className="hover:bg-white/5"
              >
                <List.Item.Meta
                  avatar={<EnvironmentOutlined style={{ color: '#60a5fa', fontSize: 20 }} />}
                  title={<span style={{ color: '#e4e4e7' }}>{route.name}</span>}
                  description={
                    <span style={{ color: '#71717a', fontSize: 12 }}>
                      {route.stops.length} 个站点 · {route.vehicleIds.length} 辆车
                    </span>
                  }
                />
                <Button type="primary" size="small">
                  分配
                </Button>
              </List.Item>
            )}
          />
        )}
      </Modal>
    </div>
  );
}

export default VehiclesPage;
