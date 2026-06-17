import express from 'express';
import http from 'http';
import cors from 'cors';
import { initDatabase, closeDatabase } from './database';
import { gameStateManager } from './gameState';
import { dispatchEngine } from './dispatchEngine';
import { eventSystem } from './eventSystem';
import { marketSystem } from './marketSystem';
import { guildSystem } from './guildSystem';
import { leaderboardSystem, reportSystem } from './reportSystem';
import { initWebSocket } from './websocket';
import routes from './routes';

const PORT = process.env.PORT || 3001;

async function startServer() {
  console.log('🎮 初始化魔法交通管理系统...');

  await initDatabase();
  console.log('✅ 数据库初始化完成');

  const app = express();
  const server = http.createServer(app);

  app.use(cors());
  app.use(express.json());

  app.use('/api', routes);

  app.get('/api/health', (req, res) => {
    res.json({ 
      status: 'ok', 
      gameTime: gameStateManager.formatTime(),
      day: gameStateManager.getState().day,
      weather: gameStateManager.getState().weather
    });
  });

  initWebSocket(server);
  console.log('✅ WebSocket 服务初始化完成');

  gameStateManager.start(true, 1500);
  console.log('✅ 游戏时间系统启动');

  dispatchEngine.start(800);
  console.log('✅ 调度引擎启动');

  eventSystem.start(20000);
  console.log('✅ 事件系统启动');

  marketSystem.start();
  console.log('✅ 交易市场启动');

  leaderboardSystem.start();
  console.log('✅ 排行榜系统启动');

  server.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════════════╗
║     🧙‍♂️ 魔法交通管理系统 - 服务已启动 🚂           ║
╠══════════════════════════════════════════════════════╣
║  📡 API 服务: http://localhost:${PORT}                    ║
║  🔌 WebSocket: ws://localhost:${PORT}                     ║
║  ⏰ 游戏时间: ${gameStateManager.formatTime()}                              ║
║  🌤️  天气: ${gameStateManager.getState().weather}                              ║
╚══════════════════════════════════════════════════════╝
    `);
  });

  process.on('SIGINT', () => {
    console.log('\n🛑 正在关闭服务...');
    gameStateManager.stop();
    dispatchEngine.stop();
    eventSystem.stop();
    marketSystem.stop();
    leaderboardSystem.stop();
    closeDatabase();
    server.close();
    process.exit(0);
  });
}

startServer().catch(err => {
  console.error('❌ 服务启动失败:', err);
  process.exit(1);
});
