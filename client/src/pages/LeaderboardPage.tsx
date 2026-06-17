import { useState, useEffect } from 'react';
import { Row, Col, Card, Tabs, List, Tag, Avatar, Statistic, Badge } from 'antd';
import { 
  TrophyOutlined, 
  CrownOutlined,
  CarOutlined,
  SmileOutlined,
  TeamOutlined,
  FireOutlined,
} from '@ant-design/icons';
import { useGameStore } from '../store';
import { api } from '../api';
import { LeaderboardEntry } from '../types';

function LeaderboardPage() {
  const { player } = useGameStore();
  const [activeTab, setActiveTab] = useState('capacity');
  const [leaderboardData, setLeaderboardData] = useState<{
    capacity: LeaderboardEntry[];
    satisfaction: LeaderboardEntry[];
    contribution: LeaderboardEntry[];
  }>({ capacity: [], satisfaction: [], contribution: [] });

  useEffect(() => {
    loadLeaderboards();
  }, []);

  const loadLeaderboards = async () => {
    try {
      const [capacity, satisfaction, contribution] = await Promise.all([
        api.getLeaderboard('capacity'),
        api.getLeaderboard('satisfaction'),
        api.getLeaderboard('contribution'),
      ]);
      setLeaderboardData({ capacity, satisfaction, contribution });
    } catch (error) {
      console.error(error);
    }
  };

  const getCurrentData = (): LeaderboardEntry[] => {
    switch (activeTab) {
      case 'capacity': return leaderboardData.capacity;
      case 'satisfaction': return leaderboardData.satisfaction;
      case 'contribution': return leaderboardData.contribution;
      default: return [];
    }
  };

  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 1: return { background: 'linear-gradient(135deg, #fbbf24, #f59e0b)', icon: '🥇' };
      case 2: return { background: 'linear-gradient(135deg, #d1d5db, #9ca3af)', icon: '🥈' };
      case 3: return { background: 'linear-gradient(135deg, #f59e0b, #d97706)', icon: '🥉' };
      default: return { background: 'rgba(255,255,255,0.05)', icon: `#${rank}` };
    }
  };

  const getScoreLabel = () => {
    switch (activeTab) {
      case 'capacity': return '总运力';
      case 'satisfaction': return '满意度';
      case 'contribution': return '公会贡献';
      default: return '';
    }
  };

  const getScoreValue = (entry: LeaderboardEntry) => {
    switch (activeTab) {
      case 'capacity': return entry.totalCapacity;
      case 'satisfaction': return entry.satisfaction;
      case 'contribution': return entry.guildContribution;
      default: return 0;
    }
  };

  const top3 = getCurrentData().slice(0, 3);
  const rest = getCurrentData().slice(3);

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ color: '#fff', marginBottom: 4 }}>全服排行榜</h2>
        <p style={{ color: '#71717a', margin: 0 }}>
          争夺最强交通帝国称号
        </p>
      </div>

      <Card className="glass-card" bordered={false}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          centered
          items={[
            {
              key: 'capacity',
              label: (
                <span>
                  <CarOutlined style={{ marginRight: 6 }} />
                  总运力排行
                </span>
              ),
            },
            {
              key: 'satisfaction',
              label: (
                <span>
                  <SmileOutlined style={{ marginRight: 6 }} />
                  满意度排行
                </span>
              ),
            },
            {
              key: 'contribution',
              label: (
                <span>
                  <TeamOutlined style={{ marginRight: 6 }} />
                  公会贡献排行
                </span>
              ),
            },
          ]}
        />

        {top3.length > 0 && (
          <Row gutter={[16, 16]} style={{ marginBottom: 24, padding: '0 16px' }}>
            {top3.map((entry, index) => {
              const rankInfo = getRankStyle(entry.rank);
              const displayOrder = [1, 0, 2];
              const item = top3[displayOrder[index]];
              if (!item) return null;
              const rInfo = getRankStyle(item.rank);

              return (
                <Col xs={8} key={item.playerId}>
                  <div style={{
                    textAlign: 'center',
                    padding: '24px 16px',
                    background: item.rank === 1 
                      ? 'linear-gradient(180deg, rgba(251, 191, 36, 0.15) 0%, rgba(251, 191, 36, 0.05) 100%)' 
                      : 'rgba(255,255,255,0.03)',
                    borderRadius: 12,
                    border: item.rank === 1 ? '1px solid rgba(251, 191, 36, 0.3)' : '1px solid rgba(255,255,255,0.05)',
                  }}>
                    <div style={{ fontSize: 40, marginBottom: 8 }}>{rInfo.icon}</div>
                    <Avatar 
                      size={item.rank === 1 ? 56 : 44} 
                      style={{ 
                        background: rInfo.background,
                        marginBottom: 8,
                      }}
                    >
                      {item.playerName.charAt(0)}
                    </Avatar>
                    <div style={{ color: '#fff', fontWeight: 500, marginBottom: 2 }}>
                      {item.playerName}
                    </div>
                    <div style={{ color: '#71717a', fontSize: 12, marginBottom: 8 }}>
                      {item.companyName}
                    </div>
                    <div style={{ 
                      color: item.rank === 1 ? '#fbbf24' : item.rank === 2 ? '#d1d5db' : '#f59e0b',
                      fontSize: 20,
                      fontWeight: 700,
                    }}>
                      {getScoreValue(item).toLocaleString()}
                    </div>
                    <div style={{ color: '#71717a', fontSize: 11 }}>
                      {getScoreLabel()}
                    </div>
                  </div>
                </Col>
              );
            })}
          </Row>
        )}

        <List
          dataSource={rest}
          renderItem={entry => (
            <List.Item style={{ 
              borderBottom: '1px solid rgba(255,255,255,0.05)',
              padding: '12px 16px',
            }}>
              <List.Item.Meta
                avatar={
                  <div style={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    background: 'rgba(255,255,255,0.05)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#71717a',
                    fontWeight: 500,
                  }}>
                    {entry.rank}
                  </div>
                }
                title={
                  <span style={{ color: '#e4e4e7' }}>
                    {entry.playerName}
                    {player?.id === entry.playerId && (
                      <Tag color="purple" style={{ marginLeft: 8, fontSize: 10 }}>我</Tag>
                    )}
                  </span>
                }
                description={
                  <span style={{ color: '#71717a', fontSize: 12 }}>
                    {entry.companyName}
                  </span>
                }
              />
              <div style={{ textAlign: 'right' }}>
                <div style={{ color: '#e4e4e7', fontWeight: 500 }}>
                  {getScoreValue(entry).toLocaleString()}
                </div>
                <div style={{ color: '#71717a', fontSize: 11 }}>
                  {getScoreLabel()}
                </div>
              </div>
            </List.Item>
          )}
        />

        {getCurrentData().length === 0 && (
          <div style={{ textAlign: 'center', padding: '48px 0', color: '#71717a' }}>
            <TrophyOutlined style={{ fontSize: 48, marginBottom: 16 }} />
            <p>暂无排行数据</p>
          </div>
        )}
      </Card>
    </div>
  );
}

export default LeaderboardPage;
