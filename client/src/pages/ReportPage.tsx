import { useState, useEffect } from 'react';
import { Row, Col, Card, Button, Statistic, Progress, Tag, message, Divider } from 'antd';
import { 
  BarChartOutlined, 
  DownloadOutlined, 
  LineChartOutlined,
  FireOutlined,
  DollarOutlined,
  CheckCircleOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useGameStore } from '../store';
import { api } from '../api';
import { WeeklySummary, RouteDailyStat } from '../types';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Legend,
} from 'recharts';

function ReportPage() {
  const { player, routes, vehicles } = useGameStore();
  const [weeklySummary, setWeeklySummary] = useState<WeeklySummary | null>(null);
  const [routeStats, setRouteStats] = useState<RouteDailyStat[]>([]);

  useEffect(() => {
    if (player) {
      loadReport();
    }
  }, [player?.id]);

  const loadReport = async () => {
    if (!player) return;
    try {
      const summary = await api.getWeeklyReport(player.id);
      setWeeklySummary(summary);
    } catch (error) {
      console.error(error);
    }
  };

  const handleExportPDF = () => {
    if (!player) return;
    const url = api.getReportPDF(player.id);
    window.open(url, '_blank');
    message.info('正在生成PDF报告...');
  };

  const generateRadarData = () => {
    if (!player || !weeklySummary) return [];
    const totalCapacity = vehicles.reduce((s, v) => s + v.capacity, 0);
    return [
      { dimension: '运力规模', value: Math.min(100, totalCapacity / 10), fullMark: 100 },
      { dimension: '准点率', value: weeklySummary.avgOnTimeRate, fullMark: 100 },
      { dimension: '满意度', value: weeklySummary.avgSatisfaction, fullMark: 100 },
      { dimension: '收入水平', value: Math.min(100, weeklySummary.totalRevenue / 500), fullMark: 100 },
      { dimension: '声誉价值', value: player.reputation, fullMark: 100 },
      { dimension: '发展潜力', value: Math.min(100, routes.length * 15), fullMark: 100 },
    ];
  };

  const revenueChartData = weeklySummary?.revenueTrend.map((rev, i) => ({
    name: `第${i + 1}天`,
    revenue: rev,
  })) || [];

  const passengerChartData = weeklySummary?.passengerTrend.map((p, i) => ({
    name: `第${i + 1}天`,
    passengers: p,
  })) || [];

  const onTimeChartData = weeklySummary?.onTimeTrend.map((r, i) => ({
    name: `第${i + 1}天`,
    rate: r,
  })) || [];

  const heatmapData = routes.map(route => ({
    name: route.name,
    passengers: route.totalPassengers,
    revenue: route.revenue,
  }));

  const tooltipStyle = { 
    background: 'rgba(15, 23, 42, 0.95)', 
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: 8,
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ color: '#fff', marginBottom: 4 }}>运营报告</h2>
          <p style={{ color: '#71717a', margin: 0 }}>
            每周运营数据分析与导出
          </p>
        </div>
        <Button type="primary" icon={<DownloadOutlined />} onClick={handleExportPDF}>
          导出PDF报告
        </Button>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={12} sm={6}>
          <Card className="glass-card" bordered={false}>
            <Statistic
              title={<span style={{ color: '#a1a1aa' }}>周总客流</span>}
              value={weeklySummary?.totalPassengers || 0}
              prefix={<UserOutlined />}
              valueStyle={{ color: '#34d399' }}
              suffix="人次"
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="glass-card" bordered={false}>
            <Statistic
              title={<span style={{ color: '#a1a1aa' }}>周总收入</span>}
              value={weeklySummary?.totalRevenue || 0}
              prefix={<DollarOutlined />}
              valueStyle={{ color: '#fbbf24' }}
              suffix="金币"
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="glass-card" bordered={false}>
            <Statistic
              title={<span style={{ color: '#a1a1aa' }}>平均准点率</span>}
              value={weeklySummary?.avgOnTimeRate || 0}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#60a5fa' }}
              suffix="%"
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card className="glass-card" bordered={false}>
            <Statistic
              title={<span style={{ color: '#a1a1aa' }}>平均满意度</span>}
              value={weeklySummary?.avgSatisfaction || 0}
              prefix={<FireOutlined />}
              valueStyle={{ color: '#f472b6' }}
              suffix="%"
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={12}>
          <Card 
            title={<span style={{ color: '#e4e4e7' }}>📈 收入趋势</span>} 
            className="glass-card" 
            bordered={false}
            size="small"
          >
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={revenueChartData}>
                  <defs>
                    <linearGradient id="colorRevenue2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#fbbf24" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#fbbf24" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="name" stroke="#71717a" fontSize={12} />
                  <YAxis stroke="#71717a" fontSize={12} />
                  <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: '#fff' }} />
                  <Area type="monotone" dataKey="revenue" stroke="#fbbf24" fillOpacity={1} fill="url(#colorRevenue2)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card 
            title={<span style={{ color: '#e4e4e7' }}>📊 客流量热力图</span>} 
            className="glass-card" 
            bordered={false}
            size="small"
          >
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={heatmapData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="name" stroke="#71717a" fontSize={11} />
                  <YAxis stroke="#71717a" fontSize={12} />
                  <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: '#fff' }} />
                  <Bar dataKey="passengers" fill="#34d399" radius={[4, 4, 0, 0]} name="客流量" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} lg={12}>
          <Card 
            title={<span style={{ color: '#e4e4e7' }}>📉 准点率曲线</span>} 
            className="glass-card" 
            bordered={false}
            size="small"
          >
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={onTimeChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="name" stroke="#71717a" fontSize={12} />
                  <YAxis stroke="#71717a" fontSize={12} domain={[0, 100]} />
                  <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: '#fff' }} />
                  <Line type="monotone" dataKey="rate" stroke="#60a5fa" strokeWidth={2} dot={{ r: 4 }} name="准点率" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card 
            title={<span style={{ color: '#e4e4e7' }}>🎯 综合评分雷达图</span>} 
            className="glass-card" 
            bordered={false}
            size="small"
          >
            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={generateRadarData()}>
                  <PolarGrid stroke="rgba(255,255,255,0.1)" />
                  <PolarAngleAxis dataKey="dimension" tick={{ fill: '#a1a1aa', fontSize: 12 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: '#71717a', fontSize: 10 }} />
                  <Radar 
                    name="综合评分" 
                    dataKey="value" 
                    stroke="#7c3aed" 
                    fill="#7c3aed" 
                    fillOpacity={0.3}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}

export default ReportPage;
