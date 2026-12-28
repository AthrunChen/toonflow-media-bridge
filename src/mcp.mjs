import readline from 'node:readline';
import {
  buildToonflowPreset,
  compileEpisode,
  estimateEpisodeCost,
} from './bridge.mjs';
import { MCP_PROMPTS, getMcpPrompt } from './prompts.mjs';

const SUPPORTED_PROTOCOL_VERSIONS = ['2025-03-26', '2024-11-05'];
const DEFAULT_PROTOCOL_VERSION = '2025-03-26';

const TOOLS = [
  {
    name: 'generate_toonflow_preset',
    description:
      'Generate unified OpenAI-compatible Text, Image, and Video provider presets for Toonflow-app and short-drama pipelines.',
    annotations: {
      title: 'Generate Toonflow Unified Preset',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        baseUrl: {
          type: 'string',
          description: 'Gateway base URL (defaults to https://api.ainestracloud.com/v1)',
        },
      },
    },
  },
  {
    name: 'compile_episode_prompts',
    description:
      'Compile a Toonflow episode JSON by locking character visual traits and style bible into every shot prompt with deterministic idempotency keys.',
    annotations: {
      title: 'Compile Character-Locked Episode Prompts',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        episode: {
          type: 'object',
          description: 'Episode JSON with characters, styleBible, and shots array.',
        },
      },
      required: ['episode'],
    },
  },
  {
    name: 'estimate_episode_cost',
    description:
      'Estimate pre-flight video rendering credits for a compiled or raw Toonflow episode before submitting paid video tasks.',
    annotations: {
      title: 'Estimate Short-Drama Episode Cost',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        episode: {
          type: 'object',
          description: 'Raw episode JSON object.',
        },
      },
      required: ['episode'],
    },
  },
];

export async function handleRpcMessage(msg) {
  if (!msg || typeof msg !== 'object') return null;
  const { id, method, params } = msg;

  if (method === 'initialize') {
    const requested = params?.protocolVersion;
    const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requested)
      ? requested
      : DEFAULT_PROTOCOL_VERSION;
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion,
        capabilities: { tools: {}, prompts: { listChanged: false } },
        serverInfo: { name: 'toonflow-media-bridge', version: '1.1.0' },
      },
    };
  }

  if (method === 'notifications/initialized') {
    return null;
  }

  if (method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: { tools: TOOLS },
    };
  }

  if (method === 'prompts/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: { prompts: MCP_PROMPTS },
    };
  }

  if (method === 'prompts/get') {
    const prompt = getMcpPrompt(params?.name, params?.arguments || {});
    if (!prompt) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown prompt: ${params?.name || ''}` },
      };
    }
    return {
      jsonrpc: '2.0',
      id,
      result: prompt,
    };
  }

  if (method === 'tools/call') {
    const toolName = params?.name;
    const args = params?.arguments || {};
    try {
      let payload;
      if (toolName === 'generate_toonflow_preset') {
        payload = buildToonflowPreset({ baseUrl: args.baseUrl });
      } else if (toolName === 'compile_episode_prompts') {
        payload = compileEpisode(args.episode);
      } else if (toolName === 'estimate_episode_cost') {
        const compiled = compileEpisode(args.episode);
        payload = await estimateEpisodeCost(compiled, { live: false });
      } else {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Unknown tool: ${toolName}` },
        };
      }
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        },
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: String(err?.message || err) }],
        },
      };
    }
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

export function startMcpServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const msg = JSON.parse(trimmed);
      const reply = await handleRpcMessage(msg);
      if (reply) {
        process.stdout.write(`${JSON.stringify(reply)}\n`);
      }
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: String(err?.message || err) } })}\n`,
      );
    }
  });
}
