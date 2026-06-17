import { useState } from 'react';
import { Card, Form, Input, Button, Typography, message } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useGameStore } from '../store';
import { RocketOutlined } from '@ant-design/icons';

const { Title, Text } = Typography;

function LoginPage() {
  const { registerNewPlayer } = useGameStore();
  const [loading, setLoading] = useState(false);

  const onFinish = async (values: any) => {
    setLoading(true);
    try {
      await registerNewPlayer(values.playerName, values.companyName);
      message.success('欢迎来到魔法交通世界！');
      localStorage.setItem('playerName', values.playerName);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="magic-bg min-h-screen flex items-center justify-center p-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="text-6xl mb-4">🚌✨</div>
          <Title level={1} style={{ color: '#fff', marginBottom: 8 }}>
            魔法交通管理系统
          </Title>
          <Text style={{ color: '#a1a1aa' }}>
            创建你的魔法交通帝国，成为最伟大的运输大亨！
          </Text>
        </div>

        <Card className="glass-card" bordered={false}>
          <Form
            layout="vertical"
            onFinish={onFinish}
            size="large"
          >
            <Form.Item
              label="经理人姓名"
              name="playerName"
              rules={[{ required: true, message: '请输入你的姓名' }]}
            >
              <Input placeholder="例如：梅林大法师" />
            </Form.Item>

            <Form.Item
              label="公司名称"
              name="companyName"
              rules={[{ required: true, message: '请输入公司名称' }]}
            >
              <Input placeholder="例如：星辰运输公司" />
            </Form.Item>

            <Form.Item>
              <Button 
                type="primary" 
                htmlType="submit" 
                block
                loading={loading}
                icon={<RocketOutlined />}
                size="large"
                style={{ height: 48, fontSize: 16 }}
              >
                开启魔法交通之旅
              </Button>
            </Form.Item>
          </Form>

          <div style={{ textAlign: 'center', color: '#71717a', fontSize: 12 }}>
            <p>🚍 管理魔法巴士、悬浮电车和传送门</p>
            <p>📊 根据人口密度和天气智能调度</p>
            <p>⚡ 处理随机事件，提升公司声誉</p>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default LoginPage;
