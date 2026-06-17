import { useState, useEffect } from 'react';
import { Row, Col, Card, Button, Tag, List, Input, InputNumber, message, Divider, Statistic, Progress } from 'antd';
import { 
  TeamOutlined, 
  PlusOutlined, 
  CrownOutlined,
  TrophyOutlined,
  BuildOutlined,
  ThunderboltOutlined,
  RocketOutlined,
} from '@ant-design/icons';
import { useGameStore } from '../store';
import { api } from '../api';
import { Guild } from '../types';

function GuildPage() {
  const { player } = useGameStore();
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [myGuild, setMyGuild] = useState<Guild | null>(null);
  const [createName, setCreateName] = useState('');
  const [contributeGold, setContributeGold] = useState(0);
  const [contributeMats, setContributeMats] = useState<Record<string, number>>({});

  useEffect(() => {
    loadGuilds();
  }, [player?.id]);

  const loadGuilds = async () => {
    try {
      const data = await api.getGuilds();
      setGuilds(data);
    } catch (error) {
      console.error(error);
    }

    if (player?.guildId) {
      try {
        const guild = await api.getGuild(player.guildId);
        setMyGuild(guild);
      } catch (error) {
        console.error(error);
      }
    }
  };

  const handleCreateGuild = async () => {
    if (!player) return;
    if (!createName.trim()) {
      message.error('请输入公会名称');
      return;
    }

    try {
      const result = await api.createGuild(player.id, createName);
      message.success(result.message);
      setCreateName('');
      loadGuilds();
    } catch (error: any) {
      message.error(error.message || '创建失败');
    }
  };

  const handleJoinGuild = async (guildId: string) => {
    if (!player) return;

    try {
      const result = await api.joinGuild(guildId, player.id);
      message.success(result.message);
      loadGuilds();
    } catch (error: any) {
      message.error(error.message || '加入失败');
    }
  };

  const handleLeaveGuild = async () => {
    if (!player) return;

    try {
      const result = await api.leaveGuild(player.id);
      message.success(result.message);
      setMyGuild(null);
      loadGuilds();
    } catch (error: any) {
      message.error(error.message || '退出失败');
    }
  };

  const handleContribute = async () => {
    if (!player) return;

    try {
      const result = await api.contributeGuild(player.id, contributeMats, contributeGold);
      message.success(result.message);
      setContributeGold(0);
      setContributeMats({});
      loadGuilds();
    } catch (error: any) {
      message.error(error.message || '贡献失败');
    }
  };

  const handleUpgradeHub = async () => {
    if (!myGuild) return;

    try {
      const result = await api.upgradeHub(myGuild.id);
      message.success(result.message);
      loadGuilds();
    } catch (error: any) {
      message.error(error.message || '升级失败');
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ color: '#fff', marginBottom: 4 }}>公会系统</h2>
        <p style={{ color: '#71717a', margin: 0 }}>
          联合其他玩家建造中央换乘枢纽，共同提升实力
        </p>
      </div>

      {myGuild ? (
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={16}>
            <Card className="glass-card" bordered={false}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 56,
                    height: 56,
                    borderRadius: 14,
                    background: 'linear-gradient(135deg, #7c3aed, #ec4899)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 28,
                  }}>
                    🏰
                  </div>
                  <div>
                    <h2 style={{ color: '#fff', margin: 0 }}>{myGuild.name}</h2>
                    <div style={{ color: '#71717a', fontSize: 12 }}>
                      等级 {myGuild.level} · {myGuild.members.length} 名成员 · 总贡献 {myGuild.totalContribution}
                    </div>
                  </div>
                </div>
                <Button danger size="small" onClick={handleLeaveGuild}>
                  退出公会
                </Button>
              </div>

              <Row gutter={16} style={{ marginBottom: 20 }}>
                <Col span={8}>
                  <Statistic
                    title={<span style={{ color: '#a1a1aa' }}>换乘枢纽</span>}
                    value={myGuild.hubLevel}
                    suffix="/ 4 级"
                    valueStyle={{ color: '#60a5fa', fontSize: 22 }}
                  />
                  <Progress 
                    percent={(myGuild.hubLevel / 4) * 100} 
                    showInfo={false} 
                    strokeColor="#60a5fa"
                    size="small"
                  />
                </Col>
                <Col span={8}>
                  <Statistic
                    title={<span style={{ color: '#a1a1aa' }}>公会金币</span>}
                    value={myGuild.gold}
                    valueStyle={{ color: '#fbbf24', fontSize: 22 }}
                  />
                </Col>
                <Col span={8}>
                  <Statistic
                    title={<span style={{ color: '#a1a1aa' }}>调度效率加成</span>}
                    value={myGuild.buffs.dispatchEfficiency}
                    suffix="%"
                    valueStyle={{ color: '#34d399', fontSize: 22 }}
                  />
                </Col>
              </Row>

              <Divider style={{ borderColor: 'rgba(255,255,255,0.06)' }} />

              <h4 style={{ color: '#e4e4e7', marginBottom: 12 }}>公会增益</h4>
              <Row gutter={16} style={{ marginBottom: 20 }}>
                <Col span={8}>
                  <div style={{ 
                    padding: '12px 16px',
                    background: 'rgba(34, 211, 238, 0.08)',
                    borderRadius: 8,
                    textAlign: 'center',
                  }}>
                    <ThunderboltOutlined style={{ fontSize: 20, color: '#22d3ee' }} />
                    <div style={{ color: '#22d3ee', fontWeight: 700, marginTop: 4 }}>
                      +{myGuild.buffs.dispatchEfficiency}%
                    </div>
                    <div style={{ color: '#71717a', fontSize: 11 }}>调度效率</div>
                  </div>
                </Col>
                <Col span={8}>
                  <div style={{ 
                    padding: '12px 16px',
                    background: 'rgba(52, 211, 153, 0.08)',
                    borderRadius: 8,
                    textAlign: 'center',
                  }}>
                    <RocketOutlined style={{ fontSize: 20, color: '#34d399' }} />
                    <div style={{ color: '#34d399', fontWeight: 700, marginTop: 4 }}>
                      +{myGuild.buffs.energyBonus}%
                    </div>
                    <div style={{ color: '#71717a', fontSize: 11 }}>能量上限</div>
                  </div>
                </Col>
                <Col span={8}>
                  <div style={{ 
                    padding: '12px 16px',
                    background: 'rgba(251, 191, 36, 0.08)',
                    borderRadius: 8,
                    textAlign: 'center',
                  }}>
                    <TrophyOutlined style={{ fontSize: 20, color: '#fbbf24' }} />
                    <div style={{ color: '#fbbf24', fontWeight: 700, marginTop: 4 }}>
                      +{myGuild.buffs.revenueBonus}%
                    </div>
                    <div style={{ color: '#71717a', fontSize: 11 }}>收入加成</div>
                  </div>
                </Col>
              </Row>

              <h4 style={{ color: '#e4e4e7', marginBottom: 12 }}>材料储备</h4>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
                {Object.entries(myGuild.materials).map(([key, value]) => (
                  <Tag key={key} style={{ 
                    background: 'rgba(59, 130, 246, 0.1)', 
                    borderColor: 'rgba(59, 130, 246, 0.3)',
                    color: '#60a5fa',
                  }}>
                    {key === 'wood' ? '🪵 木材' : key === 'stone' ? '🪨 石材' : key === 'crystal' ? '💎 水晶' : '🔮 魔力核心'}: {value}
                  </Tag>
                ))}
                {Object.keys(myGuild.materials).length === 0 && (
                  <span style={{ color: '#71717a', fontSize: 12 }}>暂无材料</span>
                )}
              </div>

              <Divider style={{ borderColor: 'rgba(255,255,255,0.06)' }} />

              <Row gutter={16}>
                <Col span={12}>
                  <Card size="small" style={{ background: 'rgba(255,255,255,0.03)', border: 'none' }}>
                    <h5 style={{ color: '#e4e4e7', marginBottom: 12 }}>贡献资源</h5>
                    <div style={{ marginBottom: 8 }}>
                      <div style={{ color: '#a1a1aa', fontSize: 12, marginBottom: 4 }}>贡献金币</div>
                      <InputNumber
                        min={0}
                        value={contributeGold}
                        onChange={v => setContributeGold(v || 0)}
                        style={{ width: '100%' }}
                        addonAfter="金币"
                      />
                    </div>
                    <Button type="primary" block onClick={handleContribute} style={{ marginTop: 8 }}>
                      确认贡献
                    </Button>
                  </Card>
                </Col>
                <Col span={12}>
                  <Card size="small" style={{ background: 'rgba(255,255,255,0.03)', border: 'none' }}>
                    <h5 style={{ color: '#e4e4e7', marginBottom: 12 }}>升级换乘枢纽</h5>
                    <p style={{ color: '#71717a', fontSize: 12, marginBottom: 8 }}>
                      当前等级: {myGuild.hubLevel}/4，升级需要消耗材料和金币
                    </p>
                    <Button 
                      type="primary" 
                      block 
                      icon={<BuildOutlined />}
                      onClick={handleUpgradeHub}
                      disabled={myGuild.hubLevel >= 4}
                    >
                      {myGuild.hubLevel >= 4 ? '已达最高等级' : '升级枢纽'}
                    </Button>
                  </Card>
                </Col>
              </Row>

              <Divider style={{ borderColor: 'rgba(255,255,255,0.06)' }} />

              <h4 style={{ color: '#e4e4e7', marginBottom: 12 }}>公会成员 ({myGuild.members.length})</h4>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {myGuild.members.map((memberId, index) => (
                  <Tag key={memberId} style={{ 
                    background: 'rgba(124, 58, 237, 0.1)',
                    borderColor: 'rgba(124, 58, 237, 0.3)',
                    color: '#a78bfa',
                  }}>
                    {index === 0 && <CrownOutlined style={{ marginRight: 4, color: '#fbbf24' }} />}
                    玩家 {memberId.slice(0, 6)}...
                  </Tag>
                ))}
              </div>
            </Card>
          </Col>

          <Col xs={24} lg={8}>
            <Card title={<span style={{ color: '#e4e4e7' }}>所有公会</span>} className="glass-card" bordered={false} size="small">
              <List
                size="small"
                dataSource={guilds.filter(g => g.id !== myGuild.id)}
                renderItem={guild => (
                  <List.Item style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <List.Item.Meta
                      avatar={<span style={{ fontSize: 24 }}>🏰</span>}
                      title={<span style={{ color: '#e4e4e7', fontSize: 13 }}>{guild.name}</span>}
                      description={
                        <span style={{ color: '#71717a', fontSize: 11 }}>
                          {guild.members.length} 成员 · 等级 {guild.level} · 贡献 {guild.totalContribution}
                        </span>
                      }
                    />
                  </List.Item>
                )}
              />
            </Card>
          </Col>
        </Row>
      ) : (
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={12}>
            <Card className="glass-card" bordered={false}>
              <h3 style={{ color: '#e4e4e7', marginBottom: 16 }}>创建公会</h3>
              <p style={{ color: '#71717a', fontSize: 13, marginBottom: 16 }}>
                创建公会需要 10,000 金币。作为会长，你可以邀请其他玩家加入，共同建设换乘枢纽。
              </p>
              <div style={{ display: 'flex', gap: 8 }}>
                <Input
                  placeholder="输入公会名称"
                  value={createName}
                  onChange={e => setCreateName(e.target.value)}
                  style={{ flex: 1 }}
                />
                <Button type="primary" icon={<PlusOutlined />} onClick={handleCreateGuild}>
                  创建
                </Button>
              </div>
            </Card>
          </Col>

          <Col xs={24} lg={12}>
            <Card title={<span style={{ color: '#e4e4e7' }}>加入公会</span>} className="glass-card" bordered={false}>
              {guilds.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px 0', color: '#71717a' }}>
                  暂无可用公会
                </div>
              ) : (
                <List
                  size="small"
                  dataSource={guilds}
                  renderItem={guild => (
                    <List.Item
                      style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}
                      actions={[
                        <Button type="primary" size="small" onClick={() => handleJoinGuild(guild.id)}>
                          加入
                        </Button>
                      ]}
                    >
                      <List.Item.Meta
                        avatar={<span style={{ fontSize: 24 }}>🏰</span>}
                        title={<span style={{ color: '#e4e4e7' }}>{guild.name}</span>}
                        description={
                          <span style={{ color: '#71717a', fontSize: 12 }}>
                            {guild.members.length} 成员 · 等级 {guild.level}
                          </span>
                        }
                      />
                    </List.Item>
                  )}
                />
              )}
            </Card>
          </Col>
        </Row>
      )}
    </div>
  );
}

export default GuildPage;
