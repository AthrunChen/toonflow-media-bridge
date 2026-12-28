# Toonflow Media Bridge（中文指南）

[English](./README.md) | **简体中文**

[![Glama MCP Server Score](https://glama.ai/mcp/servers/AthrunChen/toonflow-media-bridge/badges/score.svg)](https://glama.ai/mcp/servers/AthrunChen/toonflow-media-bridge)
[![Official MCP Registry](https://img.shields.io/badge/MCP%20Registry-Active-2563eb)](https://registry.modelcontextprotocol.io/v0.1/servers?search=toonflow-media-bridge)

零依赖开源命令行工具与官方 MCP Server，连接 **[Toonflow](https://github.com/HBAI-Ltd/Toonflow-app)**（MIT）与 AI 漫剧/短剧分镜工作流到**统一文本、生图与异步视频接口**——支持角色外观锁定、零成本视频渲染询价（`/v1/videos/estimate`）、离线 SVG 预览、SHA-256 断点续传与 `Idempotency-Key` + `X-Max-Cost` 预算护栏。

> Node.js 20+ 开箱即用（零 `npm install`），默认接入 [Ainestra Cloud](https://ainestracloud.com/zh-hans/?utm_source=github&utm_medium=oss&utm_campaign=toonflow-media-bridge)（`https://api.ainestracloud.com/v1` — 单 Key 统一调用编剧大模型、4K 生图与 Seedance / Kling / Veo / Wan / MiniMax 异步视频；详见[接口文档](https://docs.ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=toonflow-media-bridge)），亦可通过 `--base-url` 指向任意 HTTPS OpenAI 兼容网关。

## 开箱即用 1-Click 短剧与动画模板（`templates/`）

| 模板文件 | 画面比例 | 镜头数 | 适用场景 |
| --- | --- | --- | --- |
| [`templates/cyberpunk-rooftop-ep01.episode.json`](./templates/cyberpunk-rooftop-ep01.episode.json) | `9:16` | 6 镜 (30s) | 竖屏漫剧/短剧第 1 集（双角色外观锁定 + Seedance 720p） |
| [`templates/wuxia-anime-pv-16x9.episode.json`](./templates/wuxia-anime-pv-16x9.episode.json) | `16:9` | 5 镜 (24s) | 国风武侠动画 PV 预告（Kling 1080p + 统一水墨光影锁） |

```bash
# 1. 编译角色锁定提示词并查看出片前费用预估（零 Key 可跑）
node bin/toonflow-media-bridge.mjs compile templates/cyberpunk-rooftop-ep01.episode.json --out ./ep01.compiled.json
node bin/toonflow-media-bridge.mjs estimate templates/cyberpunk-rooftop-ep01.episode.json

# 2. 零成本离线 SVG 分镜预览
node bin/toonflow-media-bridge.mjs render templates/cyberpunk-rooftop-ep01.episode.json --out-dir ./ep01-renders --dry-run

# 3. 填入 Ainestra API Key 一键出实图 + 异步视频任务（断点续传防重复扣费）
AINESTRA_API_KEY="<YOUR_API_KEY>" \
  node bin/toonflow-media-bridge.mjs render templates/cyberpunk-rooftop-ep01.episode.json --out-dir ./ep01-renders --include-video
```

> 获取统一多模态 API Key：[注册 Ainestra Cloud](https://ainestracloud.com/zh-hans/?utm_source=github&utm_medium=oss&utm_campaign=toonflow-media-bridge) · [查看公开模型定价](https://ainestracloud.com/zh-hans/pricing/?utm_source=github&utm_medium=oss&utm_campaign=toonflow-media-bridge)

## MCP 内置 3 套预算守护 Studio 提示词（`prompts/list`）

已在 **Official MCP Registry** 正式上架（`io.github.AthrunChen/toonflow-media-bridge`），支持 MCP `2025-03-26` 的 **3 个只读工具** + **3 套短剧制作工作流提示词**：

- `short_drama_episode_studio`：6 镜 9:16 竖屏短剧单集流（预设 → 角色锁定编译 → 出片询价 → 离线预览 → 限额实片渲染）。
- `anime_pv_trailer_pipeline`：5 镜 16:9 动画 PV 预告流（Seedance / Kling / Veo 预估 + 角色锚点锁定）。
- `brand_story_micro_film`：5 镜品牌微电影商业分镜流（幂等 `Idempotency-Key` + `X-Max-Cost` 预算保护）。

## 一键粘贴客户端配置（`configs/`）

- Claude Desktop：[`configs/claude-desktop.json`](./configs/claude-desktop.json)
- Cursor：[`configs/cursor-mcp.json`](./configs/cursor-mcp.json)
- Cline：[`configs/cline-mcp.json`](./configs/cline-mcp.json)
- Docker 多架构容器（GHCR `linux/amd64` + `linux/arm64`）：[`configs/docker-ghcr-mcp.json`](./configs/docker-ghcr-mcp.json)

## 离线测试

```bash
npm test
```

## 协议

MIT © 2026 AthrunChen
