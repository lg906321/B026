import React, { useState, useEffect, useCallback } from 'react';
import { 
  Card, 
  Table, 
  Button, 
  Space, 
  Modal, 
  Form, 
  Input, 
  message,
  Tag,
  Empty,
  Popconfirm,
  Typography,
  Row,
  Col,
  Statistic
} from 'antd';
import { 
  SettingOutlined, 
  PlusOutlined, 
  SyncOutlined,
  EditOutlined,
  DeleteOutlined,
  GlobalOutlined,
  CheckCircleOutlined
} from '@ant-design/icons';
import AppLayout from '../components/Layout';
import { replicationAPI } from '../utils/api';
import { formatDate } from '../utils/helpers';

const { Title, Text } = Typography;

const Settings = () => {
  const [registries, setRegistries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form] = Form.useForm();
  const [editingRegistry, setEditingRegistry] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await replicationAPI.getRemoteRegistries();
      setRegistries(res.data.data || []);
    } catch (error) {
      message.error('获取数据失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubmit = async (values) => {
    try {
      let res;
      if (editingRegistry) {
        res = await replicationAPI.updateRemoteRegistry(editingRegistry.id, values);
      } else {
        res = await replicationAPI.addRemoteRegistry(values);
      }
      
      if (res.data.success) {
        message.success(editingRegistry ? 'Registry 更新成功' : 'Registry 添加成功');
        setModalVisible(false);
        form.resetFields();
        setEditingRegistry(null);
        fetchData();
      }
    } catch (error) {
      // 错误已在 interceptor 中处理
    }
  };

  const handleEdit = (registry) => {
    setEditingRegistry(registry);
    form.setFieldsValue({
      name: registry.name,
      url: registry.url,
      username: registry.username
    });
    setModalVisible(true);
  };

  const handleDelete = async (id) => {
    try {
      const res = await replicationAPI.deleteRemoteRegistry(id);
      if (res.data.success) {
        message.success('Registry 删除成功');
        fetchData();
      }
    } catch (error) {
      // 错误已在 interceptor 中处理
    }
  };

  const registryColumns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      width: 150,
      render: (name) => (
        <Space>
          <GlobalOutlined />
          <Text strong>{name}</Text>
        </Space>
      )
    },
    {
      title: 'URL',
      dataIndex: 'url',
      key: 'url',
      ellipsis: true,
      render: (url) => <Text code>{url}</Text>
    },
    {
      title: '用户名',
      dataIndex: 'username',
      key: 'username',
      width: 150,
      render: (username) => username ? (
        <Space>
          <CheckCircleOutlined style={{ color: '#52c41a' }} />
          <span>{username}</span>
        </Space>
      ) : (
        <Text type="secondary">未配置</Text>
      )
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (date) => formatDate(date)
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button 
            type="link" 
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确认删除此 Registry?"
            description="删除后将无法在复制任务中使用此 Registry。"
            onConfirm={() => handleDelete(record.id)}
            okText="确认"
            cancelText="取消"
          >
            <Button 
              type="link" 
              size="small"
              danger
              icon={<DeleteOutlined />}
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <AppLayout>
      <Space direction="vertical" style={{ width: '100%' }} size="large">
        <Card>
          <Row gutter={16}>
            <Col span={8}>
              <Statistic
                title="已配置的远程 Registry"
                value={registries.length}
                prefix={<GlobalOutlined />}
              />
            </Col>
            <Col span={8}>
              <Statistic
                title="已配置认证"
                value={registries.filter(r => r.username).length}
                valueStyle={{ color: '#3f8600' }}
                prefix={<CheckCircleOutlined />}
              />
            </Col>
            <Col span={8}>
              <Statistic
                title="无认证"
                value={registries.filter(r => !r.username).length}
                valueStyle={{ color: '#1890ff' }}
                prefix={<GlobalOutlined />}
              />
            </Col>
          </Row>
        </Card>

        <Card
          title={
            <Space>
              <SettingOutlined />
              <Title level={4} style={{ margin: 0 }}>远程 Registry 管理</Title>
            </Space>
          }
          extra={
            <Space>
              <Button 
                icon={<SyncOutlined />} 
                onClick={fetchData}
                loading={loading}
              >
                刷新
              </Button>
              <Button 
                type="primary" 
                icon={<PlusOutlined />}
                onClick={() => {
                  setEditingRegistry(null);
                  form.resetFields();
                  setModalVisible(true);
                }}
              >
                添加 Registry
              </Button>
            </Space>
          }
        >
          <Table
            columns={registryColumns}
            dataSource={registries}
            rowKey="id"
            loading={loading}
            locale={{ emptyText: <Empty description="暂无远程 Registry，点击上方按钮添加" /> }}
            pagination={{ pageSize: 10 }}
          />
        </Card>

        <Card title="使用说明">
          <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 2 }}>
            <li>
              <Text strong>远程 Registry</Text> 用于在<span style={{ color: '#1890ff' }}>镜像复制</span>功能中作为源或目标 Registry
            </li>
            <li>
              添加后可以在<span style={{ color: '#1890ff' }}>镜像复制</span>页面选择这些 Registry
            </li>
            <li>
              对于私有 Registry，请配置<span style={{ color: '#52c41a' }}>用户名</span>和<span style={{ color: '#52c41a' }}>密码</span>
            </li>
            <li>
              URL 格式示例：
              <ul style={{ marginLeft: 20 }}>
                <li><Text code>registry.example.com:5000</Text></li>
                <li><Text code>https://ghcr.io</Text></li>
                <li><Text code>https://registry-1.docker.io</Text></li>
              </ul>
            </li>
          </ul>
        </Card>

        <Modal
          title={
            <Space>
              <GlobalOutlined />
              <span>{editingRegistry ? '编辑远程 Registry' : '添加远程 Registry'}</span>
            </Space>
          }
          open={modalVisible}
          onCancel={() => {
            setModalVisible(false);
            form.resetFields();
            setEditingRegistry(null);
          }}
          onOk={() => form.submit()}
          okText={editingRegistry ? '更新' : '添加'}
          cancelText="取消"
          width={500}
        >
          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
          >
            <Form.Item
              name="name"
              label="名称"
              rules={[{ required: true, message: '请输入 Registry 名称' }]}
              extra="用于识别此 Registry 的友好名称"
            >
              <Input placeholder="如：生产环境 Registry" />
            </Form.Item>

            <Form.Item
              name="url"
              label="Registry URL"
              rules={[
                { required: true, message: '请输入 Registry URL' }
              ]}
              extra="Registry 的地址，可以包含端口"
            >
              <Input placeholder="如：registry.example.com:5000 或 https://ghcr.io" />
            </Form.Item>

            <Form.Item
              name="username"
              label="用户名（可选）"
              extra="对于私有 Registry 需要配置"
            >
              <Input placeholder="Registry 用户名" />
            </Form.Item>

            <Form.Item
              name="password"
              label="密码（可选）"
              extra="如果填写了用户名，请提供密码"
            >
              <Input.Password placeholder="Registry 密码" />
            </Form.Item>
          </Form>
        </Modal>
      </Space>
    </AppLayout>
  );
};

export default Settings;
