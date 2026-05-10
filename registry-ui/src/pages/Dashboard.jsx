import React, { useState, useEffect } from 'react';
import { 
  Row, 
  Col, 
  Card, 
  Table, 
  Button, 
  Space, 
  Input, 
  Tag, 
  Modal, 
  Popconfirm, 
  message,
  Spin,
  Descriptions,
  Empty,
  Badge,
  Tooltip,
  Typography,
  Progress,
  Statistic,
  Alert,
  Table as AntdTable
} from 'antd';
import { 
  SyncOutlined, 
  DeleteOutlined, 
  EyeOutlined, 
  SearchOutlined,
  ContainerOutlined,
  TagsOutlined,
  HddOutlined,
  InfoCircleOutlined,
  SafetyOutlined,
  ScanOutlined,
  BugOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  ReloadOutlined
} from '@ant-design/icons';
import AppLayout from '../components/Layout';
import { registryAPI } from '../utils/api';
import { formatBytes, formatDate, shortenDigest } from '../utils/helpers';

const { Title, Text, Link } = Typography;

const SEVERITY_COLORS = {
  CRITICAL: { color: '#ff4d4f', bgColor: '#fff1f0' },
  HIGH: { color: '#fa8c16', bgColor: '#fff7e6' },
  MEDIUM: { color: '#faad14', bgColor: '#fffbe6' },
  LOW: { color: '#52c41a', bgColor: '#f6ffed' },
  UNKNOWN: { color: '#8c8c8c', bgColor: '#fafafa' },
  NONE: { color: '#52c41a', bgColor: '#f6ffed' }
};

const SEVERITY_LABELS = {
  CRITICAL: '严重',
  HIGH: '高危',
  MEDIUM: '中危',
  LOW: '低危',
  UNKNOWN: '未知',
  NONE: '无'
};

const Dashboard = () => {
  const [repositories, setRepositories] = useState([]);
  const [filteredRepositories, setFilteredRepositories] = useState([]);
  const [selectedRepo, setSelectedRepo] = useState(null);
  const [tags, setTags] = useState([]);
  const [tagDetails, setTagDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tagsLoading, setTagsLoading] = useState(false);
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [healthStatus, setHealthStatus] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [stats, setStats] = useState({ totalRepos: 0, totalTags: 0 });
  
  const [scanResults, setScanResults] = useState(new Map());
  const [scanningTags, setScanningTags] = useState(new Set());
  const [scanModalVisible, setScanModalVisible] = useState(false);
  const [currentScanResult, setCurrentScanResult] = useState(null);
  const [currentScanningTag, setCurrentScanningTag] = useState(null);

  const checkHealth = async () => {
    try {
      const response = await registryAPI.getHealth();
      setHealthStatus(response.data);
    } catch (error) {
      setHealthStatus({ success: false, message: '无法检查健康状态' });
    }
  };

  const fetchRepositories = async () => {
    setLoading(true);
    try {
      const response = await registryAPI.getRepositories();
      const repos = response.data.repositories || [];
      setRepositories(repos);
      setFilteredRepositories(repos);
      setStats(prev => ({ ...prev, totalRepos: repos.length }));
      
      let totalTags = 0;
      for (const repo of repos.slice(0, 10)) {
        try {
          const tagResponse = await registryAPI.getTags(repo);
          totalTags += (tagResponse.data.tags || []).length;
        } catch (e) {
        }
      }
      setStats(prev => ({ ...prev, totalTags }));
    } catch (error) {
      message.error('获取镜像列表失败');
    } finally {
      setLoading(false);
    }
  };

  const fetchTags = async (repository) => {
    setTagsLoading(true);
    try {
      const response = await registryAPI.getTags(repository);
      const tagsList = (response.data.tags || []).reverse();
      setTags(tagsList);
      setSelectedRepo(repository);
    } catch (error) {
      message.error('获取标签列表失败');
    } finally {
      setTagsLoading(false);
    }
  };

  const showTagDetails = async (tag) => {
    try {
      const response = await registryAPI.getTagDetails(selectedRepo, tag);
      setTagDetails(response.data);
      setDetailsModalVisible(true);
    } catch (error) {
      message.error('获取标签详情失败');
    }
  };

  const handleDeleteTag = async (tag) => {
    try {
      await registryAPI.deleteTag(selectedRepo, tag);
      message.success(`成功删除 ${selectedRepo}:${tag}`);
      await fetchTags(selectedRepo);
      if (detailsModalVisible) {
        setDetailsModalVisible(false);
      }
    } catch (error) {
      message.error('删除标签失败，请确保 Registry 已启用删除功能');
    }
  };

  const handleSearch = (value) => {
    setSearchText(value);
    if (!value) {
      setFilteredRepositories(repositories);
    } else {
      const filtered = repositories.filter(repo => 
        repo.toLowerCase().includes(value.toLowerCase())
      );
      setFilteredRepositories(filtered);
    }
  };

  const startScan = async (repository, tag) => {
    const tagKey = `${repository}:${tag}`;
    
    if (scanningTags.has(tagKey)) {
      message.warning('该标签正在扫描中，请稍候');
      return;
    }

    setScanningTags(prev => new Set([...prev, tagKey]));
    setCurrentScanningTag(tagKey);

    try {
      const response = await registryAPI.scanTag(repository, tag);
      
      if (response.data.success) {
        const result = response.data;
        setScanResults(prev => {
          const newMap = new Map(prev);
          newMap.set(tagKey, result);
          return newMap;
        });
        
        setCurrentScanResult(result);
        setScanModalVisible(true);
        message.success('漏洞扫描完成');
      } else {
        message.error(response.data.message || '扫描失败');
      }
    } catch (error) {
      if (error.response?.status === 202) {
        message.info('扫描正在进行中，请稍后查看结果');
      } else {
        message.error('启动扫描失败，请确保 Docker 环境配置正确');
      }
    } finally {
      setScanningTags(prev => {
        const newSet = new Set(prev);
        newSet.delete(tagKey);
        return newSet;
      });
      setCurrentScanningTag(null);
    }
  };

  const viewScanResult = (tag) => {
    const tagKey = `${selectedRepo}:${tag}`;
    const result = scanResults.get(tagKey);
    
    if (result) {
      setCurrentScanResult(result);
      setScanModalVisible(true);
    } else {
      startScan(selectedRepo, tag);
    }
  };

  const renderSeverityBadge = (severity, count) => {
    const severityInfo = SEVERITY_COLORS[severity] || SEVERITY_COLORS.UNKNOWN;
    return (
      <Tag 
        style={{ 
          backgroundColor: severityInfo.bgColor, 
          borderColor: severityInfo.color,
          color: severityInfo.color,
          fontWeight: 'bold',
          fontSize: '12px',
          margin: 0,
          minWidth: '60px',
          textAlign: 'center'
        }}
      >
        {count}
      </Tag>
    );
  };

  const renderScanStatus = (tag) => {
    const tagKey = `${selectedRepo}:${tag}`;
    const isScanning = scanningTags.has(tagKey);
    const scanResult = scanResults.get(tagKey);

    if (isScanning) {
      return (
        <Space>
          <Spin size="small" />
          <Text type="secondary">扫描中...</Text>
        </Space>
      );
    }

    if (scanResult) {
      const maxSeverity = scanResult.maxSeverity || 'NONE';
      const severityInfo = SEVERITY_COLORS[maxSeverity];
      
      return (
        <Badge 
          count={scanResult.totalVulnerabilities} 
          style={{ backgroundColor: severityInfo?.color }}
          showZero
        />
      );
    }

    return <Text type="secondary">-</Text>;
  };

  useEffect(() => {
    checkHealth();
    fetchRepositories();
  }, []);

  const repoColumns = [
    {
      title: '镜像名称',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <Text strong>{text}</Text>,
      ellipsis: true
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      render: (_, record) => (
        <Button 
          type="link" 
          onClick={() => fetchTags(record.name)}
          icon={<TagsOutlined />}
        >
          查看标签
        </Button>
      )
    }
  ];

  const tagColumns = [
    {
      title: '标签名',
      dataIndex: 'tag',
      key: 'tag',
      render: (text) => <Tag color="blue">{text}</Tag>
    },
    {
      title: '漏洞状态',
      key: 'scanStatus',
      width: 100,
      render: (_, record) => renderScanStatus(record.tag)
    },
    {
      title: '操作',
      key: 'action',
      width: 280,
      render: (_, record) => {
        const tagKey = `${selectedRepo}:${record.tag}`;
        const isScanning = scanningTags.has(tagKey);
        const hasResult = scanResults.has(tagKey);
        
        return (
          <Space>
            <Button 
              type="link" 
              size="small" 
              icon={<EyeOutlined />}
              onClick={() => showTagDetails(record.tag)}
            >
              详情
            </Button>
            <Button 
              type="link" 
              size="small" 
              icon={hasResult ? <BugOutlined /> : <ScanOutlined />}
              onClick={() => viewScanResult(record.tag)}
              loading={isScanning}
              style={{ color: hasResult ? '#1890ff' : undefined }}
            >
              {hasResult ? '扫描结果' : '漏洞扫描'}
            </Button>
            {hasResult && (
              <Button 
                type="link" 
                size="small" 
                icon={<ReloadOutlined />}
                onClick={() => startScan(selectedRepo, record.tag)}
                loading={isScanning}
              >
                重新扫描
              </Button>
            )}
            <Popconfirm
              title={`确认删除标签 ${record.tag}?`}
              description="此操作不可恢复，请确认是否继续？"
              onConfirm={() => handleDeleteTag(record.tag)}
              okText="确认删除"
              cancelText="取消"
              okButtonProps={{ danger: true }}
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
        );
      }
    }
  ];

  const vulnColumns = [
    {
      title: '严重程度',
      dataIndex: 'severity',
      key: 'severity',
      width: 100,
      render: (severity) => {
        const severityInfo = SEVERITY_COLORS[severity];
        return (
          <Tag 
            style={{ 
              backgroundColor: severityInfo?.bgColor, 
              borderColor: severityInfo?.color,
              color: severityInfo?.color,
              fontWeight: 'bold'
            }}
          >
            {SEVERITY_LABELS[severity] || severity}
          </Tag>
        );
      },
      filters: [
        { text: '严重', value: 'CRITICAL' },
        { text: '高危', value: 'HIGH' },
        { text: '中危', value: 'MEDIUM' },
        { text: '低危', value: 'LOW' }
      ],
      onFilter: (value, record) => record.severity === value
    },
    {
      title: '漏洞编号',
      dataIndex: 'vulnerabilityId',
      key: 'vulnerabilityId',
      width: 150,
      render: (id) => <Text code>{id}</Text>
    },
    {
      title: '标题',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true
    },
    {
      title: '受影响包',
      dataIndex: 'packageName',
      key: 'packageName',
      width: 120
    },
    {
      title: '当前版本',
      dataIndex: 'installedVersion',
      key: 'installedVersion',
      width: 100
    },
    {
      title: '修复版本',
      dataIndex: 'fixedVersion',
      key: 'fixedVersion',
      width: 100,
      render: (version) => (
        version === '-' ? <Text type="secondary">-</Text> : <Text type="success">{version}</Text>
      )
    }
  ];

  return (
    <AppLayout>
      <Space direction="vertical" style={{ width: '100%' }} size="large">
        <Card>
          <Row gutter={16}>
            <Col span={6}>
              <div className="stats-card">
                <div className="stats-value">{stats.totalRepos}</div>
                <div className="stats-label">
                  <ContainerOutlined style={{ marginRight: 4 }} />
                  镜像仓库
                </div>
              </div>
            </Col>
            <Col span={6}>
              <div className="stats-card">
                <div className="stats-value">{stats.totalTags}</div>
                <div className="stats-label">
                  <TagsOutlined style={{ marginRight: 4 }} />
                  标签数量
                </div>
              </div>
            </Col>
            <Col span={6}>
              <div className="stats-card">
                <div className="stats-value">
                  <Badge 
                    status={healthStatus?.success ? 'success' : 'error'} 
                    text={healthStatus?.success ? '正常' : '异常'}
                  />
                </div>
                <div className="stats-label">
                  <HddOutlined style={{ marginRight: 4 }} />
                  Registry 状态
                </div>
              </div>
            </Col>
            <Col span={6}>
              <div className="stats-card">
                <Tooltip title={healthStatus?.registryUrl}>
                  <div className="stats-value" style={{ fontSize: '14px', color: '#666' }}>
                    {healthStatus?.registryUrl || '-'}
                  </div>
                </Tooltip>
                <div className="stats-label">
                  <InfoCircleOutlined style={{ marginRight: 4 }} />
                  Registry 地址
                </div>
              </div>
            </Col>
          </Row>
        </Card>

        <Row gutter={16}>
          <Col span={selectedRepo ? 10 : 24}>
            <Card 
              title={
                <Space>
                  <ContainerOutlined />
                  <span>镜像列表</span>
                </Space>
              }
              extra={
                <Space>
                  <Input
                    className="search-input"
                    placeholder="搜索镜像..."
                    prefix={<SearchOutlined />}
                    value={searchText}
                    onChange={(e) => handleSearch(e.target.value)}
                    allowClear
                  />
                  <Button 
                    icon={<SyncOutlined />} 
                    onClick={fetchRepositories}
                    loading={loading}
                  >
                    刷新
                  </Button>
                </Space>
              }
            >
              <Spin spinning={loading}>
                {filteredRepositories.length > 0 ? (
                  <Table
                    dataSource={filteredRepositories.map(name => ({ name, key: name }))}
                    columns={repoColumns}
                    pagination={{ pageSize: 10 }}
                    rowKey="name"
                  />
                ) : (
                  <Empty description="暂无镜像仓库" />
                )}
              </Spin>
            </Card>
          </Col>

          {selectedRepo && (
            <Col span={14}>
              <Card 
                title={
                  <Space>
                    <TagsOutlined />
                    <span>标签列表</span>
                    <Tag color="green">{selectedRepo}</Tag>
                  </Space>
                }
                extra={
                  <Space>
                    <Button 
                      type="default" 
                      onClick={() => setSelectedRepo(null)}
                    >
                      返回列表
                    </Button>
                    <Button 
                      icon={<SyncOutlined />} 
                      onClick={() => fetchTags(selectedRepo)}
                      loading={tagsLoading}
                    >
                      刷新
                    </Button>
                  </Space>
                }
              >
                <Spin spinning={tagsLoading}>
                  {tags.length > 0 ? (
                    <Table
                      dataSource={tags.map(tag => ({ tag, key: tag }))}
                      columns={tagColumns}
                      pagination={{ pageSize: 10 }}
                      rowKey="tag"
                    />
                  ) : (
                    <Empty description="该镜像暂无标签" />
                  )}
                </Spin>
              </Card>
            </Col>
          )}
        </Row>

        <Modal
          title={
            <Space>
              <EyeOutlined />
              <span>标签详情</span>
              <Tag color="blue">{tagDetails?.tag}</Tag>
            </Space>
          }
          open={detailsModalVisible}
          onCancel={() => setDetailsModalVisible(false)}
          width={700}
          className="detail-modal"
          footer={[
            <Popconfirm
              title="确认删除此标签?"
              description="此操作不可恢复，请确认是否继续？"
              onConfirm={() => tagDetails && handleDeleteTag(tagDetails.tag)}
              okText="确认删除"
              cancelText="取消"
              okButtonProps={{ danger: true }}
              key="delete"
            >
              <Button danger icon={<DeleteOutlined />}>
                删除标签
              </Button>
            </Popconfirm>,
            <Button key="close" onClick={() => setDetailsModalVisible(false)}>
              关闭
            </Button>
          ]}
        >
          {tagDetails && (
            <Space direction="vertical" style={{ width: '100%' }} size="large">
              <div className="detail-section">
                <Title level={5}>基本信息</Title>
                <Descriptions column={1} size="small">
                  <Descriptions.Item label="镜像名称">{tagDetails.name}</Descriptions.Item>
                  <Descriptions.Item label="标签">{tagDetails.tag}</Descriptions.Item>
                  <Descriptions.Item label="摘要">
                    <Text code copyable>{tagDetails.digest}</Text>
                  </Descriptions.Item>
                  <Descriptions.Item label="创建时间">
                    {formatDate(tagDetails.createdAt)}
                  </Descriptions.Item>
                  <Descriptions.Item label="架构">{tagDetails.architecture}</Descriptions.Item>
                  <Descriptions.Item label="操作系统">{tagDetails.os}</Descriptions.Item>
                  <Descriptions.Item label="总大小">
                    {formatBytes(tagDetails.totalSize)}
                  </Descriptions.Item>
                  <Descriptions.Item label="层数">{tagDetails.layers?.length || 0}</Descriptions.Item>
                </Descriptions>
              </div>

              {tagDetails.layers && tagDetails.layers.length > 0 && (
                <div className="detail-section">
                  <Title level={5}>层信息 ({tagDetails.layers.length} 层)</Title>
                  <div className="layer-list">
                    {tagDetails.layers.map((layer, index) => (
                      <div key={index} className="layer-item">
                        <span className="layer-digest" title={layer.digest}>
                          {index + 1}. {shortenDigest(layer.digest)}
                        </span>
                        <span className="layer-size">{formatBytes(layer.size)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Space>
          )}
        </Modal>

        <Modal
          title={
            <Space>
              <SafetyOutlined />
              <span>漏洞扫描结果</span>
              {currentScanResult && (
                <>
                  <Tag color="blue">{currentScanResult.repository}</Tag>
                  <Tag color="green">{currentScanResult.tag}</Tag>
                </>
              )}
            </Space>
          }
          open={scanModalVisible}
          onCancel={() => setScanModalVisible(false)}
          width={900}
          className="scan-modal"
          footer={[
            <Button key="close" onClick={() => setScanModalVisible(false)}>
              关闭
            </Button>
          ]}
        >
          {currentScanResult && (
            <Space direction="vertical" style={{ width: '100%' }} size="large">
              <Card size="small" style={{ background: '#fafafa' }}>
                <Row gutter={[16, 16]}>
                  <Col span={12}>
                    <Space direction="vertical" size="small">
                      <Text type="secondary">扫描时间</Text>
                      <Text strong>{formatDate(currentScanResult.scanTime)}</Text>
                    </Space>
                  </Col>
                  <Col span={12}>
                    <Space direction="vertical" size="small">
                      <Text type="secondary">最高严重级别</Text>
                      <Tag 
                        style={{ 
                          backgroundColor: SEVERITY_COLORS[currentScanResult.maxSeverity]?.bgColor,
                          borderColor: SEVERITY_COLORS[currentScanResult.maxSeverity]?.color,
                          color: SEVERITY_COLORS[currentScanResult.maxSeverity]?.color,
                          fontWeight: 'bold'
                        }}
                      >
                        {SEVERITY_LABELS[currentScanResult.maxSeverity]}
                      </Tag>
                    </Space>
                  </Col>
                </Row>
              </Card>

              <Row gutter={[16, 16]}>
                <Col span={12}>
                  <Card size="small">
                    <Statistic 
                      title="漏洞总数" 
                      value={currentScanResult.totalVulnerabilities}
                      valueStyle={{ 
                        color: currentScanResult.totalVulnerabilities > 0 ? '#ff4d4f' : '#52c41a' 
                      }}
                      prefix={currentScanResult.totalVulnerabilities > 0 ? 
                        <ExclamationCircleOutlined /> : 
                        <CheckCircleOutlined />
                      }
                    />
                  </Card>
                </Col>
                {['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map(severity => (
                  <Col span={6} key={severity}>
                    <Card size="small">
                      <Statistic 
                        title={SEVERITY_LABELS[severity]}
                        value={currentScanResult.summary?.[severity] || 0}
                        valueStyle={{ color: SEVERITY_COLORS[severity]?.color }}
                      />
                    </Card>
                  </Col>
                ))}
              </Row>

              {currentScanResult.totalVulnerabilities === 0 ? (
                <Alert
                  message="太棒了！未发现任何漏洞"
                  description="该镜像经过扫描，未发现已知的安全漏洞。"
                  type="success"
                  showIcon
                  icon={<CheckCircleOutlined />}
                />
              ) : (
                <div>
                  <Alert
                    message={`发现 ${currentScanResult.totalVulnerabilities} 个安全漏洞`}
                    description="请根据漏洞严重程度及时修复。建议优先处理严重和高危漏洞。"
                    type="warning"
                    showIcon
                  />
                  
                  <Card size="small" style={{ marginTop: 16 }}>
                    <Title level={5} style={{ marginBottom: 16 }}>
                      <BugOutlined style={{ marginRight: 8 }} />
                      漏洞详情
                    </Title>
                    <AntdTable
                      columns={vulnColumns}
                      dataSource={currentScanResult.vulnerabilities}
                      rowKey="vulnerabilityId"
                      pagination={{ pageSize: 5 }}
                      size="small"
                      expandable={{
                        expandedRowRender: (record) => (
                          <Space direction="vertical" style={{ width: '100%' }} size="small">
                            <div>
                              <Text strong>描述：</Text>
                              <Text>{record.description || '暂无描述'}</Text>
                            </div>
                            {record.references && record.references.length > 0 && (
                              <div>
                                <Text strong>参考链接：</Text>
                                <ul style={{ margin: 0, paddingLeft: 20 }}>
                                  {record.references.slice(0, 3).map((ref, idx) => (
                                    <li key={idx}>
                                      <Link href={ref} target="_blank">{ref}</Link>
                                    </li>
                                  ))}
                                  {record.references.length > 3 && (
                                    <li>... 还有 {record.references.length - 3} 个链接</li>
                                  )}
                                </ul>
                              </div>
                            )}
                            {record.target && (
                              <div>
                                <Text strong>目标：</Text>
                                <Text code>{record.target}</Text>
                                {record.class && <Text type="secondary"> ({record.class})</Text>}
                              </div>
                            )}
                          </Space>
                        )
                      }}
                    />
                  </Card>
                </div>
              )}
            </Space>
          )}
        </Modal>
      </Space>
    </AppLayout>
  );
};

export default Dashboard;
