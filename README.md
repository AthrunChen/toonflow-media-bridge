# Toonflow Media Bridge

**English** | [简体中文](./README.zh-CN.md)

[![Glama MCP Server Score](https://glama.ai/mcp/servers/AthrunChen/toonflow-media-bridge/badges/score.svg)](https://glama.ai/mcp/servers/AthrunChen/toonflow-media-bridge)
[![Official MCP Registry](https://img.shields.io/badge/MCP%20Registry-Active-2563eb)](https://registry.modelcontextprotocol.io/v0.1/servers?search=toonflow-media-bridge)

Zero-dependency CLI and MCP server connecting **[Toonflow](https://github.com/HBAI-Ltd/Toonflow-app)** (MIT) and AI short-drama storyboards to **unified Text, Image, and Async Video APIs** — with **character-sheet visual trait locking**, **zero-cost pre-flight video credit estimation** (`/v1/videos/estimate`), **offline SVG dry-run previews**, and **idempotent resumable batch rendering** (`Idempotency-Key` + SHA-256 checkpoint state).

> Runs on Node.js 20+ with **zero `npm install`**. Defaults to [Ainestra Cloud](https://ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=toonflow-media-bridge) (`https://api.ainestracloud.com/v1` — unify script LLMs, 4K/8K image models, and Seedance/Kling/Veo/Wan/MiniMax video generation behind one API key; see [API docs](https://docs.ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=toonflow-media-bridge)), or point `--base-url` at any compatible gateway.

## Why Toonflow Media Bridge?

AI short-drama creators (`novel → script → character sheet → storyboard → images → video`) typically hit three friction points:

1. **Fragmented API Keys**: Separate accounts for scriptwriting LLMs, character/keyframe image generation, and video synthesis. `preset` outputs one unified multi-lane config.
2. **Character Drift Across Shots**: Re-typing character traits by hand leads to wardrobe and face drift. `compile` deterministically injects locked character anchors and a shared `styleBible` into every shot prompt.
3. **Expensive Re-Renders on Retry**: Retrying a failed batch without idempotency keys or caching double-charges video tasks. `render` derives a deterministic SHA-256 `Idempotency-Key` per shot and checkpoints progress in `.toonflow-bridge.state.json` (API keys are never stored on disk).

## Quick Start (No npm Registry Required)

```bash
# 1. Run an instant zero-key 3-shot vertical 9:16 episode demo
npx -y github:AthrunChen/toonflow-media-bridge demo

# 2. Print a unified Text + Image + Video preset for Toonflow-app
npx -y github:AthrunChen/toonflow-media-bridge preset

# 3. Scaffold a starter episode.json with locked characters & shots
npx -y github:AthrunChen/toonflow-media-bridge init ./ep01 --title "Neon Alley" --aspect 9:16

# 4. Compile character-locked prompts and run a pre-flight cost quote
npx -y github:AthrunChen/toonflow-media-bridge compile ./ep01/episode.json --out ./ep01/compiled.json
npx -y github:AthrunChen/toonflow-media-bridge estimate ./ep01/episode.json

# 5. Preview offline SVG frames before spending credits, then render live with resumable checkpoints
npx -y github:AthrunChen/toonflow-media-bridge render ./ep01/episode.json --out-dir ./ep01/renders --dry-run
AINESTRA_API_KEY="<YOUR_API_KEY>" \
  npx -y github:AthrunChen/toonflow-media-bridge render ./ep01/episode.json --out-dir ./ep01/renders --include-video
```

Or clone and run locally with Node.js 20+:

```bash
git clone https://github.com/AthrunChen/toonflow-media-bridge.git
cd toonflow-media-bridge
node bin/toonflow-media-bridge.mjs demo
```

## Ready-to-Run 1-Click Starter Episodes (`templates/`)

Compile, estimate video credits, dry-run preview, and render either production episode template directly:

| Template | Aspect | Shots | Use Case |
| --- | --- | --- | --- |
| [`templates/cyberpunk-rooftop-ep01.episode.json`](./templates/cyberpunk-rooftop-ep01.episode.json) | `9:16` | 6 (30s) | Vertical short-drama episode with locked dual leads (`seedream-5.5` + `seedance-2.0-mini-720p`) |
| [`templates/wuxia-anime-pv-16x9.episode.json`](./templates/wuxia-anime-pv-16x9.episode.json) | `16:9` | 5 (24s) | Theatrical wuxia anime PV trailer (`gpt-image-2.6-sunburst` + `kling-v3-pro` 1080p) |

```bash
node bin/toonflow-media-bridge.mjs estimate templates/cyberpunk-rooftop-ep01.episode.json
node bin/toonflow-media-bridge.mjs render templates/cyberpunk-rooftop-ep01.episode.json --out-dir ./ep01-renders --dry-run
AINESTRA_API_KEY="<YOUR_API_KEY>" node bin/toonflow-media-bridge.mjs render templates/cyberpunk-rooftop-ep01.episode.json --out-dir ./ep01-renders --include-video
```

> Get a unified multimodal API key at [Ainestra Cloud](https://ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=toonflow-media-bridge) · [Public Pricing](https://ainestracloud.com/pricing/?utm_source=github&utm_medium=oss&utm_campaign=toonflow-media-bridge)

## Built-in MCP Server (Official MCP Registry & `.mcpb` Bundle)

Published on the **Official MCP Registry** as `io.github.AthrunChen/toonflow-media-bridge` ([registry.modelcontextprotocol.io](https://registry.modelcontextprotocol.io/v0.1/servers?search=toonflow-media-bridge)) with a one-click SHA-256 verified `.mcpb` Desktop Extension bundle on [GitHub Releases](https://github.com/AthrunChen/toonflow-media-bridge/releases/latest).

Exposes **3 annotated read-only tools** (`generate_toonflow_preset`, `compile_episode_prompts`, `estimate_episode_cost`) and **3 budget-guarded MCP Studio Prompts** (`prompts/list` & `prompts/get` on MCP `2025-03-26`):
- `short_drama_episode_studio` — 6-shot 9:16 character-locked short-drama episode flow
- `anime_pv_trailer_pipeline` — 5-shot 16:9 wuxia/anime PV trailer with pre-flight video quote
- `brand_story_micro_film` — 5-shot commercial micro-film with `Idempotency-Key` & `X-Max-Cost` guard

Copy-paste client configs are bundled in [`configs/`](./configs/):
- [`configs/claude-desktop.json`](./configs/claude-desktop.json)
- [`configs/cursor-mcp.json`](./configs/cursor-mcp.json)
- [`configs/cline-mcp.json`](./configs/cline-mcp.json)
- [`configs/docker-ghcr-mcp.json`](./configs/docker-ghcr-mcp.json)

```json
{
  "mcpServers": {
    "toonflow-media-bridge": {
      "command": "npx",
      "args": ["-y", "github:AthrunChen/toonflow-media-bridge", "mcp"],
      "env": {
        "AINESTRA_API_KEY": "sk-your-ainestra-key"
      }
    }
  }
}
```

## 中文简介

`toonflow-media-bridge` 是一款零依赖开源命令行工具与 MCP Server，面向 **Toonflow（MIT）与 AI 漫剧/短剧分镜工作流**：
- **单 Key 统一接入**：一键输出文本编剧、角色分镜出图与异步视频生成（Seedance / Kling / Veo / Wan / MiniMax）三合一网关预设；
- **角色外观锁定**：`compile` 自动将角色视觉锚点与统一画风（`styleBible`）注入每一镜，降低跨镜头人物漂移；
- **零成本预估与幂等断点续传**：`estimate` 支持出片前询价，`render` 支持离线 SVG 预览、SHA-256 断点复用与 `Idempotency-Key` 防重复扣费，适配 [Ainestra Cloud](https://ainestracloud.com/zh-hans/?utm_source=github&utm_medium=oss&utm_campaign=toonflow-media-bridge) 及任意 OpenAI 兼容网关。


### Docker (GHCR)

Run the published multi-arch (`linux/amd64`, `linux/arm64`) OCI container image directly:

```bash
docker run --rm -i -e AINESTRA_API_KEY="sk-your-key" ghcr.io/athrunchen/toonflow-media-bridge:latest
```

## Testing

```bash
npm test
```

All tests run offline against an ephemeral local mock gateway using Node's built-in `node:test`.

## Related Open-Source Tools

- [multi-agent-gateway-starter](https://github.com/AthrunChen/multi-agent-gateway-starter) — Polyglot Python/TS starter kit & CLI for OpenAI Agents SDK, LangGraph, Pydantic AI, Vercel AI SDK & Anthropic SDK
- [agent-eval-matrix](https://github.com/AthrunChen/agent-eval-matrix) — Multi-model LLM eval harness with 4 deterministic graders and best-value cost-savings routing
- [llm-gateway-smoke](https://github.com/AthrunChen/llm-gateway-smoke) — Multi-protocol conformance, SSE TTFT & failover smoke verifier with JUnit XML CI reports
- [prompt-cache-radar](https://github.com/AthrunChen/prompt-cache-radar) — Local diagnostic proxy & MCP server inspecting Anthropic/OpenAI prompt cache hit rates and prefix drift
- [mcp-tool-token-budget](https://github.com/AthrunChen/mcp-tool-token-budget) — CLI & MCP server auditing MCP tool schemas for context-window token bloat and CI budgets
- [hyperframes-ai-assets](https://github.com/AthrunChen/hyperframes-ai-assets) — Declarative AI visual asset generator, lockfile cache & MCP server for HyperFrames / HTML video compositions
- [coding-agent-env-setup](https://github.com/AthrunChen/coding-agent-env-setup) — One-command config doctor for Claude Code, Codex, Cline, and OpenCode
- [ai-model-price-bench](https://github.com/AthrunChen/ai-model-price-bench) — Real-time LLM pricing & latency benchmarking CLI
- [ainestra-multimodal-mcp](https://github.com/AthrunChen/ainestra-multimodal-mcp) — MCP server for unified image, video, music, and 3D generation
- [ainestra-cli](https://github.com/AthrunChen/ainestra-cli) — Terminal CLI for multi-vendor LLM chat and multimodal workflows
- [storyboard-asset-kit](https://github.com/AthrunChen/storyboard-asset-kit) — Multimodal storyboard-to-video asset pipeline CLI
## Attribution & License

- Independent MIT companion utility built for public JSON/HTTP workflows inspired by open-source AI video ecosystems (`HBAI-Ltd/Toonflow-app`, `heygen-com/hyperframes`, `nexu-io/openmotion`).
- MIT License © 2026 AthrunChen
