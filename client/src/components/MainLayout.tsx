import { Layout, Menu, Avatar, Badge, Tooltip } from 'antd';
import {
  DashboardOutlined,
  CarOutlined,
  EnvironmentOutlined,
  AlertOutlined,
  ShoppingOutlined,
  TeamOutlined,
  BarChartOutlined,
  TrophyOutlined,
  ClockCircleOutlined,
  CloudOutlined,
  GoldOutlined,
  StarOutlined,
  BulbOutlined,
  LogoutOutlined,
} from '@ant-design/icons';
import { useGameStore } from '../store';
import { useSocketEvent } from '../socket';
import { useCallback } from 'react';

const { Sider, Header } = Layout;

const menuItems = [
  { key: 'dashboard', icon: <DashboardOutlined />, label: '运营总览' },
  { key: 'vehicles', icon: <CarOutlined />, label: '车辆管理' },
  { key: 'routes', icon: <EnvironmentOutlined />, label: '线路管理' },
  { key: 'events', icon: <AlertOutlined />, label: '事件中心' },
  { key: 'market', icon: <ShoppingOutlined />, label: '交易市场' },
  { key: 'guild', icon: <TeamOutlined />, label: '公会系统' },
  { key: 'report', icon: <BarChartOutlined />, label: '运营报告' },
  { key: 'leaderboard', icon: <TrophyOutlined />, label: '全服排行' },
];

interface MainLayoutProps {
  children: React.ReactNode;
  currentPage: string;
  onPageChange: (page: string) => void;
}

function MainLayout({ children, currentPage, onPageChange }: MainLayoutProps) {
  const { player, gameState, events } = useGameStore();

  const formatGameTime = (time: number) => {
    const hour = Math.floor(time / 60);
    const minute = Math.floor(time % 60);
    return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
  };

  const getWeatherIcon = (weather: string) => {
    const icons: Record<string, string> = {
      sunny: '☀️',
      cloudy: '⛅',
      rainy: '🌧️',
      stormy: '⛈️',
      magic_tide: '✨',
    };
    return icons[weather] || '🌤️';
  };

  const getWeatherName = (weather: string) => {
    const names: Record<string, string> = {
      sunny: '晴朗',
      cloudy: '多云',
      rainy: '下雨',
      stormy: '暴风雨',
      magic_tide: '魔力潮汐',
    };
    return names[weather] || '未知';
  };

  const getTimePeriodName = (period: string) => {
    const names: Record<string, string> = {
      morning_peak: '早高峰',
      daytime: '日间',
      evening_peak: '晚高峰',
      night: '夜间',
    };
    return names[period] || '未知';
  };

  const handleLogout = () => {
    localStorage.removeItem('playerId');
    localStorage.removeItem('playerName');
    window.location.reload();
  };

  return (
    <Layout style={{ minHeight: '100vh', background: 'transparent' }}>
      <Sider 
        width={220} 
        style={{ 
          background: 'rgba(15, 23, 42, 0.8)',
          borderRight: '1px solid rgba(255,255,255,0.1)',
          backdropFilter: 'blur(10px)',
        }}
      >
        <div style={{ 
          padding: '20px 16px', 
          textAlign: 'center',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
        }}>
          <div style={{ fontSize: 28, marginBottom: 8 }}>🚌✨</div>
          <div style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
            魔法交通
          </div>
          <div style={{ color: '#71717a', fontSize: 12 }}>
            Magic Transport
          </div>
        </div>

        <Menu
          mode="inline"
          selectedKeys={[currentPage]}
          onClick={({ key }) => onPageChange(key)}
          style={{ 
            background: 'transparent', 
            borderRight: 'none',
            color: '#a1a1aa',
            marginTop: 16,
          }}
          items={menuItems.map(item => ({
            key: item.key,
            icon: item.icon,
            label: item.key === 'events' ? (
              <Badge count={events.length} size="small" offset={[4, 0]}>
                {item.label}
              </Badge>
            ) : item.label,
          }))}
        />
      </Sider>

      <Layout style={{ background: 'transparent' }}>
        <Header style={{ 
          background: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid rgba(255,255,255,0.05)',
          padding: '0 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24, color: '#e4e4e7' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ClockCircleOutlined />
              <span>第 {gameState?.day || 1} 天</span>
              <span style={{ color: '#71717a' }}>|</span>
              <span style={{ fontWeight: 'bold' }}>
                {gameState ? formatGameTime(gameState.time) : '--:--'}
              </span>
              <span style={{ color: '#71717a', fontSize: 12, marginLeft: 4 }}>
                ({gameState ? getTimePeriodName(gameState.timePeriod) : ''})
              </span>
            </div>
            
            <Tooltip title={gameState ? getWeatherName(gameState.weather) : ''}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 20 }}>
                  {gameState ? getWeatherIcon(gameState.weather) : '🌤️'}
                </span>
                <span>{gameState ? getWeatherName(gameState.weather) : '加载中'}</span>
                {gameState?.isMagicTide && (
                  <span style={{ color: '#a855f7', fontSize: 12 }}>
                    ✨ 魔力潮汐中
                  </span>
                )}
              </div>
            </Tooltip>

            {gameState && (
              <div style={{ fontSize: 12, color: '#71717a' }}>
                客流倍率: x{gameState.globalMultiplier.toFixed(2)}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 20, color: '#e4e4e7' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <GoldOutlined style={{ color: '#fbbf24' }} />
              <span style={{ fontWeight: 'bold' }}>{player?.gold?.toLocaleString() || 0}</span>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <StarOutlined style={{ color: '#f472b6' }} />
              <span>{player?.reputation?.toFixed(1) || 0}</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <BulbOutlined style={{ color: '#22d3ee' }} />
              <span>{player?.satisfaction?.toFixed(1)}%</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Avatar style={{ background: 'linear-gradient(135deg, #7c3aed, #ec4899)' }}>
                {player?.name?.charAt(0) || '?'}
              </Avatar>
              <div>
                <div style={{ color: '#fff', fontSize: 13, fontWeight: 500 }}>
                  {player?.name || '玩家'}
                </div>
                <div style={{ color: '#71717a', fontSize: 11 }}>
                  {player?.companyName || ''}
                </div>
              </div>
            </div>

            <Tooltip title="退出登录">
              <LogoutOutlined 
                style={{ color: '#71717a', cursor: 'pointer', fontSize: 18 }}
                onClick={handleLogout}
              />
            </Tooltip>
          </div>
        </Header>

        {children}
      </Layout>
    </Layout>
  );
}

export default MainLayout;
