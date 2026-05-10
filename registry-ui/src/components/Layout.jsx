import React from 'react';
import { Layout, Button, Dropdown, Menu, theme } from 'antd';
import { 
  LogoutOutlined, 
  UserOutlined, 
  ContainerOutlined,
  DashboardOutlined,
  SwapOutlined,
  DatabaseOutlined,
  SettingOutlined,
  RocketOutlined,
  ApiOutlined
} from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const { Header, Content, Sider } = Layout;

const AppLayout = ({ children }) => {
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const userMenuItems = [
    {
      key: '1',
      label: (
        <span>
          <UserOutlined style={{ marginRight: 8 }} />
          {user?.username}
        </span>
      ),
      disabled: true
    },
    {
      type: 'divider'
    },
    {
      key: '2',
      label: (
        <span onClick={handleLogout}>
          <LogoutOutlined style={{ marginRight: 8 }} />
          退出登录
        </span>
      )
    }
  ];

  const menuItems = [
    {
      key: '/',
      icon: <DashboardOutlined />,
      label: '镜像管理',
      onClick: () => navigate('/')
    },
    {
      key: '/helm',
      icon: <RocketOutlined />,
      label: 'Helm Chart',
      onClick: () => navigate('/helm')
    },
    {
      key: '/webhook',
      icon: <ApiOutlined />,
      label: 'CI/CD Webhook',
      onClick: () => navigate('/webhook')
    },
    {
      key: '/replication',
      icon: <SwapOutlined />,
      label: '镜像复制',
      onClick: () => navigate('/replication')
    },
    {
      key: '/proxy',
      icon: <DatabaseOutlined />,
      label: '代理缓存',
      onClick: () => navigate('/proxy')
    },
    {
      key: '/settings',
      icon: <SettingOutlined />,
      label: '远程 Registry',
      onClick: () => navigate('/settings')
    }
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header className="layout-header" style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        padding: '0 24px',
        background: '#001529'
      }}>
        <div className="logo" style={{ 
          display: 'flex', 
          alignItems: 'center', 
          color: 'white', 
          fontSize: '18px', 
          fontWeight: 600 
        }}>
          <ContainerOutlined style={{ fontSize: '24px', marginRight: 12 }} />
          <span>Docker Registry Manager</span>
        </div>
        <div className="user-info">
          <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
            <Button 
              type="text" 
              style={{ color: 'white' }}
              icon={<UserOutlined />}
            >
              {user?.username}
            </Button>
          </Dropdown>
        </div>
      </Header>
      <Layout>
        <Sider width={200} style={{ background: colorBgContainer }}>
          <Menu
            mode="inline"
            selectedKeys={[location.pathname]}
            style={{ height: '100%', borderRight: 0 }}
            items={menuItems}
          />
        </Sider>
        <Layout style={{ padding: '16px' }}>
          <Content
            style={{
              padding: 24,
              margin: 0,
              minHeight: 280,
              background: colorBgContainer,
              borderRadius: borderRadiusLG,
            }}
          >
            {children}
          </Content>
        </Layout>
      </Layout>
    </Layout>
  );
};

export default AppLayout;
