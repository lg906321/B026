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
  InputNumber,
  Tooltip,
  Divider
} from 'antd';
import { 
  RocketOutlined, 
  PlusOutlined, 
  SyncOutlined,
  EditOutlined,
  DeleteOutlined,
  GlobalOutlined,
  EyeOutlined,
  DownloadOutlined,
  ReloadOutlined,
  HistoryOutlined
} from '@ant-design/icons';
import AppLayout from '../components/Layout';
import { helmAPI } from '../utils/api';
import { formatDate } from '../utils/helpers';

const { Title, Text, Paragraph } = Typography;

const STATUS_ICONS = {
  pending: <HistoryOutlined style={{ color: '#faad14' }} />,
  running: <ReloadOutlined style={{ color: '#1890ff' }} />,
  completed: <EyeOutlined style={{ color: '#52c41a' }} />,
  failed: <DeleteOutlined style={{ color: '#ff4d4f' }} />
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

const HelmCharts = () => {
  const [repositories, setRepositories] = useState([]);
  const [localCharts, setLocalCharts] = useState([]);
  const [pushJobs, setPushJobs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form] = Form.useForm();
  const [editingRepo, setEditingRepo] = useState(null);
  const [activeTab, setActiveTab] = useState('repositories');
  
  const [selectedRepo, setSelectedRepo] = useState(null);
  const [repoCharts, setRepoCharts] = useState([]);
  const [repoChartsLoading, setRepoChartsLoading] = useState(false);
  const [chartsModalVisible, setChartsModalVisible] = useState(false);
  
  const [chartDetails, setChartDetails] = useState(null);
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [chartDetailsLoading, setChartDetailsLoading] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [reposRes, localRes, jobsRes] = await Promise.all([
        helmAPI.getRepositories(),
        helmAPI.getLocalCharts(),
        helmAPI.getPushJobs()
      ]);
      
      setRepositories(reposRes.data.data || []);
      setLocalCharts(localRes.data.charts || []);
      setPushJobs(jobsRes.data.data || []);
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
      if (editingRepo) {
        res = await helmAPI.updateRepository(editingRepo.id, values);
      } else {
        res = await helmAPI.addRepository(values);
      }
      
      if (res.data.success) {
        message.success(editingRepo ? 'Chart 仓库更新成功' : 'Chart 仓库添加成功');
        setModalVisible(false);
        form.resetFields();
        setEditingRepo(null);
        fetchData();
      }
    } catch (error) {
      // 错误已在 interceptor 中处理
    }
  };

  const handleEdit = (repo) => {
    setEditingRepo(repo);
    form.setFieldsValue({
      name: repo.name,
      url: repo.url,
      type: repo.type || 'http',
      username: repo.username
    });
    setModalVisible(true);
  };

  const handleDelete = async (id) => {
    try {
      const res = await helmAPI.deleteRepository(id);
      if (res.data.success) {
        message.success('Chart 仓库删除成功');
        fetchData();
      }
    } catch (error) {
      // 错误已在 interceptor 中处理
    }
  };

  const viewRepoCharts = async (repo) => {
    setSelectedRepo(repo);
    setRepoChartsLoading(true);
    setChartsModalVisible(true);
    
    try {
      const res = await helmAPI.getCharts(repo.id);
      if (res.data.success) {
        setRepoCharts(res.data.charts || []);
      }
    } catch (error) {
      // 错误已在 interceptor 中处理
    } finally {
      setRepoChartsLoading(false);
    }
  };

  const viewChartDetails = async (repoId, chartName) => {
    setChartDetailsLoading(true);
    setDetailsModalVisible(true);
    
    try {
      const res = await helmAPI.getChartDetails(repoId, chartName);
      if (res.data.success) {
        setChartDetails(res.data.chart);
      }
    } catch (error) {
      // 错误已在 interceptor 中处理
    } finally {
      setChartDetailsLoading(false);
    }
  };

  const handlePullChart = async (repoId, chartName, version) => {
    try {
      const res = await helmAPI.pullChart(repoId, chartName, version);
      if (res.data.success) {
        message.success(res.data.message);
      }
    } catch (error) {
      // 错误已在 interceptor 中处理
    }
  };

  const repoColumns = [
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
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (type) => <Tag color="blue">{type?.toUpperCase() || 'HTTP'}</Tag>
    },
    {
      title: '认证',
      dataIndex: 'username',
      key: 'username',
      width: 100,
      render: (username) => username ? (
        <Tag color="green">已配置</Tag>
      ) : (
        <Tag color="gray">无需</Tag>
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
            icon={<EyeOutlined />}
            onClick={() => viewRepoCharts(record)}
          >
            浏览 Charts
          </Button>
          <Button 
            type="link" 
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确认删除此 Chart 仓库?"
            description="删除后将无法浏览该仓库的 Charts。"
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

  const chartColumns = [
    {
      title: 'Chart 名称',
      dataIndex: 'name',
      key: 'name',
      width: 200,
      render: (name) => (
        <Space>
          <RocketOutlined style={{ color: '#1890ff' }} />
          <Text strong>{name}</Text>
        </Space>
      )
    },
    {
      title: 'Chart 版本',
      dataIndex: 'version',
      key: 'version',
      width: 120,
      render: (version) => <Tag color="blue">{version}</Tag>
    },
    {
      title: 'App 版本',
      dataIndex: 'appVersion',
      key: 'appVersion',
      width: 120,
      render: (version) => version ? <Text code>{version}</Text> : <Text type="secondary">-</Text>
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (desc) => desc || <Text type="secondary">暂无描述</Text>
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_, record) => (
        <Space>
          <Button 
            type="link" 
            size="small"
            icon={<EyeOutlined />}
            onClick={() => viewChartDetails(selectedRepo.id, record.name)}
          >
            版本列表
          </Button>
          <Tooltip title="下载 Chart 到服务器">
            <Button 
              type="link" 
              size="small"
              icon={<DownloadOutlined />}
              onClick={() => handlePullChart(selectedRepo.id, record.name)}
            >
              下载
            </Button>
          </Tooltip>
        </Space>
      )
    }
  ];

  const jobColumns = [
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status) => (
        <Space>
          {STATUS_ICONS[status]}
          <Tag color={STATUS_COLORS[status]}>
            {STATUS_LABELS[status]}
          </Tag>
        </Space>
      )
    },
    {
      title: 'Chart 路径',
      dataIndex: 'chartPath',
      key: 'chartPath',
      ellipsis: true,
      render: (path) => <Text code>{path}</Text>
    },
    {
      title: '目标仓库',
      dataIndex: 'repository',
      key: 'repository',
      width: 120,
      render: (repo) => repo || <Text type="secondary">charts</Text>
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (date) => formatDate(date)
    }
  ];

  const tabItems = [
    {
      key: 'repositories',
      label: 'Chart 仓库',
      icon: <GlobalOutlined />,
      children: (
        <Card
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
                  setEditingRepo(null);
                  form.resetFields();
                  setModalVisible(true);
                }}
              >
                添加仓库
              </Button>
            </Space>
          }
        >
          <Table
            columns={repoColumns}
            dataSource={repositories}
            rowKey="id"
            loading={loading}
            locale={{ emptyText: <Empty description="暂无 Chart 仓库，点击上方按钮添加" /> }}
            pagination={{ pageSize: 10 }}
          />
        </Card>
      )
    },
    {
      key: 'local',
      label: '本地 Charts',
      icon: <RocketOutlined />,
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
            columns={[
              {
                title: 'Chart 名称',
                dataIndex: 'name',
                key: 'name',
                render: (name) => (
                  <Space>
                    <RocketOutlined style={{ color: '#1890ff' }} />
                    <Text strong>{name}</Text>
                  </Space>
                )
              },
              {
                title: '版本',
                dataIndex: 'version',
                key: 'version',
                render: (version) => <Tag color="blue">{version}</Tag>
              },
              {
                title: 'App 版本',
                dataIndex: 'appVersion',
                key: 'appVersion',
                render: (version) => version || <Text type="secondary">-</Text>
              },
              {
                title: '描述',
                dataIndex: 'description',
                key: 'description',
                ellipsis: true,
                render: (desc) => desc || <Text type="secondary">暂无描述</Text>
              }
            ]}
            dataSource={localCharts}
            rowKey="name"
            loading={loading}
            locale={{ emptyText: <Empty description="暂无本地 Chart，可从远程仓库下载或上传" /> }}
            pagination={{ pageSize: 10 }}
          />
        </Card>
      )
    },
    {
      key: 'jobs',
      label: '推送任务',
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
            columns={jobColumns}
            dataSource={pushJobs}
            rowKey="id"
            loading={loading}
            locale={{ emptyText: <Empty description="暂无推送任务" /> }}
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
            <Col span={8}>
              <Statistic
                title="Chart 仓库"
                value={repositories.length}
                prefix={<GlobalOutlined />}
              />
            </Col>
            <Col span={8}>
              <Statistic
                title="本地 Charts"
                value={localCharts.length}
                valueStyle={{ color: '#1890ff' }}
                prefix={<RocketOutlined />}
              />
            </Col>
            <Col span={8}>
              <Statistic
                title="推送任务"
                value={pushJobs.length}
                valueStyle={{ color: '#52c41a' }}
                prefix={<HistoryOutlined />}
              />
            </Col>
          </Row>
        </Card>

        <Card title="使用说明" size="small">
          <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 2 }}>
            <li>
              <Text strong>Chart 仓库</Text>：添加远程 Helm Chart 仓库（如 Helm Hub、Bitnami 等）
            </li>
            <li>
              <Text strong>本地 Charts</Text>：存储在本地 OCI Registry 中的 Helm Charts
            </li>
            <li>
              <Text strong>推送任务</Text>：查看 Chart 推送到 OCI Registry 的任务记录
            </li>
          </ul>
        </Card>

        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}
        />

        <Modal
          title={
            <Space>
              <GlobalOutlined />
              <span>{editingRepo ? '编辑 Chart 仓库' : '添加 Chart 仓库'}</span>
            </Space>
          }
          open={modalVisible}
          onCancel={() => {
            setModalVisible(false);
            form.resetFields();
            setEditingRepo(null);
          }}
          onOk={() => form.submit()}
          okText={editingRepo ? '更新' : '添加'}
          cancelText="取消"
          width={500}
        >
          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            initialValues={{ type: 'http' }}
          >
            <Form.Item
              name="name"
              label="仓库名称"
              rules={[{ required: true, message: '请输入仓库名称' }]}
              extra="用于识别此 Chart 仓库的友好名称"
            >
              <Input placeholder="如：Bitnami Charts" />
            </Form.Item>

            <Form.Item
              name="url"
              label="仓库 URL"
              rules={[
                { required: true, message: '请输入仓库 URL' },
                { 
                  pattern: /^https?:\/\/.+/, 
                  message: '请输入有效的 URL（以 http:// 或 https:// 开头）' 
                }
              ]}
              extra="Helm Chart 仓库的地址"
            >
              <Input placeholder="如：https://charts.bitnami.com/bitnami" />
            </Form.Item>

            <Form.Item
              name="type"
              label="仓库类型"
              rules={[{ required: true, message: '请选择仓库类型' }]}
            >
              <Select>
                <Select.Option value="http">HTTP/HTTPS</Select.Option>
                <Select.Option value="oci">OCI Registry</Select.Option>
              </Select>
            </Form.Item>

            <Divider orientation="left">私有仓库认证（可选）</Divider>

            <Form.Item
              name="username"
              label="用户名"
            >
              <Input placeholder="Registry 用户名" />
            </Form.Item>

            <Form.Item
              name="password"
              label="密码"
            >
              <Input.Password placeholder="Registry 密码" />
            </Form.Item>
          </Form>
        </Modal>

        <Modal
          title={
            <Space>
              <RocketOutlined />
              <span>浏览 Charts</span>
              <Tag color="blue">{selectedRepo?.name}</Tag>
            </Space>
          }
          open={chartsModalVisible}
          onCancel={() => {
            setChartsModalVisible(false);
            setRepoCharts([]);
            setSelectedRepo(null);
          }}
          footer={[
            <Button key="close" onClick={() => setChartsModalVisible(false)}>
              关闭
            </Button>
          ]}
          width={800}
        >
          <Table
            columns={chartColumns}
            dataSource={repoCharts}
            rowKey="name"
            loading={repoChartsLoading}
            locale={{ emptyText: <Empty description="该仓库暂无 Charts" /> }}
            pagination={{ pageSize: 10 }}
          />
        </Modal>

        <Modal
          title={
            <Space>
              <EyeOutlined />
              <span>Chart 版本列表</span>
              <Tag color="blue">{chartDetails?.name}</Tag>
            </Space>
          }
          open={detailsModalVisible}
          onCancel={() => {
            setDetailsModalVisible(false);
            setChartDetails(null);
          }}
          footer={[
            <Button key="close" onClick={() => setDetailsModalVisible(false)}>
              关闭
            </Button>
          ]}
          width={700}
        >
          {chartDetailsLoading ? (
            <div style={{ textAlign: 'center', padding: '50px' }}>
              <Space>
                <ReloadOutlined spin />
                <Text>加载中...</Text>
              </Space>
            </div>
          ) : chartDetails ? (
            <Space direction="vertical" style={{ width: '100%' }} size="large">
              <Card size="small" title="Chart 信息">
                <p><Text strong>名称：</Text>{chartDetails.name}</p>
                <p><Text strong>最新版本：</Text><Tag color="green">{chartDetails.latestVersion}</Tag></p>
                <p><Text strong>版本数量：</Text>{chartDetails.versions?.length || 0}</p>
              </Card>

              <Card size="small" title="版本历史">
                <Table
                  columns={[
                    {
                      title: 'Chart 版本',
                      dataIndex: 'version',
                      key: 'version',
                      width: 120,
                      render: (version, record, index) => (
                        <Space>
                          <Text strong style={{ color: index === 0 ? '#52c41a' : undefined }}>
                            {version}
                          </Text>
                          {index === 0 && <Tag color="green">最新</Tag>}
                        </Space>
                      )
                    },
                    {
                      title: 'App 版本',
                      dataIndex: 'appVersion',
                      key: 'appVersion',
                      width: 120,
                      render: (version) => version || <Text type="secondary">-</Text>
                    },
                    {
                      title: '描述',
                      dataIndex: 'description',
                      key: 'description',
                      ellipsis: true,
                      render: (desc) => desc || <Text type="secondary">暂无描述</Text>
                    },
                    {
                      title: '操作',
                      key: 'action',
                      width: 100,
                      render: (_, record) => (
                        <Tooltip title={`下载 ${chartDetails.name}:${record.version}`}>
                          <Button 
                            type="link" 
                            size="small"
                            icon={<DownloadOutlined />}
                            onClick={() => handlePullChart(selectedRepo.id, chartDetails.name, record.version)}
                          >
                            下载
                          </Button>
                        </Tooltip>
                      )
                    }
                  ]}
                  dataSource={chartDetails.versions || []}
                  rowKey="version"
                  pagination={{ pageSize: 5 }}
                  size="small"
                />
              </Card>
            </Space>
          ) : null}
        </Modal>
      </Space>
    </AppLayout>
  );
};

export default HelmCharts;
