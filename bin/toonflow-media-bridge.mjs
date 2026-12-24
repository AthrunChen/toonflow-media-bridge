#!/usr/bin/env node
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  buildToonflowPreset,
  compileEpisode,
  createStarterEpisode,
  estimateEpisodeCost,
  formatPresetMarkdown,
  renderEpisodeAssets,
} from '../src/bridge.mjs';
import { startMcpServer } from '../src/mcp.mjs';

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i += 1;
      }
    } else {
      positional.push(token);
    }
  }
  return { command: positional[0] || 'help', args: positional.slice(1), flags };
}

function printHelp() {
  console.log(`toonflow-media-bridge v1.0.0 — Unified Text/Image/Video bridge for Toonflow-app & AI short-drama workflows

Usage:
  toonflow-media-bridge demo                                  Zero-key offline 3-shot episode demo
  toonflow-media-bridge init <dir> [--title T] [--aspect 9:16] Scaffold episode.json with character sheet
  toonflow-media-bridge preset [--base-url URL] [--format md|json] Print Toonflow unified provider preset
  toonflow-media-bridge compile <episode.json> [--out FILE]   Lock character traits & style bible into shot prompts
  toonflow-media-bridge estimate <episode.json> [--live]      Pre-flight video credit quote (offline or /v1/videos/estimate)
  toonflow-media-bridge render <episode.json> [--out-dir DIR] [--dry-run] [--include-video] [--resume]
  toonflow-media-bridge mcp                                   Start stdio JSON-RPC 2.0 MCP server
`);
}

async function main() {
  const { command, args, flags } = parseArgs(process.argv.slice(2));
  const apiKey = process.env.AINESTRA_API_KEY || process.env.OPENAI_API_KEY || '';
  const baseUrl = flags['base-url'] || process.env.AINESTRA_BASE_URL || process.env.OPENAI_BASE_URL;

  if (command === 'help' || flags.help || flags.h) {
    printHelp();
    return;
  }

  if (command === 'mcp') {
    startMcpServer();
    return;
  }

  if (command === 'preset') {
    const preset = buildToonflowPreset({ baseUrl });
    if (flags.format === 'json') {
      console.log(JSON.stringify(preset, null, 2));
    } else {
      console.log(formatPresetMarkdown(preset));
    }
    return;
  }

  if (command === 'init') {
    const dir = path.resolve(args[0] || './toonflow-episode');
    await fs.mkdir(dir, { recursive: true });
    const episode = createStarterEpisode({ title: flags.title, aspect: flags.aspect });
    const target = path.join(dir, 'episode.json');
    await fs.writeFile(target, `${JSON.stringify(episode, null, 2)}\n`, 'utf8');
    console.log(`Scaffolded ${target} (${episode.shots.length} shots, ${episode.aspect})`);
    return;
  }

  if (command === 'demo') {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'toonflow-bridge-demo-'));
    const episode = createStarterEpisode({ title: 'Neon Alley Demo', aspect: '9:16' });
    const compiled = compileEpisode(episode);
    const estimate = await estimateEpisodeCost(compiled, { live: false });
    const rendered = await renderEpisodeAssets(compiled, {
      outDir: path.join(tmpDir, 'renders'),
      dryRun: true,
      includeVideo: true,
    });
    console.log(
      JSON.stringify(
        {
          demo: true,
          title: compiled.title,
          aspect: compiled.aspect,
          totalDurationSec: compiled.totalDurationSec,
          estimatedCredits: estimate.totalEstimatedCredits,
          rendersDir: rendered.outDir,
          shots: rendered.results,
        },
        null,
        2,
      ),
    );
    return;
  }

  const episodeFile = args[0];
  if (!episodeFile) {
    throw new Error(`Missing <episode.json> path for "${command}"`);
  }
  const rawEpisode = JSON.parse(await fs.readFile(path.resolve(episodeFile), 'utf8'));
  const compiled = compileEpisode(rawEpisode);

  if (command === 'compile') {
    const json = `${JSON.stringify(compiled, null, 2)}\n`;
    if (flags.out) {
      await fs.writeFile(path.resolve(flags.out), json, 'utf8');
      console.log(`Compiled ${compiled.shotCount} shots -> ${path.resolve(flags.out)}`);
    } else {
      process.stdout.write(json);
    }
    return;
  }

  if (command === 'estimate') {
    const report = await estimateEpisodeCost(compiled, {
      baseUrl,
      apiKey,
      live: Boolean(flags.live),
    });
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  if (command === 'render') {
    const rendered = await renderEpisodeAssets(compiled, {
      outDir: flags['out-dir'] || './renders',
      dryRun: Boolean(flags['dry-run']),
      includeVideo: Boolean(flags['include-video']),
      resume: flags['no-resume'] ? false : true,
      baseUrl,
      apiKey,
    });
    console.log(JSON.stringify(rendered, null, 2));
    return;
  }

  throw new Error(`Unknown command: ${command}`);
}

main().catch((err) => {
  console.error(`Error: ${err?.message || err}`);
  process.exit(1);
});
