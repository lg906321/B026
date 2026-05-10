import React, { useState, useEffect, useCallback } from 'react';
import { 
  Card, 
  Table, 
  Button, 
  Space, 
  Modal, 
  Form, 
  Input, 
  Select,
  message,
  Tag,
  Empty,
  Popconfirm,
  Typography,
  Row,
  Col,
  Statistic,
  Tabs,
  Switch,
  Tooltip,
  Divider,
  InputNumber,
  CopyOutlined,
  PlayCircleOutlined,
  HistoryOutlined,
  ApiOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  PlusOutlined,
  SyncOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  CloseCircleOutlined
} from 'antd';
import AppLayout from '../components/Layout';
import { webhookAPI } from '../utils/api';
import { formatDate } from '../utils/helpers';

const { Title, Text, Paragraph } = Typography;
const { Option } = Select;
const { TextArea } = Input;

const EVENT_TYPE_LABELS = {
  push: { label: '推送', color: 'green' },
  pull: { label: '拉取', color: 'blue' },
  delete: { label: '删除', color: 'red' },
  mount: { label: '挂载', color: 'purple' }
};

const ACTION_TYPE_LABELS = {
  auto_scan: { label: '自动漏洞扫描', color: 'orange' },
  notify_external: { label: '外部通知', color: 'cyan' },
  replicate: { label: '镜像复制', color: 'purple' }
};

const STATUS_COLORS = {
  received: 'blue',
  processing: 'gold',
  completed: 'green',
  failed: 'red'
};

const STATUS_LABELS = {
  received: '已接收',
  processing: '处理中',
  completed: '已完成',
  failed: '失败'
};

const Webhook = () => {
  const [subscriptions, setSubscriptions] = useState([]);
  const [triggers, setTriggers] = useState([]);
  const [events, setEvents] = useState([]);
  const [webhookConfig, setWebhookConfig] = useState(null);
  const [loading, setLoading] = useState(false);
  const [eventTypes, setEventTypes] = useState(['push', 'pull', 'delete', 'mount']);
  const [actionTypes, setActionTypes] = useState(['auto_scan', 'notify_external', 'replicate']);
  const [activeTab, setActiveTab] = useState('triggers');
  
  const [subModalVisible, setSubModalVisible] = useState(false);
  const [triggerModalVisible, setTriggerModalVisible] = useState(false);
  const [eventDetailVisible, setEventDetailVisible] = useState(false);
  const [manualTriggerVisible, setManualTriggerVisible] = useState(false);
  
  const [editingSub, setEditingSub] = useState(null);
  const [editingTrigger, setEditingTrigger] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  
  const [subForm] = Form.useForm();
  const [triggerForm] = Form.useForm();
  const [manualForm] = Form.useForm();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [subRes, triggerRes, eventsRes, configRes] = await Promise.all([
        webhookAPI.getSubscriptions(),
        webhookAPI.getTriggers(),
        webhookAPI.getEvents({ limit: 50 }),
        webhookAPI.getConfig()
      ]);
      
      setSubscriptions(subRes.data.data || []);
      setTriggers(triggerRes.data.data || []);
      setEvents(eventsRes.data.data || []);
      setWebhookConfig(configRes.data.registryEvents);
      setEventTypes(triggerRes.data.eventTypes || eventTypes);
      setActionTypes(triggerRes.data.actionTypes || actionTypes);
    } catch (error) {
      message.error('获取数据失败');
    } finally {
      setLoading(false);
    }
  }, [eventTypes, actionTypes]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubSubmit = async (values) => {
    try {
      const res = editingSub 
        ? await webhookAPI.updateSubscription(editingSub.id, values)
        : await webhookAPI.addSubscription(values);
      
      if (res.data.success) {
        message.success(editingSub ? 'Webhook 订阅更新成功' : 'Webhook 订阅添加成功');
        setSubModalVisible(false);
        subForm.resetFields();
        setEditingSub(null);
        fetchData();
      }
    } catch (error) {
      // 错误已在 interceptor 中处理
    }
  };

  const handleTriggerSubmit = async (values) => {
    try {
      const res = editingTrigger
        ? await webhookAPI.updateTrigger(editingTrigger.id, values)
        : await webhookAPI.addTrigger(values);
      
      if (res.data.success) {
        message.success(editingTrigger ? '触发器更新成功' : '触发器添加成功');
        setTriggerModalVisible(false);
        triggerForm.resetFields();
        setEditingTrigger(null);
        fetchData();
      }
    } catch (error) {
      // 错误已在 interceptor 中处理
    }
  };

  const handleManualTrigger = async (values) => {
    try {
      const res = await webhookAPI.triggerManual(values.eventType, values.repository, values.tag);
      if (res.data.success) {
        message.success('手动触发成功');
        setManualTriggerVisible(false);
        manualForm.resetFields();
        fetchData();
      }
    } catch (error) {
      // 错误已在 interceptor 中处理
    }
  };

  const handleEditSub = (sub) => {
    setEditingSub(sub);
    subForm.setFieldsValue({
      name: sub.name,
      url: sub.url,
      eventTypes: sub.eventTypes || [],
      pattern: sub.pattern,
      secret: sub.secret,
      username: sub.username,
      password: sub.password,
      timeout: sub.timeout
    });
    setSubModalVisible(true);
  };

  const handleEditTrigger = (trigger) => {
    setEditingTrigger(trigger);
    triggerForm.setFieldsValue({
      name: trigger.name,
      description: trigger.description,
      eventType: trigger.eventType,
      action: trigger.action,
      pattern: trigger.pattern,
      enabled: trigger.enabled
    });
    setTriggerModalVisible(true);
  };

  const viewEventDetail = async (event) => {
    setSelectedEvent(event);
    setEventDetailVisible(true);
  };

  const copyEndpoint = () => {
    if (webhookConfig?.endpoint) {
      navigator.clipboard.writeText(webhookConfig.endpoint);
      message.success('Webhook 端点已复制到剪贴板');
    }
  };

  const testSubscription = async (id) => {
    try {
      const res = await webhookAPI.testSubscription(id);
      if (res.data.success) {
        message.success('Webhook 测试成功');
      }
    } catch (error) {
      message.error('Webhook 测试失败，请检查 URL 是否可访问');
    }
  };

  const subColumns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      width: 150,
      render: (name, record) => (
        <Space>
          <ApiOutlined style={{ color: '#1890ff' }} />
          <Text strong>{name}</Text>
          {!record.enabled && <Tag color="gray">已禁用</Tag>}
        </Space>
      )
    },
    {
      title: '回调 URL',
      dataIndex: 'url',
      key: 'url',
      ellipsis: true,
      render: (url) => <Text code>{url}</Text>
    },
    {
      title: '事件类型',
      dataIndex: 'eventTypes',
      key: 'eventTypes',
      width: 200,
      render: (types) => types && types.length > 0 ? (
        <Space wrap>
          {types.map(type => (
            <Tag key={type} color={EVENT_TYPE_LABELS[type]?.color}>
              {EVENT_TYPE_LABELS[type]?.label || type}
            </Tag>
          ))}
        </Space>
      ) : (
        <Tag color="gray">全部事件</Tag>
      )
    },
    {
      title: '镜像过滤',
      dataIndex: 'pattern',
      key: 'pattern',
      width: 150,
      render: (pattern) => pattern && pattern !== '.*' ? (
        <Text code>{pattern}</Text>
      ) : (
        <Text type="secondary">全部镜像</Text>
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
      width: 250,
      render: (_, record) => (
        <Space>
          <Button 
            type="link" 
            size="small"
            onClick={() => testSubscription(record.id)}
          >
            测试
          </Button>
          <Button 
            type="link" 
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEditSub(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确认删除此 Webhook 订阅?"
            onConfirm={async () => {
              const res = await webhookAPI.deleteSubscription(record.id);
              if (res.data.success) {
                message.success('删除成功');
                fetchData();
              }
            }}
            okText="确认"
            cancelText="取消"
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  const triggerColumns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      width: 180,
      render: (name, record) => (
        <Space>
          <PlayCircleOutlined style={{ color: '#fa8c16' }} />
          <Text strong>{name}</Text>
        </Space>
      )
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (desc) => desc || <Text type="secondary">暂无描述</Text>
    },
    {
      title: '触发事件',
      dataIndex: 'eventType',
      key: 'eventType',
      width: 120,
      render: (type) => (
        <Tag color={EVENT_TYPE_LABELS[type]?.color}>
          {EVENT_TYPE_LABELS[type]?.label || type}
        </Tag>
      )
    },
    {
      title: '执行动作',
      dataIndex: 'action',
      key: 'action',
      width: 150,
      render: (action) => (
        <Tag color={ACTION_TYPE_LABELS[action]?.color}>
          {ACTION_TYPE_LABELS[action]?.label || action}
        </Tag>
      )
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 100,
      render: (enabled, record) => (
        <Switch
          checked={enabled}
          onChange={async (checked) => {
            const res = await webhookAPI.toggleTrigger(record.id, checked);
            if (res.data.success) {
              message.success(checked ? '已启用' : '已禁用');
              fetchData();
            }
          }}
        />
      )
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
            onClick={() => handleEditTrigger(record)}
          >
            编辑
          </Button>
          {!record.id?.startsWith('auto-') && (
            <Popconfirm
              title="确认删除此触发器?"
              onConfirm={async () => {
                const res = await webhookAPI.deleteTrigger(record.id);
                if (res.data.success) {
                  message.success('删除成功');
                  fetchData();
                }
              }}
              okText="确认"
              cancelText="取消"
            >
              <Button type="link" size="small" danger icon={<DeleteOutlined />}>
                删除
              </Button>
            </Popconfirm>
          )}
        </Space>
      )
    }
  ];

  const eventColumns = [
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status) => (
        <Space>
          {status === 'completed' && <CheckCircleOutlined style={{ color: '#52c41a' }} />}
          {status === 'processing' && <SyncOutlined spin style={{ color: '#faad14' }} />}
          {status === 'failed' && <CloseCircleOutlined style={{ color: '#ff4d4f' }} />}
          {status === 'received' && <EyeOutlined style={{ color: '#1890ff' }} />}
          <Tag color={STATUS_COLORS[status]}>
            {STATUS_LABELS[status]}
          </Tag>
        </Space>
      )
    },
    {
      title: '事件类型',
      dataIndex: 'eventType',
      key: 'eventType',
      width: 100,
      render: (type) => (
        <Tag color={EVENT_TYPE_LABELS[type]?.color}>
          {EVENT_TYPE_LABELS[type]?.label || type}
        </Tag>
      )
    },
    {
      title: '镜像',
      dataIndex: 'repository',
      key: 'repository',
      render: (repo, record) => (
        <Text code>{repo}{record.tag ? `:${record.tag}` : ''}</Text>
      )
    },
    {
      title: '触发动作',
      dataIndex: 'triggers',
      key: 'triggers',
      width: 180,
      render: (triggers) => triggers && triggers.length > 0 ? (
        <Space wrap>
          {triggers.map((t, i) => (
            <Tag 
              key={i}
              color={t.status === 'completed' ? 'green' : t.status === 'failed' ? 'red' : 'gold'}
            >
              {ACTION_TYPE_LABELS[t.action]?.label || t.action}
            </Tag>
          ))}
        </Space>
      ) : (
        <Text type="secondary">无</Text>
      )
    },
    {
      title: '时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 180,
      render: (date) => formatDate(date)
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_, record) => (
        <Button 
          type="link" 
          size="small"
          icon={<EyeOutlined />}
          onClick={() => viewEventDetail(record)}
        >
          详情
        </Button>
      )
    }
  ];

  const tabItems = [
    {
      key: 'triggers',
      label: '自动触发器',
      icon: <PlayCircleOutlined />,
      children: (
        <Card
          extra={
            <Space>
              <Button 
                type="primary"
                icon={<PlayCircleOutlined />}
                onClick={() => setManualTriggerVisible(true)}
              >
                手动触发
              </Button>
              <Button 
                icon={<PlusOutlined />}
                onClick={() => {
                  setEditingTrigger(null);
                  triggerForm.resetFields();
                  setTriggerModalVisible(true);
                }}
              >
                添加触发器
              </Button>
              <Button 
                icon={<SyncOutlined />} 
                onClick={fetchData}
                loading={loading}
              >
                刷新
              </Button>
            </Space>
          }
        >
          <Paragraph type="secondary">
            自动触发器用于监听 Registry 事件并自动执行动作。默认开启"新镜像自动扫描"，
            当有新镜像推送到 Registry 时会自动触发 Trivy 漏洞扫描。
          </Paragraph>
          <Table
            columns={triggerColumns}
            dataSource={triggers}
            rowKey="id"
            loading={loading}
            locale={{ emptyText: <Empty description="暂无触发器" /> }}
            pagination={{ pageSize: 10 }}
          />
        </Card>
      )
    },
    {
      key: 'subscriptions',
      label: '外部订阅',
      icon: <ApiOutlined />,
      children: (
        <Card
          extra={
            <Space>
              <Button 
                icon={<PlusOutlined />}
                onClick={() => {
                  setEditingSub(null);
                  subForm.resetFields();
                  setSubModalVisible(true);
                }}
              >
                添加订阅
              </Button>
              <Button 
                icon={<SyncOutlined />} 
                onClick={fetchData}
                loading={loading}
              >
                刷新
              </Button>
            </Space>
          }
        >
          {webhookConfig && (
            <Card size="small" style={{ marginBottom: 16 }}>
              <Space>
                <Text strong>Registry Webhook 端点：</Text>
                <Text copyable={{ text: webhookConfig.endpoint }} code>
                  {webhookConfig.endpoint}
                </Text>
              </Space>
              <Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
                此端点用于接收 Docker Registry 推送的事件通知。外部 CI/CD 系统也可向此端点推送事件。
              </Paragraph>
            </Card>
          )}
          <Table
            columns={subColumns}
            dataSource={subscriptions}
            rowKey="id"
            loading={loading}
            locale={{ emptyText: <Empty description="暂无 Webhook 订阅，点击上方按钮添加" /> }}
            pagination={{ pageSize: 10 }}
          />
        </Card>
      )
    },
    {
      key: 'events',
      label: '事件日志',
      icon: <HistoryOutlined />,
      children: (
        <Card
          extra={
            <Button 
              icon={<SyncOutlined />} 
              onClick={fetchData}
              loading={loading}
            >
              刷新
            </Button>
          }
        >
          <Table
            columns={eventColumns}
            dataSource={events}
            rowKey="id"
            loading={loading}
            locale={{ emptyText: <Empty description="暂无事件记录" /> }}
            pagination={{ pageSize: 10 }}
          />
        </Card>
      )
    }
  ];

  return (
    <AppLayout>
      <Space direction="vertical" style={{ width: '100%' }} size="large">
        <Card>
          <Row gutter={16}>
            <Col span={6}>
              <Statistic
                title="触发器"
                value={triggers.length}
                prefix={<PlayCircleOutlined />}
              />
            </Col>
            <Col span={6}>
              <Statistic
                title="启用中"
                value={triggers.filter(t => t.enabled).length}
                valueStyle={{ color: '#52c41a' }}
                prefix={<CheckCircleOutlined />}
              />
            </Col>
            <Col span={6}>
              <Statistic
                title="外部订阅"
                value={subscriptions.length}
                valueStyle={{ color: '#1890ff' }}
                prefix={<ApiOutlined />}
              />
            </Col>
            <Col span={6}>
              <Statistic
                title="今日事件"
                value={events.length}
                valueStyle={{ color: '#722ed1' }}
                prefix={<HistoryOutlined />}
              />
            </Col>
          </Row>
        </Card>

        <Card title="CI/CD 自动化说明" size="small">
          <Space direction="vertical" style={{ width: '100%' }}>
            <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 2 }}>
              <li>
                <Text strong>自动触发器</Text>：当 Registry 收到 push/pull/delete 事件时，自动执行漏洞扫描、镜像复制等动作
              </li>
              <li>
                <Text strong>外部订阅</Text>：配置外部系统（Jenkins、GitLab CI、GitHub Actions 等）的回调地址，事件发生时自动通知
              </li>
              <li>
                <Text strong>事件日志</Text>：查看所有 Webhook 事件的处理记录和执行结果
              </li>
            </ul>
          </Space>
        </Card>

        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}
        />

        <Modal
          title={
            <Space>
              <ApiOutlined />
              <span>{editingSub ? '编辑 Webhook 订阅' : '添加 Webhook 订阅'}</span>
            </Space>
          }
          open={subModalVisible}
          onCancel={() => {
            setSubModalVisible(false);
            subForm.resetFields();
            setEditingSub(null);
          }}
          onOk={() => subForm.submit()}
          okText={editingSub ? '更新' : '添加'}
          cancelText="取消"
          width={600}
        >
          <Form
            form={subForm}
            layout="vertical"
            onFinish={handleSubSubmit}
            initialValues={{ eventTypes: [], pattern: '.*', timeout: 10000 }}
          >
            <Form.Item
              name="name"
              label="订阅名称"
              rules={[{ required: true, message: '请输入订阅名称' }]}
            >
              <Input placeholder="如：Jenkins CI 通知" />
            </Form.Item>

            <Form.Item
              name="url"
              label="回调 URL"
              rules={[
                { required: true, message: '请输入回调 URL' },
                { 
                  pattern: /^https?:\/\/.+/, 
                  message: '请输入有效的 URL（以 http:// 或 https:// 开头）' 
                }
              ]}
              extra="Registry 事件将 POST 到此地址"
            >
              <Input placeholder="https://jenkins.example.com/webhook" />
            </Form.Item>

            <Form.Item
              name="eventTypes"
              label="事件类型"
              extra="不选则监听所有事件"
            >
              <Select mode="multiple" placeholder="选择要监听的事件">
                {eventTypes.map(type => (
                  <Option key={type} value={type}>
                    {EVENT_TYPE_LABELS[type]?.label || type}
                  </Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item
              name="pattern"
              label="镜像过滤（正则）"
              extra="匹配镜像仓库路径，如 ^prod/ 仅匹配生产环境镜像"
            >
              <Input placeholder=".*" />
            </Form.Item>

            <Divider orientation="left">认证信息（可选）</Divider>

            <Form.Item
              name="username"
              label="用户名"
            >
              <Input placeholder="基础认证用户名" />
            </Form.Item>

            <Form.Item
              name="password"
              label="密码"
            >
              <Input.Password placeholder="基础认证密码" />
            </Form.Item>

            <Form.Item
              name="secret"
              label="签名密钥"
              extra="用于验证 Webhook 请求来源"
            >
              <Input.Password placeholder="Webhook secret" />
            </Form.Item>

            <Form.Item
              name="timeout"
              label="请求超时（毫秒）"
            >
              <InputNumber min={1000} max={60000} style={{ width: '100%' }} />
            </Form.Item>
          </Form>
        </Modal>

        <Modal
          title={
            <Space>
              <PlayCircleOutlined />
              <span>{editingTrigger ? '编辑触发器' : '添加触发器'}</span>
            </Space>
          }
          open={triggerModalVisible}
          onCancel={() => {
            setTriggerModalVisible(false);
            triggerForm.resetFields();
            setEditingTrigger(null);
          }}
          onOk={() => triggerForm.submit()}
          okText={editingTrigger ? '更新' : '添加'}
          cancelText="取消"
          width={550}
        >
          <Form
            form={triggerForm}
            layout="vertical"
            onFinish={handleTriggerSubmit}
            initialValues={{ enabled: true, pattern: '.*' }}
          >
            <Form.Item
              name="name"
              label="触发器名称"
              rules={[{ required: true, message: '请输入触发器名称' }]}
            >
              <Input placeholder="如：生产环境自动复制" />
            </Form.Item>

            <Form.Item
              name="description"
              label="描述"
            >
              <TextArea rows={2} placeholder="触发器的作用说明" />
            </Form.Item>

            <Form.Item
              name="eventType"
              label="触发事件"
              rules={[{ required: true, message: '请选择触发事件' }]}
            >
              <Select placeholder="选择监听的事件">
                {eventTypes.map(type => (
                  <Option key={type} value={type}>
                    {EVENT_TYPE_LABELS[type]?.label || type}
                  </Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item
              name="action"
              label="执行动作"
              rules={[{ required: true, message: '请选择执行动作' }]}
            >
              <Select placeholder="选择要执行的动作">
                {actionTypes.map(action => (
                  <Option key={action} value={action}>
                    {ACTION_TYPE_LABELS[action]?.label || action}
                  </Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item
              name="pattern"
              label="镜像过滤（正则）"
              extra="匹配镜像仓库路径"
            >
              <Input placeholder=".*" />
            </Form.Item>

            <Form.Item
              name="enabled"
              label="启用状态"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
          </Form>
        </Modal>

        <Modal
          title={
            <Space>
              <EyeOutlined />
              <span>事件详情</span>
            </Space>
          }
          open={eventDetailVisible}
          onCancel={() => {
            setEventDetailVisible(false);
            setSelectedEvent(null);
          }}
          footer={[
            <Button key="close" onClick={() => setEventDetailVisible(false)}>
              关闭
            </Button>
          ]}
          width={700}
        >
          {selectedEvent && (
            <Space direction="vertical" style={{ width: '100%' }}>
              <Card size="small" title="基本信息">
                <Row>
                  <Col span={12}>
                    <p><Text strong>事件类型：</Text>
                      <Tag color={EVENT_TYPE_LABELS[selectedEvent.eventType]?.color}>
                        {EVENT_TYPE_LABELS[selectedEvent.eventType]?.label}
                      </Tag>
                    </p>
                    <p><Text strong>状态：</Text>
                      <Tag color={STATUS_COLORS[selectedEvent.status]}>
                        {STATUS_LABELS[selectedEvent.status]}
                      </Tag>
                    </p>
                    <p><Text strong>镜像：</Text>
                      <Text code>{selectedEvent.repository}{selectedEvent.tag ? `:${selectedEvent.tag}` : ''}</Text>
                    </p>
                  </Col>
                  <Col span={12}>
                    <p><Text strong>时间：</Text>{formatDate(selectedEvent.timestamp)}</p>
                    <p><Text strong>来源：</Text>{selectedEvent.source}</p>
                    {selectedEvent.error && (
                      <p><Text strong>错误：</Text>
                        <Text type="danger">{selectedEvent.error}</Text>
                      </p>
                    )}
                  </Col>
                </Row>
              </Card>

              {selectedEvent.triggers && selectedEvent.triggers.length > 0 && (
                <Card size="small" title="触发动作">
                  <Table
                    size="small"
                    columns={[
                      {
                        title: '动作',
                        dataIndex: 'action',
                        key: 'action',
                        render: (action) => ACTION_TYPE_LABELS[action]?.label || action
                      },
                      {
                        title: '状态',
                        dataIndex: 'status',
                        key: 'status',
                        render: (status) => (
                          <Tag color={status === 'completed' ? 'green' : status === 'failed' ? 'red' : 'gold'}>
                            {status}
                          </Tag>
                        )
                      },
                      {
                        title: '结果',
                        dataIndex: 'error',
                        key: 'error',
                        render: (error) => error ? (
                          <Text type="danger">{error}</Text>
                        ) : (
                          <Text type="secondary">-</Text>
                        )
                      }
                    ]}
                    dataSource={selectedEvent.triggers}
                    rowKey={(t, i) => i}
                    pagination={false}
                  />
                </Card>
              )}
            </Space>
          )}
        </Modal>

        <Modal
          title={
            <Space>
              <PlayCircleOutlined />
              <span>手动触发事件</span>
            </Space>
          }
          open={manualTriggerVisible}
          onCancel={() => {
            setManualTriggerVisible(false);
            manualForm.resetFields();
          }}
          onOk={() => manualForm.submit()}
          okText="触发"
          cancelText="取消"
          width={500}
        >
          <Paragraph type="secondary">
            手动模拟一个 Registry 事件，用于测试触发器和外部订阅是否正常工作。
          </Paragraph>
          <Form
            form={manualForm}
            layout="vertical"
            onFinish={handleManualTrigger}
            initialValues={{ eventType: 'push' }}
          >
            <Form.Item
              name="eventType"
              label="事件类型"
              rules={[{ required: true, message: '请选择事件类型' }]}
            >
              <Select placeholder="选择事件类型">
                {eventTypes.map(type => (
                  <Option key={type} value={type}>
                    {EVENT_TYPE_LABELS[type]?.label || type}
                  </Option>
                ))}
              </Select>
            </Form.Item>

            <Form.Item
              name="repository"
              label="镜像仓库"
              rules={[{ required: true, message: '请输入镜像仓库路径' }]}
            >
              <Input placeholder="如：library/nginx" />
            </Form.Item>

            <Form.Item
              name="tag"
              label="镜像标签"
              rules={[{ required: true, message: '请输入镜像标签' }]}
            >
              <Input placeholder="如：latest" />
            </Form.Item>
          </Form>
        </Modal>
      </Space>
    </AppLayout>
  );
};

export default Webhook;
