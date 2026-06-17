import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'
import { ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import { GameStoreProvider } from './store'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider locale={zhCN} theme={{
      token: {
        colorPrimary: '#7c3aed',
        colorInfo: '#7c3aed',
        borderRadius: 8,
      }
    }}>
      <GameStoreProvider>
        <App />
      </GameStoreProvider>
    </ConfigProvider>
  </React.StrictMode>,
)
