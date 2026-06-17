import { useState, useEffect } from 'react';
import { Layout, Spin } from 'antd';
import LoginPage from './pages/LoginPage';
import MainLayout from './components/MainLayout';
import Dashboard from './pages/Dashboard';
import VehiclesPage from './pages/VehiclesPage';
import RoutesPage from './pages/RoutesPage';
import EventsPage from './pages/EventsPage';
import MarketPage from './pages/MarketPage';
import GuildPage from './pages/GuildPage';
import ReportPage from './pages/ReportPage';
import LeaderboardPage from './pages/LeaderboardPage';
import { useGameStore } from './store';
import { initSocket } from './socket';

const { Content } = Layout;

type PageType = 'dashboard' | 'vehicles' | 'routes' | 'events' | 'market' | 'guild' | 'report' | 'leaderboard';

function App() {
  const { player, isLoading, initPlayer } = useGameStore();
  const [currentPage, setCurrentPage] = useState<PageType>('dashboard');
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    const init = async () => {
      initSocket();
      const savedPlayerId = localStorage.getItem('playerId');
      if (savedPlayerId) {
        await initPlayer(savedPlayerId);
      }
      setInitializing(false);
    };
    init();
  }, []);

  if (initializing) {
    return (
      <div className="magic-bg min-h-screen flex items-center justify-center">
        <div style={{ textAlign: 'center' }}>
          <Spin size="large" />
          <div style={{ color: '#a1a1aa', marginTop: 16 }}>正在进入魔法世界...</div>
        </div>
      </div>
    );
  }

  if (!player) {
    return <LoginPage />;
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard />;
      case 'vehicles':
        return <VehiclesPage />;
      case 'routes':
        return <RoutesPage />;
      case 'events':
        return <EventsPage />;
      case 'market':
        return <MarketPage />;
      case 'guild':
        return <GuildPage />;
      case 'report':
        return <ReportPage />;
      case 'leaderboard':
        return <LeaderboardPage />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="magic-bg min-h-screen">
      <MainLayout currentPage={currentPage} onPageChange={(page: string) => setCurrentPage(page as PageType)}>
        <Content style={{ padding: '24px' }}>
          {renderPage()}
        </Content>
      </MainLayout>
    </div>
  );
}

export default App;
