import React, { useState, useEffect, useCallback } from 'react';
import { 
  Card, 
  Table, 
  Button, 
  Space, 
  Modal, 
  Form, 
  Input, 
  Switch,
  Select,
  message,
  Tag,
  Empty,
  Popconfirm,
  Typography,
  Row,
  Col,
  Statistic,
  Alert,
  Divider
} from 'antd';
import { 
  DatabaseOutlined, 
  PlusOutlined, 
  SyncOutlined,
  EditOutlined,
  DeleteOutlined,
  PoweroffOutlined,
  ExclamationCircleOutlined,
  CheckCircleOutlined,
  SettingOutlined
} from '@ant-design/icons';
import AppLayout from '../components/Layout';
import { proxyAPI } from '../utils/api';
import { formatDate } from '../utils/helpers';

const { Title, Text, Paragraph } = Typography;

const ProxyCache = () => {
  const [configs, setConfigs] = useState([]);
  const [presets, setPresets] = useState([]);
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form] = Form.useForm();
  const [editingConfig, setEditingConfig] = useState(null);
  const [testingConnection, setTestingConnection] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [configsRes, statusRes, presetsRes] = await Promise.all([
        proxyAPI.getConfigs(),
        proxyAPI.getStatus(),
        proxyAPI.getPresets()
      ]);
      
      setConfigs(configsRes.data.data || []);
      setStatus(statusRes.data.data);
      setPresets(presetsRes.data.data || []);
    } catch (error) {
      message.error('获取配置失败');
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
      if (editingConfig) {
        res = await proxyAPI.updateConfig(editingConfig.id, values);
      } else {
        res = await proxyAPI.addConfig(values);
      }
      
      if (res.data.success) {
        message.success(editingConfig ? '配置更新成功' : '配置添加成功');
        setModalVisible(false);
        form.resetFields();
        setEditingConfig(null);
        fetchData();
      }
    } catch (error) {
      // 错误已在 interceptor 中处理
    }
  };

  const handleEdit = (config) => {
    setEditingConfig(config);
    form.setFieldsValue({
      name: config.name,
      url: config.url,
      priority: config.priority,
      enabled: config.enabled,
      username: config.username
    });
    setModalVisible(true);
  };

  const handleDelete = async (id) => {
    try {
      const res = await proxyAPI.deleteConfig(id);
      if (res.data.success) {
        message.success('配置删除成功');
        fetchData();
      }
    } catch (error) {
      // 错误已在 interceptor 中处理
    }
  };

  const handleToggle = async (id, enabled) => {
    try {
      const res = await proxyAPI.toggleConfig(id, enabled);
      if (res.data.success) {
        message.success(res.data.message);
        fetchData();
      }
    } catch (error) {
      // 错误已在 interceptor 中处理
    }
  };

  const handleTestConnection = async () => {
    const values = form.getFieldsValue();
    if (!values.url) {
      message.warning('请先输入 Registry URL');
      return;
    }

    setTestingConnection(true);
    try {
      const res = await proxyAPI.testConnection(
        values.url,
        values.username,
        values.password
      );
      if (res.data.success) {
        message.success('连接测试成功！');
      }
    } catch (error) {
      message.error('连接测试失败，请检查配置');
    } finally {
      setTestingConnection(false);
    }
  };

  const handlePresetSelect = (presetId) => {
    const preset = presets.find(p => p.id === presetId);
    if (preset) {
      form.setFieldsValue({
        name: preset.name,
        url: preset.url,
        priority: preset.priority
      });
    }
  };

  const configColumns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      width: 150
    },
    {
      title: 'URL',
      dataIndex: 'url',
      key: 'url',
      ellipsis: true,
      render: (url) => <Text code>{url}</Text>
    },
    {
      title: '优先级',
      dataIndex: 'priority',
      key: 'priority',
      width: 100
    },
    {
      title: '用户名',
      dataIndex: 'username',
      key: 'username',
      width: 120,
      render: (username) => username || <Text type="secondary">-</Text>
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 100,
      render: (enabled, record) => (
        <Switch
          checked={enabled}
          onChange={(checked) => handleToggle(record.id, checked)}
          checkedChildren="启用"
          unCheckedChildren="禁用"
        />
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
            title="确认删除此配置?"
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
        {status && (
          <Card>
            <Row gutter={16}>
              <Col span={6}>
                <Statistic
                  title="代理配置总数"
                  value={status.total}
                  prefix={<DatabaseOutlined />}
                />
              </Col>
              <Col span={6}>
                <Statistic
                  title="已启用配置"
                  value={status.enabled}
                  valueStyle={{ color: '#3f8600' }}
                  prefix={<CheckCircleOutlined />}
                />
              </Col>
              <Col span={6}>
                <Statistic
                  title="已禁用配置"
                  value={status.disabled}
                  valueStyle={{ color: '#cf1322' }}
                  prefix={<PoweroffOutlined />}
                />
              </Col>
              <Col span={6}>
                <Statistic
                  title="主代理"
                  value={status.primaryProxy ? status.primaryProxy.name : '未配置'}
                  valueStyle={{ color: status.primaryProxy ? '#1890ff' : '#999' }}
                  prefix={<SettingOutlined />}
                />
              </Col>
            </Row>
          </Card>
        )}

        {status && status.enabled > 0 && (
          <Alert
            message="代理缓存已启用"
            description={
              <div>
                <Paragraph>
                  当前主代理: <Text code>{status.primaryProxy?.name} ({status.primaryProxy?.url})</Text>
                </Paragraph>
                <Paragraph type="secondary">
                  当用户从本地 Registry 拉取不存在的镜像时，系统会自动从主代理源拉取并缓存到本地。
                </Paragraph>
              </div>
            }
            type="info"
            showIcon
            icon={<ExclamationCircleOutlined />}
          />
        )}

        <Card
          title={
            <Space>
              <DatabaseOutlined />
              <Title level={4} style={{ margin: 0 }}>代理缓存配置</Title>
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
                  setEditingConfig(null);
                  form.resetFields();
                  setModalVisible(true);
                }}
              >
                添加配置
              </Button>
            </Space>
          }
        >
          <Table
            columns={configColumns}
            dataSource={configs}
            rowKey="id"
            loading={loading}
            locale={{ emptyText: <Empty description="暂无代理缓存配置" /> }}
            pagination={{ pageSize: 10 }}
          />
        </Card>

        <Card title="预设 Registry">
          <Row gutter={[16, 16]}>
            {presets.map(preset => (
              <Col span={8} key={preset.id}>
                <Card 
                  size="small" 
                  hoverable
                  onClick={() => {
                    setEditingConfig(null);
                    form.resetFields();
                    form.setFieldsValue({
                      name: preset.name,
                      url: preset.url,
                      priority: preset.priority,
                      enabled: true
                    });
                    setModalVisible(true);
                  }}
                >
                  <Text strong>{preset.name}</Text>
                  <br />
                  <Text type="secondary" code style={{ fontSize: '12px' }}>
                    {preset.url}
                  </Text>
                  <br />
                  <Tag color="blue" style={{ marginTop: 8 }}>点击添加</Tag>
                </Card>
              </Col>
            ))}
          </Row>
        </Card>

        <Modal
          title={
            <Space>
              <SettingOutlined />
              <span>{editingConfig ? '编辑代理缓存配置' : '添加代理缓存配置'}</span>
            </Space>
          }
          open={modalVisible}
          onCancel={() => {
            setModalVisible(false);
            form.resetFields();
            setEditingConfig(null);
          }}
          onOk={() => form.submit()}
          okText={editingConfig ? '更新' : '添加'}
          cancelText="取消"
          width={600}
        >
          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            initialValues={{ enabled: true }}
          >
            {!editingConfig && presets.length > 0 && (
              <>
                <Form.Item label="从预设选择（可选）">
                  <Select
                    placeholder="选择预设 Registry"
                    options={presets.map(p => ({ label: p.name, value: p.id }))}
                    onChange={handlePresetSelect}
                    allowClear
                  />
                </Form.Item>
                <Divider />
              </>
            )}
            
            <Form.Item
              name="name"
              label="配置名称"
              rules={[{ required: true, message: '请输入配置名称' }]}
            >
              <Input placeholder="如：Docker Hub 镜像" />
            </Form.Item>

            <Form.Item
              name="url"
              label="Registry URL"
              rules={[
                { required: true, message: '请输入 Registry URL' },
                { 
                  pattern: /^https?:\/\/.+/, 
                  message: '请输入有效的 URL（以 http:// 或 https:// 开头）' 
                }
              ]}
            >
              <Input placeholder="如：https://registry-1.docker.io" />
            </Form.Item>

            <Form.Item
              name="priority"
              label="优先级（数字越小优先级越高）"
              rules={[{ required: true, message: '请输入优先级' }]}
            >
              <Input.Number min={1} style={{ width: '100%' }} placeholder="如：1" />
            </Form.Item>

            <Form.Item
              name="username"
              label="用户名（可选，用于私有 Registry）"
            >
              <Input placeholder="Registry 用户名" />
            </Form.Item>

            <Form.Item
              name="password"
              label="密码（可选，用于私有 Registry）"
            >
              <Input.Password placeholder="Registry 密码" />
            </Form.Item>

            <Form.Item
              name="enabled"
              label="启用此配置"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>

            <Form.Item>
              <Button 
                type="default"
                onClick={handleTestConnection}
                loading={testingConnection}
              >
                测试连接
              </Button>
            </Form.Item>
          </Form>
        </Modal>
      </Space>
    </AppLayout>
  );
};

export default ProxyCache;
