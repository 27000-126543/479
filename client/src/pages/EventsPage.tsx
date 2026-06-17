import { useState, useEffect } from 'react';
import { Row, Col, Card, Button, Tag, List, Badge, Progress, message, Empty, Divider, Tooltip } from 'antd';
import { 
  AlertOutlined, 
  CheckCircleOutlined, 
  CloseCircleOutlined,
  ThunderboltOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  ToolOutlined,
  UserOutlined,
  FireOutlined,
  DollarOutlined,
} from '@ant-design/icons';
import { useGameStore } from '../store';
import { api } from '../api';
import { GameEvent, EventOption } from '../types';

function EventsPage() {
  const { player, events } = useGameStore();
  const [history, setHistory] = useState<GameEvent[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [handling, setHandling] = useState<string | null>(null);

  useEffect(() => {
    if (player) {
      api.getEventHistory(player.id).then(setHistory).catch(console.error);
    }
  }, [player?.id]);

  const handleEvent = async (eventId: string, optionId: string) => {
    if (!player) return;

    setHandling(eventId);
    try {
      const result = await api.handleEvent(player.id, eventId, optionId);
      if (result.success) {
        message.success(result.message);
      } else {
        message.error(result.message);
      }
      const updatedHistory = await api.getEventHistory(player.id);
      setHistory(updatedHistory);
    } catch (error: any) {
      message.error(error.message || '处理失败');
    } finally {
      setHandling(null);
    }
  };

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'vehicle_breakdown': return <ToolOutlined />;
      case 'passenger_dispute': return <UserOutlined />;
      case 'magic_tide': return <FireOutlined />;
      case 'route_obstacle': return <ExclamationCircleOutlined />;
      case 'energy_shortage': return <ThunderboltOutlined />;
      default: return <AlertOutlined />;
    }
  };

  const getEventTypeName = (type: string) => {
    const names: Record<string, string> = {
      vehicle_breakdown: '车辆故障',
      passenger_dispute: '乘客纠纷',
      magic_tide: '魔力潮汐',
      route_obstacle: '线路障碍',
      energy_shortage: '能量短缺',
    };
    return names[type] || '未知事件';
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'low': return '#22c55e';
      case 'medium': return '#f59e0b';
      case 'high': return '#ef4444';
      case 'critical': return '#dc2626';
      default: return '#71717a';
    }
  };

  const getSeverityName = (severity: string) => {
    const names: Record<string, string> = {
      low: '低',
      medium: '中',
      high: '高',
      critical: '紧急',
    };
    return names[severity] || '未知';
  };

  const getStatusTag = (status: string) => {
    switch (status) {
      case 'pending': return <Tag color="gold">待处理</Tag>;
      case 'resolved': return <Tag color="green">已解决</Tag>;
      case 'failed': return <Tag color="red">已超时</Tag>;
      default: return <Tag>{status}</Tag>;
    }
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  const pendingEvents = events.filter(e => e.status === 'pending');
  const resolvedEvents = history.filter(e => e.status !== 'pending');

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ color: '#fff', marginBottom: 4 }}>事件中心</h2>
          <p style={{ color: '#71717a', margin: 0 }}>
            处理突发事件，维护公司运营
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button 
            type={!showHistory ? 'primary' : 'default'}
            onClick={() => setShowHistory(false)}
          >
            <Badge count={pendingEvents.length} size="small" offset={[4, 0]}>
              待处理
            </Badge>
          </Button>
          <Button 
            type={showHistory ? 'primary' : 'default'}
            onClick={() => setShowHistory(true)}
          >
            历史记录
          </Button>
        </div>
      </div>

      {!showHistory ? (
        pendingEvents.length === 0 ? (
          <Card className="glass-card" bordered={false} style={{ textAlign: 'center', padding: '48px 0' }}>
            <CheckCircleOutlined style={{ fontSize: 48, color: '#34d399', marginBottom: 16 }} />
            <h3 style={{ color: '#e4e4e7' }}>一切正常</h3>
            <p style={{ color: '#71717a' }}>当前没有待处理的事件</p>
          </Card>
        ) : (
          <Row gutter={[16, 16]}>
            {pendingEvents.map(event => (
              <Col xs={24} lg={12} key={event.id}>
                <Card 
                  className="glass-card" 
                  bordered={false}
                  size="small"
                  style={{ borderLeft: `4px solid ${getSeverityColor(event.severity)}` }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{
                        width: 40,
                        height: 40,
                        borderRadius: 10,
                        background: `${getSeverityColor(event.severity)}22`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: getSeverityColor(event.severity),
                        fontSize: 20,
                      }}>
                        {getEventIcon(event.type)}
                      </div>
                      <div>
                        <div style={{ color: '#fff', fontWeight: 500 }}>{event.title}</div>
                        <div style={{ color: '#71717a', fontSize: 12 }}>
                          {getEventTypeName(event.type)} · 
                          <span style={{ color: getSeverityColor(event.severity), marginLeft: 4 }}>
                            危险度: {getSeverityName(event.severity)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#71717a', fontSize: 12 }}>
                      <ClockCircleOutlined />
                      {formatTime(event.createdAt)}
                    </div>
                  </div>

                  <p style={{ color: '#a1a1aa', fontSize: 13, marginBottom: 16 }}>
                    {event.description}
                  </p>

                  <div style={{ color: '#a1a1aa', fontSize: 12, marginBottom: 12 }}>选择处理方案：</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {event.options.map(option => (
                      <div
                        key={option.id}
                        style={{
                          padding: '12px 14px',
                          background: 'rgba(255,255,255,0.03)',
                          border: '1px solid rgba(255,255,255,0.06)',
                          borderRadius: 8,
                          cursor: handling ? 'not-allowed' : 'pointer',
                          opacity: handling && handling !== event.id ? 0.5 : 1,
                          transition: 'all 0.2s',
                        }}
                        onClick={() => {
                          if (!handling) handleEvent(event.id, option.id);
                        }}
                        onMouseEnter={e => {
                          if (!handling) (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(124, 58, 237, 0.4)';
                        }}
                        onMouseLeave={e => {
                          (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(255,255,255,0.06)';
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <span style={{ color: '#e4e4e7', fontSize: 13, fontWeight: 500 }}>{option.text}</span>
                          <Tooltip title="成功率">
                            <Tag color={option.successRate >= 0.8 ? 'green' : option.successRate >= 0.5 ? 'gold' : 'red'}>
                              {(option.successRate * 100).toFixed(0)}%
                            </Tag>
                          </Tooltip>
                        </div>
                        <div style={{ display: 'flex', gap: 12, fontSize: 11, color: '#71717a' }}>
                          {option.cost?.gold && (
                            <span><DollarOutlined /> 花费 {option.cost.gold} 金</span>
                          )}
                          {option.successReward.gold && (
                            <span style={{ color: '#34d399' }}>成功: +{option.successReward.gold}金</span>
                          )}
                          {option.successReward.satisfaction && (
                            <span style={{ color: '#22d3ee' }}>满意+{option.successReward.satisfaction}</span>
                          )}
                          {option.failurePenalty.satisfaction && (
                            <span style={{ color: '#f87171' }}>失败: 满{option.failurePenalty.satisfaction}</span>
                          )}
                          {option.failurePenalty.reputation && (
                            <span style={{ color: '#f87171' }}>声{option.failurePenalty.reputation}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
        )
      ) : (
        <Card className="glass-card" bordered={false}>
          {resolvedEvents.length === 0 ? (
            <Empty description="暂无历史事件" />
          ) : (
            <List
              dataSource={resolvedEvents}
              renderItem={event => (
                <List.Item style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <List.Item.Meta
                    avatar={
                      <div style={{
                        width: 36,
                        height: 36,
                        borderRadius: 8,
                        background: `${getSeverityColor(event.severity)}22`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: getSeverityColor(event.severity),
                      }}>
                        {getEventIcon(event.type)}
                      </div>
                    }
                    title={
                      <span style={{ color: '#e4e4e7' }}>
                        {event.title} {getStatusTag(event.status)}
                      </span>
                    }
                    description={
                      <span style={{ color: '#71717a', fontSize: 12 }}>
                        {getEventTypeName(event.type)} · {formatTime(event.createdAt)}
                        {event.resolvedAt && ` · 处理于 ${formatTime(event.resolvedAt)}`}
                      </span>
                    }
                  />
                </List.Item>
              )}
            />
          )}
        </Card>
      )}
    </div>
  );
}

export default EventsPage;
