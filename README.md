# Docker Registry Manager

企业内部 Docker 镜像管理后台，提供直观的 Web 界面来管理 Docker Registry 中的镜像和标签。

## 功能特性

- **用户认证**: 基于 JWT 的用户登录系统
- **镜像浏览**: 查看所有镜像仓库列表
- **标签管理**: 查看镜像的所有标签
- **标签详情**: 查看标签的详细信息（创建时间、架构、大小、层信息等）
- **标签删除**: 删除不需要的旧标签
- **健康检查**: 监控 Docker Registry 连接状态
- **搜索功能**: 快速搜索镜像仓库
- **漏洞扫描**: 使用 Trivy 扫描镜像安全漏洞
- **镜像复制**: 在不同 Registry 之间复制镜像
- **代理缓存**: 配置上游 Registry 代理，自动缓存拉取的镜像
- **Helm Chart 管理**: 管理 Helm Chart 仓库，浏览 Charts，推送到 OCI Registry
- **CI/CD Webhook**: 接收 Registry 事件，自动触发漏洞扫描、镜像复制，通知外部 CI/CD 系统

## 技术栈

### 后端 (registry-api)
- Node.js + Express
- JWT 认证
- Axios (对接 Docker Registry HTTP API)
- Trivy (容器漏洞扫描)
- Skopeo (镜像复制)

### 前端 (registry-ui)
- React 18
- Ant Design (企业级 UI 组件库)
- Vite (构建工具)
- React Router (路由)

## 项目结构

```
.
├── registry-api/          # 后端 API 服务
│   ├── src/
│   │   ├── index.js      # 服务入口
│   │   ├── routes/       # 路由
│   │   │   ├── auth.js   # 认证路由
│   │   │   ├── registry.js # Registry API 路由
│   │   │   ├── replication.js # 镜像复制路由
│   │   │   └── proxy.js  # 代理缓存路由
│   │   ├── services/     # 服务层
│   │   │   ├── registry.js # Registry API 封装
│   │   │   ├── scanner.js # 漏洞扫描服务
│   │   │   ├── replicator.js # 镜像复制服务
│   │   │   └── proxy.js  # 代理缓存服务
│   │   └── middleware/   # 中间件
│   │       ├── auth.js   # JWT 认证
│   │       └── errorHandler.js # 错误处理
│   ├── package.json
│   ├── Dockerfile
│   └── .env.example
├── registry-ui/          # 前端应用
│   ├── src/
│   │   ├── main.jsx      # 应用入口
│   │   ├── App.jsx       # 根组件
│   │   ├── pages/        # 页面
│   │   │   ├── Login.jsx # 登录页
│   │   │   ├── Dashboard.jsx # 镜像管理页面
│   │   │   ├── HelmCharts.jsx # Helm Chart 管理页面
│   │   │   ├── Replication.jsx # 镜像复制页面
│   │   │   ├── ProxyCache.jsx # 代理缓存页面
│   │   │   └── Settings.jsx # 远程 Registry 设置页面
│   │   ├── components/   # 组件
│   │   │   ├── Layout.jsx # 布局组件（含侧边栏导航）
│   │   │   └── ProtectedRoute.jsx # 路由保护
│   │   ├── contexts/     # Context
│   │   │   └── AuthContext.jsx # 认证 Context
│   │   └── utils/        # 工具函数
│   │       ├── api.js    # API 封装
│   │       └── helpers.js # 辅助函数
│   ├── package.json
│   ├── vite.config.js
│   ├── nginx.conf
│   └── Dockerfile
├── docker-compose.yml    # Docker 编排
└── README.md
```

## 快速开始

### 方式一：使用 Docker Compose（推荐）

1. 克隆项目
2. 复制环境变量配置：
```bash
cp registry-api/.env.example registry-api/.env
```

3. 修改 `.env` 文件（可选）：
```env
JWT_SECRET=your-super-secret-jwt-key-change-me
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123
```

4. 启动所有服务：
```bash
docker-compose up -d --build
```

5. 访问应用：
- 前端: http://localhost:8080
- 后端 API: http://localhost:3001
- Docker Registry: http://localhost:5000

### 方式二：本地开发

1. 安装依赖：
```bash
# 安装根目录依赖
npm install

# 安装后端依赖
cd registry-api
npm install
cp .env.example .env

# 安装前端依赖
cd ../registry-ui
npm install
```

2. 启动 Docker Registry（如果没有现成的）：
```bash
docker run -d -p 5000:5000 -e REGISTRY_STORAGE_DELETE_ENABLED=true --name registry registry:2
```

3. 安装必要的工具（后端需要）：
- Docker CLI
- Skopeo
- Trivy

4. 配置环境变量：
编辑 `registry-api/.env`，设置正确的 `REGISTRY_URL`。

> **注意**: 本地开发时，漏洞扫描和镜像复制功能需要确保系统已安装 Docker、Skopeo 和 Trivy。

5. 启动后端：
```bash
cd registry-api
npm run dev
```

6. 启动前端（新终端）：
```bash
cd registry-ui
npm run dev
```

7. 访问应用：
- 前端: http://localhost:3000
- 后端 API: http://localhost:3001

## 默认账号

- 用户名: `admin`
- 密码: `admin123`

## 功能模块

### 1. 镜像管理
- 浏览所有镜像仓库
- 查看镜像的所有标签
- 查看标签详细信息（创建时间、架构、大小、层信息）
- 删除不需要的标签
- 搜索镜像仓库

### 2. 漏洞扫描
- 使用 Trivy 进行漏洞扫描
- 扫描 OS 包和语言特定包漏洞
- 按严重程度分类（严重/高危/中危/低危）
- 查看漏洞详情（CVE 编号、描述、修复版本、参考链接）
- 支持重新扫描

### 3. 镜像复制
- 在不同 Registry 之间复制镜像
- 支持复制单个标签或所有标签
- 实时查看复制进度
- 支持带认证的私有 Registry
- 查看复制任务日志

### 4. 代理缓存
- 配置上游 Registry 代理
- 预设 Docker Hub、GHCR、Quay 等常用 Registry
- 自动缓存从上游拉取的镜像
- 支持优先级排序
- 连接测试功能
- 一键启用/禁用配置

### 5. 远程 Registry 管理
- 添加、编辑、删除远程 Registry
- 支持私有 Registry 认证
- 用于镜像复制功能的源/目标 Registry

## API 文档

### 认证接口

**POST /api/auth/login**
- 登录并获取 JWT token
- 请求体: `{ "username": "admin", "password": "admin123" }`
- 响应: `{ "success": true, "token": "...", "user": { "username": "admin" } }`

**POST /api/auth/verify**
- 验证 token 有效性
- 需要 Authorization header

### Registry 接口

所有接口都需要 JWT 认证。

**GET /api/registry/health**
- 检查 Registry 连接状态

**GET /api/registry/repositories**
- 获取所有镜像仓库列表

**GET /api/registry/repositories/:repository/tags**
- 获取指定镜像的标签列表

**GET /api/registry/repositories/:repository/tags/:tag**
- 获取标签详细信息

**DELETE /api/registry/repositories/:repository/tags/:tag**
- 删除指定标签

### 漏洞扫描接口

**POST /api/registry/scans**
- 创建漏洞扫描任务
- 请求体: `{ "repository": "nginx", "tag": "latest" }`
- 响应: `{ "success": true, "scanId": "uuid" }`

**GET /api/registry/scans/:scanId**
- 查询扫描任务状态和结果

**GET /api/registry/repositories/:repository/tags/:tag/scan**
- 启动扫描并等待结果（最多等待 2 分钟）
- 建议用于前端直接调用

### 镜像复制接口

**GET /api/replication/jobs**
- 获取所有复制任务

**GET /api/replication/jobs/:jobId**
- 获取复制任务详情

**POST /api/replication/jobs**
- 创建镜像复制任务
- 请求体:
```json
{
  "sourceRepository": "nginx",
  "sourceTag": "latest",
  "sourceRegistry": "local",
  "destRepository": "my-nginx",
  "destTag": "v1.0",
  "destRegistry": "registry.example.com:5000",
  "copyAllTags": false
}
```

**GET /api/replication/remote-registries**
- 获取所有远程 Registry

**POST /api/replication/remote-registries**
- 添加远程 Registry
- 请求体: `{ "name": "生产环境", "url": "registry.example.com:5000", "username": "user", "password": "pass" }`

**PUT /api/replication/remote-registries/:id**
- 更新远程 Registry

**DELETE /api/replication/remote-registries/:id**
- 删除远程 Registry

### 代理缓存接口

**GET /api/proxy/status**
- 获取代理缓存状态

**GET /api/proxy/configs**
- 获取所有代理缓存配置

**GET /api/proxy/configs/presets**
- 获取预设 Registry 列表

**POST /api/proxy/configs**
- 添加代理缓存配置

**PUT /api/proxy/configs/:id**
- 更新代理缓存配置

**DELETE /api/proxy/configs/:id**
- 删除代理缓存配置

**POST /api/proxy/configs/:id/toggle**
- 启用/禁用代理缓存配置

**POST /api/proxy/test-connection**
- 测试 Registry 连接

**GET /api/proxy/registry-config**
- 生成 Docker Registry 配置

## 环境变量

### registry-api

| 变量名 | 描述 | 默认值 |
|--------|------|--------|
| PORT | API 服务端口 | 3001 |
| REGISTRY_URL | Docker Registry 地址 | http://localhost:5000 |
| REGISTRY_USERNAME | Registry 用户名（可选） | - |
| REGISTRY_PASSWORD | Registry 密码（可选） | - |
| JWT_SECRET | JWT 签名密钥 | your-super-secret-jwt-key-change-me |
| JWT_EXPIRES_IN | Token 过期时间 | 24h |
| ADMIN_USERNAME | 管理员用户名 | admin |
| ADMIN_PASSWORD | 管理员密码 | admin123 |
| DOCKER_IN_DOCKER | Docker in Docker 模式 | false |
| DOCKER_SOCKET | Docker socket 路径 | /var/run/docker.sock |

## 注意事项

1. **删除功能**: Docker Registry 默认不允许删除操作。需要在 Registry 配置中启用 `REGISTRY_STORAGE_DELETE_ENABLED=true`。

2. **垃圾回收**: 删除标签后，镜像 blob 不会立即删除。需要运行 Registry 的垃圾回收：
```bash
docker exec registry bin/registry garbage-collect /etc/docker/registry/config.yml
```

3. **漏洞扫描**: 
   - 扫描功能需要 Docker 环境支持
   - 首次扫描可能较慢（需要下载 Trivy 镜像和漏洞数据库）
   - 扫描结果在内存中缓存 24 小时

4. **镜像复制**:
   - 需要安装 Skopeo 工具
   - 复制大型镜像可能需要较长时间
   - 支持 Docker in Docker 模式

5. **代理缓存**:
   - Docker Registry 官方支持代理缓存功能
   - 启用后，拉取不存在的镜像会自动从上游拉取并缓存
   - 需要重启 Registry 容器才能应用新配置

6. **安全性**: 生产环境请务必：
   - 修改默认密码
   - 使用强 JWT_SECRET
   - 考虑启用 HTTPS
   - 如果 Registry 需要认证，配置 `REGISTRY_USERNAME` 和 `REGISTRY_PASSWORD`
   - 限制 Docker socket 访问权限

7. **生产部署**: 
   - 建议使用反向代理（Nginx）
   - 启用 HTTPS
   - 配置防火墙规则

## 开发说明

### 后端开发

```bash
cd registry-api
npm run dev  # 启动开发服务器（带热重载）
```

### 前端开发

```bash
cd registry-ui
npm run dev    # 启动开发服务器
npm run build  # 构建生产版本
```

## License

MIT
