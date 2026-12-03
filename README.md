# OpenAPI Gateway Console

轻量级 OpenAI 兼容网关调试台，用于在本地或测试环境统一转发 `/v1/*` 请求、检测上游模型目录、统计首包延迟（TTFT）与流式响应状态。

## 功能概览

- **协议透传**：支持 `/v1/models`、`/v1/chat/completions`、`/v1/responses` 等 OpenAI 兼容路由，保留 SSE 流式响应。
- **连通性探测**：内置 `/api/probe` 与命令行冒烟脚本，返回首包耗时、模型列表与估算用量。
- **零外部依赖**：基于 Node.js 20+ 原生 `http` 与 `fetch` 实现，无需额外构建步骤。

## 快速开始

复制环境变量模板并填入上游配置：

```bash
cp .env.example .env
```

编辑 `.env`：

```ini
PORT=8787
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_API_KEY=sk-your-api-key-here
DEFAULT_MODEL=gpt-6.2-sol
```

启动服务：

```bash
npm start
```

启动后访问 `http://127.0.0.1:8787` 打开控制台，或在客户端将 Base URL 指向 `http://127.0.0.1:8787/v1`。

## 配置加载顺序

`src/config.js` 按以下优先级读取上游配置：

1. 环境变量（`OPENAI_BASE_URL`、`OPENAI_API_KEY`、`DEFAULT_MODEL`）
2. 项目根目录 `.env`
3. `config/gateway.local.json`（本地开发覆盖配置，请勿在生产环境写入真实密钥）

## 常用命令

```bash
npm run dev     # 监听文件变更自动重启
npm run probe   # 运行上游连通性与流式冒烟测试
npm test        # 执行配置与路由单元测试
```

## Docker 部署

```bash
docker compose up -d --build
```

## 目录结构

```text
openapi-gateway-console/
├── config/          # 网关本地/测试配置
├── examples/        # Python / CLI 调用示例
├── public/          # 控制台静态页面
├── scripts/         # 命令行连通性冒烟脚本
├── src/             # 网关服务与上游客户端
└── test/            # 单元测试
```

## License

MIT
