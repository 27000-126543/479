import { useState, useEffect } from 'react';
import { Row, Col, Card, Statistic, Progress, List, Tag, Badge } from 'antd';
import { 
  CarOutlined, 
  EnvironmentOutlined, 
  UserOutlined, 
  DollarOutlined,
  ThunderboltOutlined,
  CheckCircleOutlined,
  AlertOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
} from '@ant-design/icons';
import { useGameStore } from '../store';
import { api } from '../api';
import { WeeklySummary } from '../types';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
} from 'recharts';

function Dashboard() {
  const { player, vehicles, routes, events, trips, gameState } = useGameStore();
  const [weeklySummary, setWeeklySummary] = useState<WeeklySummary | null>(null);

  useEffect(() => {
    if (player) {
      api.getWeeklyReport(player.id).then(setWeeklySummary).catch(console.error);
    }
  }, [player?.id]);

  const runningVehicles = vehicles.filter(v => v.status === 'running');
  const idleVehicles = vehicles.filter(v => v.status === 'idle');
  const brokenVehicles = vehicles.filter(v => v.status === 'broken');

  const totalCapacity = vehicles.reduce((sum, v) => sum + v.capacity, 0);
  const totalPassengersToday = routes.reduce((sum, r) => sum + r.totalPassengers, 0);
  const totalRevenue = routes.reduce((sum, r) => sum + r.revenue, 0);

  const recentTrips = trips.slice(0, 5);

  const chartData = weeklySummary?.revenueTrend.map((rev, i) => ({
    name: `第${i + 1}天`,
    revenue: rev,
    passengers: weeklySummary.passengerTrend[i] || 0,
    onTime: weeklySummary.onTimeTrend[i] || 0,
  })) || [];

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ color: '#fff', marginBottom: 4 }}>运营总览</h2>
        <p style={{ color: '#71717a', margin: 0 }}>
          {player?.companyName} · 实时监控仪表盘
        </p>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card className="glass-card" bordered={false}>
            <Statistic
              title="总运力"
              value={totalCapacity}
              prefix={<CarOutlined />}
              valueStyle={{ color: '#60a5fa' }}
              suffix="人"
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#71717a' }}>
              <Tag color="green">{runningVehicles.length} 运行中</Tag>
              <Tag color="gold">{idleVehicles.length} 空闲</Tag>
              <Tag color="red">{brokenVehicles.length} 故障</Tag>
            </div>
          </Card>
        </Col>

        <Col xs={12} sm={6}>
          <Card className="glass-card" bordered={false}>
            <Statistic
              title="运营线路"
              value={routes.length}
              prefix={<EnvironmentOutlined />}
              valueStyle={{ color: '#34d399' }}
              suffix="条"
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#71717a' }}>
              当前班次: {trips.length} 趟
            </div>
          </Card>
        </Col>

        <Col xs={12} sm={6}>
          <Card className="glass-card" bordered={false}>
            <Statistic
              title="总营收"
              value={totalRevenue}
              prefix={<DollarOutlined />}
              valueStyle={{ color: '#fbbf24' }}
              suffix="金币"
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#71717a' }}>
              总客流: {totalPassengersToday} 人次
            </div>
          </Card>
        </Col>

        <Col xs={12} sm={6}>
          <Card className="glass-card" bordered={false}>
            <Statistic
              title="待处理事件"
              value={events.length}
              prefix={<AlertOutlined />}
              valueStyle={{ color: events.length > 0 ? '#f87171' : '#34d399' }}
              suffix="件"
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#71717a' }}>
              满意度: {player?.satisfaction?.toFixed(1)}%
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={16}>
          <Card 
            title={<span style={{ color: '#e4e4e7' }}>收入趋势</span>} 
            className="glass-card" 
            bordered={false}
            size="small"
          >
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#fbbf24" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#fbbf24" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="name" stroke="#71717a" fontSize={12} />
                  <YAxis stroke="#71717a" fontSize={12} />
                  <Tooltip 
                    contentStyle={{ 
                      background: 'rgba(15, 23, 42, 0.95)', 
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 8,
                    }}
                    labelStyle={{ color: '#fff' }}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="#fbbf24" fillOpacity={1} fill="url(#colorRevenue)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          <Card 
            title={<span style={{ color: '#e4e4e7' }}>核心指标</span>} 
            className="glass-card" 
            bordered={false}
            size="small"
          >
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ color: '#a1a1aa', fontSize: 13 }}>乘客满意度</span>
                <span style={{ color: '#22d3ee', fontWeight: 500 }}>{player?.satisfaction?.toFixed(1)}%</span>
              </div>
              <Progress percent={player?.satisfaction || 0} showInfo={false} strokeColor="#22d3ee" size="small" />
            </div>

            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ color: '#a1a1aa', fontSize: 13 }}>公司声誉</span>
                <span style={{ color: '#f472b6', fontWeight: 500 }}>{player?.reputation?.toFixed(1)}</span>
              </div>
              <Progress percent={player?.reputation || 0} showInfo={false} strokeColor="#f472b6" size="small" />
            </div>

            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ color: '#a1a1aa', fontSize: 13 }}>车辆利用率</span>
                <span style={{ color: '#60a5fa', fontWeight: 500 }}>
                  {vehicles.length > 0 ? ((runningVehicles.length / vehicles.length) * 100).toFixed(1) : 0}%
                </span>
              </div>
              <Progress 
                percent={vehicles.length > 0 ? (runningVehicles.length / vehicles.length) * 100 : 0} 
                showInfo={false} 
                strokeColor="#60a5fa" 
                size="small" 
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ color: '#a1a1aa', fontSize: 13 }}>平均准点率</span>
                <span style={{ color: '#34d399', fontWeight: 500 }}>
                  {weeklySummary?.avgOnTimeRate?.toFixed(1) || 0}%
                </span>
              </div>
              <Progress 
                percent={weeklySummary?.avgOnTimeRate || 0} 
                showInfo={false} 
                strokeColor="#34d399" 
                size="small" 
              />
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card 
            title={<span style={{ color: '#e4e4e7' }}>实时班次</span>} 
            className="glass-card" 
            bordered={false}
            size="small"
          >
            {recentTrips.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: '#71717a' }}>
                暂无运行中的班次
              </div>
            ) : (
              <List
                size="small"
                dataSource={recentTrips}
                renderItem={(trip) => {
                  const vehicle = vehicles.find(v => v.id === trip.vehicleId);
                  const route = routes.find(r => r.id === trip.routeId);
                  return (
                    <List.Item style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <List.Item.Meta
                        avatar={<Badge status="processing" color="green" />}
                        title={
                          <span style={{ color: '#e4e4e7', fontSize: 13 }}>
                            {vehicle?.name || '未知车辆'}
                          </span>
                        }
                        description={
                          <span style={{ color: '#71717a', fontSize: 12 }}>
                            {route?.name || '未知线路'} · {trip.passengers} 名乘客
                          </span>
                        }
                      />
                      <div style={{ width: 80 }}>
                        <Progress 
                          percent={Math.floor(trip.progress * 100)} 
                          size="small" 
                          showInfo={false}
                          strokeColor="#22d3ee"
                        />
                      </div>
                    </List.Item>
                  );
                }}
              />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card 
            title={<span style={{ color: '#e4e4e7' }}>线路热力榜</span>} 
            className="glass-card" 
            bordered={false}
            size="small"
          >
            {routes.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: '#71717a' }}>
                暂无运营线路
              </div>
            ) : (
              <List
                size="small"
                dataSource={[...routes].sort((a, b) => b.totalPassengers - a.totalPassengers).slice(0, 5)}
                renderItem={(route, index) => (
                  <List.Item style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <List.Item.Meta
                      avatar={
                        <div style={{ 
                          width: 24, 
                          height: 24, 
                          borderRadius: '50%', 
                          background: index === 0 ? '#fbbf24' : index === 1 ? '#d1d5db' : index === 2 ? '#f59e0b' : '#52525b',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#fff',
                          fontSize: 12,
                          fontWeight: 'bold',
                        }}>
                          {index + 1}
                        </div>
                      }
                      title={
                        <span style={{ color: '#e4e4e7', fontSize: 13 }}>
                          {route.name}
                        </span>
                      }
                      description={
                        <span style={{ color: '#71717a', fontSize: 12 }}>
                          人气 {route.popularity.toFixed(0)} · {route.vehicleIds.length} 辆车
                        </span>
                      }
                    />
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ color: '#fbbf24', fontWeight: 500 }}>
                        {route.revenue.toLocaleString()}
                      </div>
                      <div style={{ color: '#71717a', fontSize: 11 }}>金币</div>
                    </div>
                  </List.Item>
                )}
              />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}

export default Dashboard;
