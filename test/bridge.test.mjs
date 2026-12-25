import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  buildToonflowPreset,
  compileEpisode,
  createStarterEpisode,
  estimateEpisodeCost,
  renderEpisodeAssets,
  resolveSafePath,
} from '../src/bridge.mjs';
import { handleRpcMessage } from '../src/mcp.mjs';

test('compileEpisode locks character traits, validates timeline, and generates deterministic idempotency keys', () => {
  const ep = createStarterEpisode({ title: 'Cyber Rain', aspect: '9:16' });
  const compiled = compileEpisode(ep);
  assert.equal(compiled.shotCount, 3);
  assert.equal(compiled.totalDurationSec, 16);
  assert.equal(compiled.size, '1024x1536');
  assert.match(compiled.shots[0].imagePrompt, /short jet-black bob hair/);
  assert.match(compiled.shots[1].imagePrompt, /tousled silver-gray hair/);
  assert.equal(compiled.shots[0].startSec, 0);
  assert.equal(compiled.shots[0].endSec, 5);
  assert.equal(compiled.shots[2].startSec, 10);
  assert.equal(compiled.shots[2].endSec, 16);

  const compiledAgain = compileEpisode(ep);
  assert.equal(compiled.shots[0].idempotencyKey, compiledAgain.shots[0].idempotencyKey);

  assert.throws(
    () =>
      compileEpisode({
        ...ep,
        shots: [{ id: 'S99', durationSec: 5, characters: ['ghost'], scene: 'Test' }],
      }),
    /unknown character/,
  );
  assert.throws(() => resolveSafePath('/tmp/renders', '../escape.png'), /Path escapes/);
});

test('dry-run render writes sized SVGs and resumes cleanly from lock state without regenerating', async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'toonflow-dry-'));
  const compiled = compileEpisode(createStarterEpisode({ aspect: '16:9' }));

  const first = await renderEpisodeAssets(compiled, {
    outDir: tmp,
    dryRun: true,
    includeVideo: true,
  });
  assert.equal(first.results.length, 3);
  assert.ok(first.results.every((r) => r.action === 'generated-dry-run'));
  const svg = await fs.readFile(path.join(tmp, 'S01.svg'), 'utf8');
  assert.match(svg, /width="1536" height="1024"/);

  const second = await renderEpisodeAssets(compiled, {
    outDir: tmp,
    dryRun: true,
    resume: true,
  });
  assert.ok(second.results.every((r) => r.action === 'reused-cache'));
});

test('live estimate and render call mock OpenAI-compatible gateway with Idempotency-Key and never store secrets', async () => {
  const seenKeys = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => {
      body += c;
    });
    req.on('end', () => {
      assert.equal(req.headers.authorization, 'Bearer test-bridge-token-placeholder');
      if (req.url === '/v1/videos/estimate') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ estimated_credits: 0.42 }));
        return;
      }
      if (req.url === '/v1/images/generations') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ data: [{ b64_json: Buffer.from('PNGMOCK').toString('base64') }] }));
        return;
      }
      if (req.url === '/v1/videos') {
        seenKeys.push(req.headers['idempotency-key']);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ id: `vid_${seenKeys.length}` }));
        return;
      }
      res.writeHead(404);
      res.end();
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/v1`;

  try {
    const compiled = compileEpisode(createStarterEpisode());
    const est = await estimateEpisodeCost(compiled, {
      baseUrl,
      apiKey: 'test-bridge-token-placeholder',
      live: true,
    });
    assert.equal(est.mode, 'live-api');
    assert.equal(est.totalEstimatedCredits, 1.26);

    const outDir = await fs.mkdtemp(path.join(os.tmpdir(), 'toonflow-live-'));
    const rendered = await renderEpisodeAssets(compiled, {
      outDir,
      baseUrl,
      apiKey: 'test-bridge-token-placeholder',
      dryRun: false,
      includeVideo: true,
    });
    assert.equal(seenKeys.length, 3);
    assert.ok(seenKeys.every((k) => k && k.startsWith('toonflow-')));
    assert.equal(rendered.results[0].videoTaskId, 'vid_1');

    const persisted = await fs.readFile(rendered.statePath, 'utf8');
    assert.ok(!persisted.includes('test-bridge-token-placeholder'));
  } finally {
    server.close();
  }
});

test('MCP JSON-RPC handler lists tools and executes preset/compile/estimate cleanly', async () => {
  const init = await handleRpcMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } });
  assert.equal(init.result.serverInfo.name, 'toonflow-media-bridge');
  assert.equal(init.result.protocolVersion, '2025-03-26');

  const listed = await handleRpcMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.equal(listed.result.tools.length, 3);
  for (const tool of listed.result.tools) {
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.inputSchema.additionalProperties, false);
  }
  const srv = JSON.parse(await fs.readFile(path.resolve('server.json'), 'utf8'));
  assert.equal(srv.name, 'io.github.AthrunChen/toonflow-media-bridge');
  assert.equal(srv.packages[0].registryType, 'mcpb');
  assert.match(srv.packages[0].fileSha256, /^[a-f0-9]{64}$/);

  const presetRes = await handleRpcMessage({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: { name: 'generate_toonflow_preset', arguments: {} },
  });
  const parsed = JSON.parse(presetRes.result.content[0].text);
  assert.equal(parsed.gateway.baseUrl, buildToonflowPreset().gateway.baseUrl);
});
