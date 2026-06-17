import { useState, useEffect } from 'react';
import { Row, Col, Card, Button, Tag, List, Input, InputNumber, message, Divider, Statistic, Progress, Select, Timeline, Empty } from 'antd';
import { 
  TeamOutlined, 
  PlusOutlined, 
  CrownOutlined,
  TrophyOutlined,
  BuildOutlined,
  ThunderboltOutlined,
  RocketOutlined,
  HistoryOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { useGameStore } from '../store';
import { api } from '../api';
import { Guild } from '../types';

const { Option } = Select;

const MATERIAL_OPTIONS = [
  { key: 'wood', name: '木材', icon: '🪵' },
  { key: 'stone', name: '石材', icon: '🪨' },
  { key: 'crystal', name: '水晶', icon: '💎' },
  { key: 'magic_core', name: '魔力核心', icon: '🔮' },
];

const formatTime = (timestamp: number) => {
  const date = new Date(timestamp);
  const h = date.getHours().toString().padStart(2, '0');
  const m = date.getMinutes().toString().padStart(2, '0');
  const s = date.getSeconds().toString().padStart(2, '0');
  const mo = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${mo}-${d} ${h}:${m}:${s}`;
};

function GuildPage() {
  const { player, refreshPlayerData } = useGameStore();
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [myGuild, setMyGuild] = useState<Guild | null>(null);
  const [createName, setCreateName] = useState('');
  const [contributeGold, setContributeGold] = useState(0);
  const [contributeMats, setContributeMats] = useState<Record<string, number>>({
    wood: 0, stone: 0, crystal: 0, magic_core: 0,
  });
  const [upgradeProgress, setUpgradeProgress] = useState<any>(null);
  const [loadingProgress, setLoadingProgress] = useState(false);
  const [guildLogs, setGuildLogs] = useState<any[]>([]);

  useEffect(() => {
    loadGuilds();
  }, [player?.id]);

  useEffect(() => {
    if (myGuild?.id) {
      loadUpgradeProgress(myGuild.id);
      loadGuildLogs(myGuild.id);
    }
  }, [myGuild?.id]);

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
    } else {
      setMyGuild(null);
    }
  };

  const loadUpgradeProgress = async (guildId: string) => {
    setLoadingProgress(true);
    try {
      const progress = await api.getGuildUpgradeProgress(guildId);
      setUpgradeProgress(progress);
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingProgress(false);
    }
  };

  const loadGuildLogs = async (guildId: string) => {
    try {
      const logs = await api.getGuildLogs(guildId, 20);
      setGuildLogs(logs);
    } catch (error) {
      console.error(error);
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
      setUpgradeProgress(null);
      loadGuilds();
    } catch (error: any) {
      message.error(error.message || '退出失败');
    }
  };

  const handleContribute = async () => {
    if (!player) return;

    const totalMats = Object.values(contributeMats).reduce((s, n) => s + n, 0);
    if (totalMats <= 0 && contributeGold <= 0) {
      message.error('请至少贡献一种资源');
      return;
    }

    try {
      const result = await api.contributeGuild(player.id, contributeMats, contributeGold);
      message.success(result.message);

      const matParts: string[] = [];
      for (const [key, amt] of Object.entries(contributeMats)) {
        if (amt > 0) {
          const opt = MATERIAL_OPTIONS.find(m => m.key === key);
          matParts.push(`${opt?.icon || '📦'}${opt?.name || key} x${amt}`);
        }
      }
      if (contributeGold > 0) {
        matParts.push(`💰金币 ${contributeGold.toLocaleString()}`);
      }
      const fakeContribution = Math.floor((totalMats * 10 + contributeGold) / 10);

      const fakeLog = {
        id: `local_${Date.now()}`,
        playerId: player.id,
        playerName: player.name,
        type: 'contribute',
        content: `贡献了 ${matParts.join('、')}，获得 ${fakeContribution} 贡献值`,
        materials: { ...contributeMats },
        gold: contributeGold,
        contribution: fakeContribution,
        createdAt: Date.now(),
      };
      setGuildLogs(prev => [fakeLog, ...prev]);

      setContributeGold(0);
      setContributeMats({ wood: 0, stone: 0, crystal: 0, magic_core: 0 });
      await Promise.all([
        refreshPlayerData(player.id),
        loadGuilds(),
        myGuild && loadUpgradeProgress(myGuild.id),
        myGuild && loadGuildLogs(myGuild.id),
      ]);
    } catch (error: any) {
      message.error(error.message || '贡献失败');
    }
  };

  const handleUpgradeHub = async () => {
    if (!myGuild || !player) return;

    try {
      const result = await api.upgradeHub(myGuild.id, player.id);
      message.success(result.message);
      await Promise.all([
        loadGuilds(), 
        loadUpgradeProgress(myGuild.id),
        loadGuildLogs(myGuild.id),
      ]);
    } catch (error: any) {
      message.error(error.message || '升级失败');
    }
  };

  const canUpgrade = () => {
    if (!upgradeProgress || upgradeProgress.isMaxLevel) return false;
    if (upgradeProgress.goldProgress.percent < 100) return false;
    return Object.values(upgradeProgress.materialProgress || {}).every((m: any) => m.percent >= 100);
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

              {upgradeProgress && !upgradeProgress.isMaxLevel && (
                <div style={{
                  padding: '16px 20px',
                  background: 'rgba(124, 58, 237, 0.08)',
                  borderRadius: 12,
                  marginBottom: 20,
                  border: '1px solid rgba(124, 58, 237, 0.2)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <div>
                      <span style={{ color: '#a78bfa', fontSize: 14, fontWeight: 600 }}>
                        🔧 升级换乘枢纽: Lv.{upgradeProgress.currentLevel} → Lv.{upgradeProgress.nextLevel}
                      </span>
                    </div>
                    <span style={{ color: '#a78bfa', fontSize: 12 }}>
                      整体进度: {upgradeProgress.overallPercent}%
                    </span>
                  </div>
                  <Progress 
                    percent={upgradeProgress.overallPercent} 
                    showInfo={false}
                    strokeColor={{ from: '#7c3aed', to: '#ec4899' }}
                    style={{ marginBottom: 14 }}
                  />
                  
                  <Row gutter={[12, 12]}>
                    {Object.entries(upgradeProgress.materialProgress || {}).map(([key, mat]: [string, any]) => (
                      <Col xs={12} sm={6} key={key}>
                        <div style={{ marginBottom: 4 }}>
                          <span style={{ color: '#e4e4e7', fontSize: 12 }}>
                            {mat.icon} {mat.name}
                          </span>
                          <span style={{ color: mat.percent >= 100 ? '#34d399' : '#fbbf24', fontSize: 11, float: 'right' }}>
                            {mat.current} / {mat.required}
                          </span>
                        </div>
                        <Progress 
                          percent={mat.percent} 
                          size="small"
                          showInfo={false}
                          strokeColor={mat.percent >= 100 ? '#34d399' : '#fbbf24'}
                        />
                      </Col>
                    ))}
                    <Col xs={12} sm={6}>
                      <div style={{ marginBottom: 4 }}>
                        <span style={{ color: '#e4e4e7', fontSize: 12 }}>
                          💰 公会金币
                        </span>
                        <span style={{ 
                          color: upgradeProgress.goldProgress.percent >= 100 ? '#34d399' : '#fbbf24', 
                          fontSize: 11, 
                          float: 'right' 
                        }}>
                          {upgradeProgress.goldProgress.current.toLocaleString()} / {upgradeProgress.goldProgress.required.toLocaleString()}
                        </span>
                      </div>
                      <Progress 
                        percent={upgradeProgress.goldProgress.percent} 
                        size="small"
                        showInfo={false}
                        strokeColor={upgradeProgress.goldProgress.percent >= 100 ? '#34d399' : '#fbbf24'}
                      />
                    </Col>
                  </Row>

                  {upgradeProgress.nextCost?.buffs && (
                    <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid rgba(124, 58, 237, 0.15)' }}>
                      <span style={{ color: '#71717a', fontSize: 11 }}>升级后增益：</span>
                      <span style={{ color: '#34d399', fontSize: 11, marginLeft: 8 }}>
                        ⚡调度 +{upgradeProgress.nextCost.buffs.dispatchEfficiency}%　
                        🔋能量 +{upgradeProgress.nextCost.buffs.energyBonus}%　
                        💰收入 +{upgradeProgress.nextCost.buffs.revenueBonus}%
                      </span>
                    </div>
                  )}
                </div>
              )}

              {upgradeProgress?.isMaxLevel && (
                <div style={{
                  padding: '16px 20px',
                  background: 'rgba(52, 211, 153, 0.08)',
                  borderRadius: 12,
                  marginBottom: 20,
                  border: '1px solid rgba(52, 211, 153, 0.2)',
                  textAlign: 'center',
                }}>
                  <span style={{ fontSize: 20, marginRight: 8 }}>🏆</span>
                  <span style={{ color: '#34d399', fontSize: 15, fontWeight: 600 }}>
                    换乘枢纽已达最高等级 Lv.{upgradeProgress.currentLevel}！
                  </span>
                </div>
              )}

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
                {MATERIAL_OPTIONS.map(m => {
                  const value = myGuild.materials[m.key] || 0;
                  const required = upgradeProgress?.materialProgress?.[m.key];
                  return (
                    <Tag key={m.key} style={{ 
                      background: required && value >= required ? 'rgba(52, 211, 153, 0.1)' : 'rgba(59, 130, 246, 0.1)', 
                      borderColor: required && value >= required ? 'rgba(52, 211, 153, 0.3)' : 'rgba(59, 130, 246, 0.3)',
                      color: required && value >= required ? '#34d399' : '#60a5fa',
                      padding: '4px 10px',
                    }}>
                      {m.icon} {m.name}: {value.toLocaleString()}
                      {required && (
                        <span style={{ color: '#71717a', marginLeft: 4 }}>
                          / {required.required.toLocaleString()}
                        </span>
                      )}
                    </Tag>
                  );
                })}
              </div>

              <Divider style={{ borderColor: 'rgba(255,255,255,0.06)' }} />

              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Card size="small" style={{ background: 'rgba(255,255,255,0.03)', border: 'none' }}>
                    <h5 style={{ color: '#e4e4e7', marginBottom: 14 }}>📦 贡献资源</h5>
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ color: '#a1a1aa', fontSize: 12, marginBottom: 4 }}>选择材料</div>
                      <Row gutter={[8, 8]} style={{ marginBottom: 10 }}>
                        {MATERIAL_OPTIONS.map(m => (
                          <Col xs={12} key={m.key}>
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              background: 'rgba(255,255,255,0.04)',
                              borderRadius: 6,
                              padding: '6px 8px',
                              border: '1px solid rgba(255,255,255,0.08)',
                            }}>
                              <span style={{ marginRight: 6 }}>{m.icon}</span>
                              <span style={{ color: '#a1a1aa', fontSize: 11, flex: 1 }}>{m.name}</span>
                              <InputNumber
                                size="small"
                                min={0}
                                max={99999}
                                precision={0}
                                step={1}
                                value={contributeMats[m.key]}
                                onChange={v => setContributeMats({
                                  ...contributeMats,
                                  [m.key]: Math.max(0, Math.floor(v || 0)),
                                })}
                                style={{ width: 80 }}
                              />
                            </div>
                          </Col>
                        ))}
                      </Row>
                    </div>
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ color: '#a1a1aa', fontSize: 12, marginBottom: 4 }}>贡献金币</div>
                      <InputNumber
                        min={0}
                        max={9999999}
                        precision={0}
                        step={100}
                        value={contributeGold}
                        onChange={v => setContributeGold(Math.max(0, Math.floor(v || 0)))}
                        style={{ width: '100%' }}
                        addonAfter="💰金币"
                      />
                    </div>
                    <Button type="primary" block onClick={handleContribute}>
                      确认贡献
                    </Button>
                  </Card>
                </Col>
                <Col xs={24} sm={12}>
                  <Card size="small" style={{ background: 'rgba(255,255,255,0.03)', border: 'none' }}>
                    <h5 style={{ color: '#e4e4e7', marginBottom: 14 }}>⚡ 升级换乘枢纽</h5>
                    {upgradeProgress && !upgradeProgress.isMaxLevel ? (
                      <>
                        <div style={{
                          padding: '10px 12px',
                          background: canUpgrade() ? 'rgba(52, 211, 153, 0.08)' : 'rgba(251, 191, 36, 0.08)',
                          borderRadius: 8,
                          marginBottom: 12,
                          fontSize: 12,
                        }}>
                          <div style={{ color: canUpgrade() ? '#34d399' : '#fbbf24', marginBottom: 4, fontWeight: 600 }}>
                            升级到 Lv.{upgradeProgress.nextLevel}
                          </div>
                          <div style={{ color: '#a1a1aa', lineHeight: 1.7 }}>
                            需要材料：{Object.entries(upgradeProgress.materialProgress).map(([k, m]: [string, any]) => 
                              `${m.icon}${m.current}/${m.required}`
                            ).join('　')}
                          </div>
                          <div style={{ color: '#a1a1aa', lineHeight: 1.7 }}>
                            需要金币：💰 {upgradeProgress.goldProgress.current.toLocaleString()}/{upgradeProgress.goldProgress.required.toLocaleString()}
                          </div>
                        </div>
                        <Button 
                          type="primary" 
                          block 
                          icon={<BuildOutlined />}
                          onClick={handleUpgradeHub}
                          disabled={!canUpgrade()}
                          style={{
                            background: canUpgrade() ? 'linear-gradient(135deg, #7c3aed, #ec4899)' : undefined,
                            borderColor: canUpgrade() ? 'transparent' : undefined,
                          }}
                        >
                          {canUpgrade() ? '🎉 确认升级' : upgradeProgress.overallPercent + '% 资源不足'}
                        </Button>
                      </>
                    ) : (
                      <div style={{ textAlign: 'center', padding: '20px 0' }}>
                        <div style={{ fontSize: 32, marginBottom: 8 }}>🏆</div>
                        <div style={{ color: '#34d399', fontWeight: 600 }}>
                          已达最高等级 Lv.4
                        </div>
                        <div style={{ color: '#71717a', fontSize: 12, marginTop: 4 }}>
                          换乘枢纽已全部解锁！
                        </div>
                      </div>
                    )}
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
                    玩家 {memberId.slice(0, 8)}...
                  </Tag>
                ))}
              </div>
            </Card>
          </Col>

          <Col xs={24} lg={8}>
            <Card 
              title={<span style={{ color: '#e4e4e7', fontSize: 14 }}><HistoryOutlined /> 公会动态</span>} 
              className="glass-card" 
              bordered={false} 
              size="small"
              style={{ marginBottom: 16 }}
            >
              {guildLogs.length === 0 ? (
                <Empty 
                  description="暂无动态" 
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  style={{ color: '#71717a', padding: '16px 0' }}
                />
              ) : (
                <Timeline
                  style={{ margin: 0, maxHeight: 400, overflowY: 'auto' }}
                  items={guildLogs.map(log => ({
                    color: log.type === 'upgrade_hub' ? '#fbbf24' : log.type === 'contribute' ? '#22c55e' : '#71717a',
                    dot: log.type === 'upgrade_hub' 
                      ? <RocketOutlined style={{ fontSize: 12 }} /> 
                      : log.type === 'contribute'
                        ? <PlusOutlined style={{ fontSize: 12 }} />
                        : undefined,
                    children: (
                      <div style={{ fontSize: 12, lineHeight: 1.6 }}>
                        <div style={{ color: '#e4e4e7', marginBottom: 2 }}>
                          <span style={{ color: '#a78bfa' }}>{log.playerName}</span>
                          <span style={{ color: '#71717a' }}> {log.content}</span>
                        </div>
                        {log.contribution > 0 && (
                          <div style={{ color: '#fbbf24', fontSize: 11 }}>
                            +{log.contribution} 贡献值
                          </div>
                        )}
                        <div style={{ color: '#52525b', fontSize: 10, marginTop: 2 }}>
                          {formatTime(log.createdAt)}
                        </div>
                      </div>
                    ),
                  }))}
                />
              )}
            </Card>

            <Card title={<span style={{ color: '#e4e4e7' }}>所有公会</span>} className="glass-card" bordered={false} size="small">
              <List
                size="small"
                dataSource={guilds.filter(g => g.id !== myGuild.id)}
                locale={{ emptyText: '暂无其他公会' }}
                renderItem={guild => (
                  <List.Item style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <List.Item.Meta
                      avatar={<span style={{ fontSize: 24 }}>🏰</span>}
                      title={<span style={{ color: '#e4e4e7', fontSize: 13 }}>{guild.name}</span>}
                      description={
                        <span style={{ color: '#71717a', fontSize: 11 }}>
                          {guild.members.length} 成员 · Lv.{guild.level} · 枢纽Lv.{guild.hubLevel}
                        </span>
                      }
                    />
                    <Button type="primary" size="small" onClick={() => handleJoinGuild(guild.id)}>
                      加入
                    </Button>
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
                            {guild.members.length} 成员 · Lv.{guild.level} · 贡献 {guild.totalContribution}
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
