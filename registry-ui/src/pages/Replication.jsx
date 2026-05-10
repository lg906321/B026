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
  Switch,
  message,
  Progress,
  Tag,
  Empty,
  Tooltip,
  Popconfirm,
  Typography
} from 'antd';
import { 
  SwapOutlined, 
  PlusOutlined, 
  SyncOutlined,
  EyeOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  LoadingOutlined,
  ReloadOutlined
} from '@ant-design/icons';
import AppLayout from '../components/Layout';
import { replicationAPI, registryAPI } from '../utils/api';
import { formatDate } from '../utils/helpers';

const { Title, Text } = Typography;

const STATUS_ICONS = {
  pending: <ClockCircleOutlined style={{ color: '#faad14' }} />,
  running: <LoadingOutlined style={{ color: '#1890ff' }} />,
  completed: <CheckCircleOutlined style={{ color: '#52c41a' }} />,
  failed: <CloseCircleOutlined style={{ color: '#ff4d4f' }} />
};

const STATUS_COLORS = {
  pending: 'gold',
  running: 'blue',
  completed: 'green',
  failed: 'red'
};

const STATUS_LABELS = {
  pending: '等待中',
  running: '运行中',
  completed: '已完成',
  failed: '失败'
};

const Replication = () => {
  const [jobs, setJobs] = useState([]);
  const [repositories, setRepositories] = useState([]);
  const [remoteRegistries, setRemoteRegistries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form] = Form.useForm();
  const [selectedTags, setSelectedTags] = useState([]);
  const [logModalVisible, setLogModalVisible] = useState(false);
  const [currentJob, setCurrentJob] = useState(null);
  const [pollingInterval, setPollingInterval] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [jobsRes, reposRes, remotesRes] = await Promise.all([
        replicationAPI.getJobs(),
        registryAPI.getRepositories(),
        replicationAPI.getRemoteRegistries()
      ]);
      
      setJobs(jobsRes.data.data || []);
      setRepositories(reposRes.data.repositories || []);
      setRemoteRegistries(remotesRes.data.data || []);
    } catch (error) {
      message.error('获取数据失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const runningJobs = jobs.filter(j => j.status === 'running' || j.status === 'pending');
    
    if (runningJobs.length > 0 && !pollingInterval) {
      const interval = setInterval(async () => {
        try {
          const res = await replicationAPI.getJobs();
          setJobs(res.data.data || []);
          
          const stillRunning = res.data.data?.filter(
            j => j.status === 'running' || j.status === 'pending'
          ) || [];
          
          if (stillRunning.length === 0) {
            clearInterval(interval);
            setPollingInterval(null);
            message.success('所有复制任务已完成');
          }
        } catch (error) {
          console.error('轮询状态失败:', error);
        }
      }, 3000);
      setPollingInterval(interval);
    }

    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval);
        setPollingInterval(null);
      }
    };
  }, [jobs, pollingInterval]);

  const handleRepositoryChange = async (value) => {
    if (!value) {
      setSelectedTags([]);
      return;
    }
    try {
      const res = await registryAPI.getTags(value);
      const tags = res.data.tags || [];
      setSelectedTags(tags);
    } catch (error) {
      message.error('获取标签列表失败');
    }
  };

  const handleSubmit = async (values) => {
    try {
      const res = await replicationAPI.createJob(values);
      if (res.data.success) {
        message.success('复制任务已创建');
        setModalVisible(false);
        form.resetFields();
        fetchData();
      }
    } catch (error) {
      // 错误已在 interceptor 中处理
    }
  };

  const viewJobLogs = (job) => {
    setCurrentJob(job);
    setLogModalVisible(true);
  };

  const jobColumns = [
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status, record) => (
        <Space>
          {STATUS_ICONS[status]}
          <Tag color={STATUS_COLORS[status]}>
            {STATUS_LABELS[status]}
          </Tag>
        </Space>
      )
    },
    {
      title: '源镜像',
      key: 'source',
      width: 250,
      render: (_, record) => (
        <Tooltip title={`${record.sourceRegistry}/${record.sourceRepository}:${record.sourceTag || '全部'}`}>
          <Text code ellipsis style={{ maxWidth: 200 }}>
            {record.sourceRepository}:{record.sourceTag || '全部标签'}
          </Text>
        </Tooltip>
      )
    },
    {
      title: '目标镜像',
      key: 'dest',
      width: 250,
      render: (_, record) => (
        <Tooltip title={`${record.destRegistry}/${record.destRepository}:${record.destTag || '全部'}`}>
          <Text code ellipsis style={{ maxWidth: 200 }}>
            {record.destRepository}:{record.destTag || record.sourceTag || '全部标签'}
          </Text>
        </Tooltip>
      )
    },
    {
      title: '进度',
      dataIndex: 'progress',
      key: 'progress',
      width: 150,
      render: (progress, record) => (
        <Progress 
          percent={progress} 
          size="small"
          status={record.status === 'failed' ? 'exception' : record.status === 'completed' ? 'success' : undefined}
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
      width: 100,
      render: (_, record) => (
        <Button 
          type="link" 
          size="small"
          icon={<EyeOutlined />}
          onClick={() => viewJobLogs(record)}
        >
          日志
        </Button>
      )
    }
  ];

  const registryOptions = [
    { label: '本地 Registry', value: 'local' },
    ...remoteRegistries.map(r => ({
      label: r.name,
      value: r.id
    }))
  ];

  return (
    <AppLayout>
      <Space direction="vertical" style={{ width: '100%' }} size="large">
        <Card
          title={
            <Space>
              <SwapOutlined />
              <Title level={4} style={{ margin: 0 }}>镜像复制任务</Title>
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
                onClick={() => setModalVisible(true)}
              >
                新建复制任务
              </Button>
            </Space>
          }
        >
          <Table
            columns={jobColumns}
            dataSource={jobs}
            rowKey="id"
            loading={loading}
            locale={{ emptyText: <Empty description="暂无复制任务" /> }}
            pagination={{ pageSize: 10 }}
          />
        </Card>

        <Modal
          title={
            <Space>
              <PlusOutlined />
              <span>新建镜像复制任务</span>
            </Space>
          }
          open={modalVisible}
          onCancel={() => {
            setModalVisible(false);
            form.resetFields();
          }}
          onOk={() => form.submit()}
          okText="创建任务"
          cancelText="取消"
          width={700}
        >
          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
          >
            <Card size="small" title="源镜像配置" style={{ marginBottom: 16 }}>
              <Form.Item
                name="sourceRegistry"
                label="源 Registry"
                initialValue="local"
                rules={[{ required: true, message: '请选择源 Registry' }]}
              >
                <Select options={registryOptions} />
              </Form.Item>
              <Form.Item
                name="sourceRepository"
                label="镜像仓库"
                rules={[{ required: true, message: '请选择镜像仓库' }]}
              >
                <Select
                  showSearch
                  placeholder="选择或输入镜像仓库"
                  options={repositories.map(r => ({ label: r, value: r }))}
                  onChange={handleRepositoryChange}
                  allowClear
                />
              </Form.Item>
              <Form.Item
                name="copyAllTags"
                label="复制所有标签"
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
              <Form.Item
                noStyle
                shouldUpdate={(prevValues, currentValues) => prevValues.copyAllTags !== currentValues.copyAllTags}
              >
                {({ getFieldValue }) => 
                  !getFieldValue('copyAllTags') && (
                    <Form.Item
                      name="sourceTag"
                      label="标签"
                      rules={[{ required: true, message: '请选择标签' }]}
                    >
                      <Select
                        placeholder="选择标签"
                        options={selectedTags.map(t => ({ label: t, value: t }))}
                        disabled={selectedTags.length === 0}
                      />
                    </Form.Item>
                  )
                }
              </Form.Item>
              <Form.Item
                noStyle
                shouldUpdate={(prevValues, currentValues) => prevValues.sourceRegistry !== currentValues.sourceRegistry}
              >
                {({ getFieldValue }) => 
                  getFieldValue('sourceRegistry') !== 'local' && (
                    <>
                      <Form.Item
                        name="sourceUsername"
                        label="用户名（可选）"
                      >
                        <Input placeholder="Registry 用户名" />
                      </Form.Item>
                      <Form.Item
                        name="sourcePassword"
                        label="密码（可选）"
                      >
                        <Input.Password placeholder="Registry 密码" />
                      </Form.Item>
                    </>
                  )
                }
              </Form.Item>
            </Card>

            <Card size="small" title="目标镜像配置">
              <Form.Item
                name="destRegistry"
                label="目标 Registry"
                initialValue="local"
                rules={[{ required: true, message: '请选择目标 Registry' }]}
              >
                <Select options={registryOptions} />
              </Form.Item>
              <Form.Item
                name="destRepository"
                label="目标仓库名（留空使用源仓库名）"
              >
                <Input placeholder="如：my-project/new-image" />
              </Form.Item>
              <Form.Item
                name="destTag"
                label="目标标签（留空使用源标签）"
              >
                <Input placeholder="如：v1.0.0" />
              </Form.Item>
              <Form.Item
                noStyle
                shouldUpdate={(prevValues, currentValues) => prevValues.destRegistry !== currentValues.destRegistry}
              >
                {({ getFieldValue }) => 
                  getFieldValue('destRegistry') !== 'local' && (
                    <>
                      <Form.Item
                        name="destUsername"
                        label="用户名（可选）"
                      >
                        <Input placeholder="Registry 用户名" />
                      </Form.Item>
                      <Form.Item
                        name="destPassword"
                        label="密码（可选）"
                      >
                        <Input.Password placeholder="Registry 密码" />
                      </Form.Item>
                    </>
                  )
                }
              </Form.Item>
            </Card>
          </Form>
        </Modal>

        <Modal
          title={
            <Space>
              <EyeOutlined />
              <span>复制任务日志</span>
              <Tag color={currentJob ? STATUS_COLORS[currentJob.status] : 'gray'}>
                {currentJob ? STATUS_LABELS[currentJob.status] : '-'}
              </Tag>
            </Space>
          }
          open={logModalVisible}
          onCancel={() => setLogModalVisible(false)}
          footer={[
            <Button key="close" onClick={() => setLogModalVisible(false)}>
              关闭
            </Button>
          ]}
          width={700}
        >
          {currentJob && (
            <Space direction="vertical" style={{ width: '100%' }} size="large">
              <Card size="small" title="任务信息">
                <p><Text strong>源：</Text>{currentJob.sourceRegistry}/{currentJob.sourceRepository}:{currentJob.sourceTag || '全部'}</p>
                <p><Text strong>目标：</Text>{currentJob.destRegistry}/{currentJob.destRepository}:{currentJob.destTag || currentJob.sourceTag || '全部'}</p>
                <p><Text strong>进度：</Text>{currentJob.progress}%</p>
                {currentJob.error && (
                  <p style={{ color: '#ff4d4f' }}><Text strong>错误：</Text>{currentJob.error}</p>
                )}
              </Card>
              <Card 
                size="small" 
                title="执行日志"
                bodyStyle={{ 
                  background: '#001529', 
                  color: '#fff', 
                  fontFamily: 'monospace',
                  fontSize: '12px',
                  maxHeight: '300px',
                  overflowY: 'auto'
                }}
              >
                {currentJob.logs && currentJob.logs.length > 0 ? (
                  currentJob.logs.map((log, idx) => (
                    <div key={idx} style={{ marginBottom: 4 }}>{log}</div>
                  ))
                ) : (
                  <div style={{ color: '#888' }}>暂无日志</div>
                )}
              </Card>
            </Space>
          )}
        </Modal>
      </Space>
    </AppLayout>
  );
};

export default Replication;
