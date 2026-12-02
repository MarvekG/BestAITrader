# 天枢智投 (Best-AI-Trader)

天枢智投是面向 A 股的 AI 投研与模拟交易系统：把金融数据工程、工具增强型 Agent、多智能体辩论、PM 决策、长期记忆、后验经验复盘和模拟撮合串成可审计、可持续进化的闭环。

它不是把行情表包成聊天机器人的 demo，而是让 LLM 在真实数据、专业分工、工具证据和交易账本中工作，并把每次判断的过程与结果留存下来，供复盘和迭代。

> 风险说明：本项目用于研究、开发和模拟交易，不构成任何投资建议。真实交易前请自行验证数据、策略和风险。
> 项目不附带任何第三方行情、新闻、搜索或金融数据授权；启用相关数据源前，请自行确认服务条款、缓存限制和再分发限制。

[系统示例](https://github.com/MarvekG/BestAITrader/wiki/%E7%B3%BB%E7%BB%9F%E7%A4%BA%E4%BE%8B)

## 系统架构

![天枢智投系统架构：浏览器经 Nginx 进入 FastAPI 应用层，后端依赖 AI 基础设施、数据层与外部数据源](./docs/assets/architecture.svg)

- **接入层**：React 18 前端经 Nginx 统一入口访问后端；WebSocket 先通过已鉴权 HTTP 换取一次性 ticket，再订阅任务和行情事件。
- **应用层**：FastAPI 提供 REST API、异步任务和 WebSocket 网关；AI 投研引擎用 LangGraph 编排数据获取、专业分析、多空辩论和 PM 决策，并与选股、复盘、交易账本和数据工程协同。
- **AI 基础设施**：LiteLLM Proxy 统一模型网关；Python 沙箱在 AST 校验后执行受限计算；WebFetch 负责网页渲染、抓取和 PDF 解析。
- **数据层**：PostgreSQL 承载业务数据、AI 会话、记忆文档和交易账本；Redis 承担缓存、任务通知和实时事件。
- **外部依赖**：LLM 服务商、Tushare、新闻/搜索源、交易所与政府网站按需接入，不随项目分发。

## 核心能力

- **多智能体投研**：新闻、政策、情绪、基本面、技术面、资金流和风控分析师并行产出证据，多头、空头与 PM 在结构化工作流中辩论和收敛，而不是单次 prompt 猜涨跌。
- **可审计的结构化决策**：PM 输出动作、理由、信心、仓位、风险和交易参数；session、message、task、order、memory 与 WebSocket 事件全程留痕，前端可实时查看和回放。
- **交互式 AI 选股**：自然语言需求先生成可确认的研究计划，再进入 Deep Research 工具循环，输出推荐、观察名单、淘汰候选和证据缺口，不直接构建持仓组合。
- **长期记忆**：一用户一股票一份 Markdown 活文档，索引常驻 prompt、全文按需读取；写入带乐观版本锁和容量上限，token 成本可控。
- **后验经验复盘**：用决策后的真实价格路径检验 PM 判断，归因 5/20/60 日收益、回撤和相对表现，把可复用规则通过 `write_memory` 写回长期记忆。
- **模拟交易引擎**：手动、API 和 AI 下单统一进入 `TradingService` 与 `TradingEngine`，覆盖账户、订单、成交、持仓、费用、A 股一手、T+1 和 FIFO 批次账本；普通分析师不能直接下单。
- **A 股数据工程**：Ingestor 插件自动发现、数据源 failover、DataFrame 去重与 PostgreSQL upsert，调度器错峰刷新行情、财务、资金流、龙虎榜、北向和估值等数据。
- **可观测与运维**：异步任务、Redis 通知、WebSocket 资源订阅、结构化日志、LLM 用量统计、Prompt 静态查看和系统自检覆盖主要依赖。

## 快速开始

```bash
git clone https://github.com/MarvekG/BestAITrader.git
cd BestAITrader
python3 deploy.py
```

部署脚本会交互式生成 `backend/.env`、`litellm/config.yaml` 等本地配置，校验 LLM Key 后拉起全套 Docker Compose 服务。启动后访问 `http://localhost`，LiteLLM 管理端位于 `http://localhost:4000/ui`。

完整环境变量、启动停止、数据库迁移和排障见 [部署指南](./docs/002-deployment.md)；Windows 用户可参考 [WSL2 Docker Engine 部署指南](./docs/004-windows-wsl-docker-engine-deployment.md)。

## 技术栈

- **后端**：Python 3.11+、FastAPI、SQLAlchemy、Alembic、LangGraph / LangChain、APScheduler
- **数据与模型**：PostgreSQL 17、Redis 7、LiteLLM Proxy
- **前端**：React 18、TypeScript、Vite、Ant Design 5
- **运行环境**：Docker Compose、Nginx、独立 Sandbox（Deno + Pyodide）、独立 WebFetch 服务

## 文档导航

- [Backend Capability Map](./backend/app/README.md)：后端高级能力、技术点和实现路径总览。
- [LLM Debate Engine](./backend/app/ai/llm_engine/README.md)：多 Agent 工作流、节点职责、状态流转和持久化。
- [Trading Architecture](./backend/app/trading/README.md)：交易链路、T+1、账本和止损字段行为。
- [Experience Review System](./backend/app/ai/experience/README.md)：后验复盘、市场结果校验、事件流和记忆写入。
- [单文档记忆系统设计](./docs/improvements/009-single-document-memory-design.md)：长期记忆的存储、读写协议和并发/容量约束。
- [Skills Loader Integration Guide](./backend/app/ai/agentic/skills_loader/README.md)：新增 Skills、references 和 scripts。
- [News Plugins Integration Guide](./backend/app/ai/agentic/tooling/news_plugins/README.md)：替换新闻插件库、开发新闻源并验证 `search_news`。

## 致敬与来源说明

天枢智投（Best-AI-Trader）在多智能体投研工作流的学习和设计过程中，受到
[TradingAgents-CN](https://github.com/hsliuping/TradingAgents-CN) 的启发。感谢 `hsliuping/TradingAgents-CN`
对 TradingAgents 思路在中文社区的传播、中文化实践和工程化探索。

本项目围绕 A 股投研、长期记忆、后验经验复盘、模拟交易和可审计前端体验做独立实现与扩展。上述致敬不改变
天枢智投的源码开放许可定位，也不代表项目之间存在官方从属或授权关系。

## 许可定位

本项目采用 [MIT License](./LICENSE)，允许商业和非商业用途，包括使用、复制、修改、合并、出版发行、散布、再许可和/或销售本软件的副本。

请同时阅读 [Legal And Compliance Notice](./LEGAL.md)、[Data Source Policy](./DATA_SOURCES.md)、[Security Policy](./SECURITY.md) 和 [Contributing](./CONTRIBUTING.md)。

## 友链

[![LinuxDo](https://img.shields.io/badge/社区-LinuxDo-blue?style=for-the-badge)](https://linux.do/)
