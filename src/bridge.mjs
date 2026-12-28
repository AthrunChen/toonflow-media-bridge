import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const DEFAULT_BASE_URL = 'https://api.ainestracloud.com/v1';

export const ASPECT_TO_SIZE = {
  '9:16': '1024x1536',
  '16:9': '1536x1024',
  '1:1': '1024x1024',
};

export function normalizeBaseUrl(rawUrl) {
  const cleaned = String(rawUrl || DEFAULT_BASE_URL).trim().replace(/\/+$/, '');
  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new Error(`Invalid base URL: ${cleaned}`);
  }
  if (parsed.username || parsed.password) {
    throw new Error('Base URL must not embed credentials');
  }
  const isLoopback = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost' || parsed.hostname === '::1';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLoopback)) {
    throw new Error(`Base URL must use https:// (received ${parsed.protocol})`);
  }
  return cleaned.endsWith('/v1') ? cleaned : `${cleaned}/v1`;
}

export function resolveSafePath(rootDir, relativeTarget) {
  const root = path.resolve(rootDir);
  const resolved = path.resolve(root, relativeTarget);
  if (resolved !== root && !resolved.startsWith(`${root}${path.sep}`)) {
    throw new Error(`Path escapes output directory: ${relativeTarget}`);
  }
  return resolved;
}

export function sha256Short(input, len = 16) {
  return crypto.createHash('sha256').update(String(input)).digest('hex').slice(0, len);
}

export function buildToonflowPreset(options = {}) {
  const baseUrl = normalizeBaseUrl(options.baseUrl);
  return {
    schema: 'toonflow-media-bridge/preset/v1',
    gateway: {
      name: 'Ainestra Cloud (Unified Multimodal)',
      baseUrl,
      apiKeyEnv: 'AINESTRA_API_KEY',
      docsUrl:
        'https://docs.ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=toonflow-media-bridge',
    },
    lanes: {
      scriptLlm: {
        protocol: 'openai-compatible',
        baseUrl,
        recommendedModels: ['claude-sonnet-5-6', 'gpt-6.3-astra', 'gemini-4-carbon', 'deepseek-v4.1-flash', 'kimi-k2.7-code'],
        notes: 'Use for novel-to-script adaptation, episode breakdowns, and shot prompt expansion.',
      },
      imageGeneration: {
        protocol: 'openai-images',
        endpoint: `${baseUrl}/images/generations`,
        asyncEndpoint: `${baseUrl}/images/generations/async`,
        recommendedModels: ['gpt-image-2.6-sunburst', 'gpt-image-2.6-flare', 'gemini-nano-banana-3', 'seedream-5.5', 'grok-imagine-2.0'],
        notes: 'Use for character turnaround sheets, keyframe panels, and scene backgrounds.',
      },
      videoGeneration: {
        protocol: 'async-video-tasks',
        estimateEndpoint: `${baseUrl}/videos/estimate`,
        createEndpoint: `${baseUrl}/videos`,
        recommendedModels: ['seedance-2.0-mini-720p', 'Veo-3.1-lite-1080P', 'kling-v3-pro', 'minimax-h3-O'],
        notes: 'Always send Idempotency-Key and run /v1/videos/estimate before batch renders.',
      },
    },
  };
}

export function formatPresetMarkdown(preset) {
  const lines = [
    `# Toonflow Unified Multimodal Provider Preset`,
    ``,
    `- **Gateway**: ${preset.gateway.name}`,
    `- **Base URL**: \`${preset.gateway.baseUrl}\``,
    `- **API Key Env**: \`${preset.gateway.apiKeyEnv}\``,
    ``,
    `| Toonflow Lane | Endpoint / Protocol | Recommended Models |`,
    `| --- | --- | --- |`,
    `| Script & Storyboard LLM | \`${preset.lanes.scriptLlm.baseUrl}/chat/completions\` | ${preset.lanes.scriptLlm.recommendedModels.map((m) => `\`${m}\``).join(', ')} |`,
    `| Character & Keyframe Images | \`${preset.lanes.imageGeneration.endpoint}\` | ${preset.lanes.imageGeneration.recommendedModels.map((m) => `\`${m}\``).join(', ')} |`,
    `| Image-to-Video Shots | \`${preset.lanes.videoGeneration.createEndpoint}\` | ${preset.lanes.videoGeneration.recommendedModels.map((m) => `\`${m}\``).join(', ')} |`,
    ``,
    `> Pre-flight quote endpoint (zero-cost): \`POST ${preset.lanes.videoGeneration.estimateEndpoint}\``,
  ];
  return lines.join('\n');
}

export function createStarterEpisode(options = {}) {
  const title = options.title || 'Neon Alley Episode 01';
  const aspect = ASPECT_TO_SIZE[options.aspect] ? options.aspect : '9:16';
  return {
    schema: 'toonflow-episode/v1',
    title,
    aspect,
    styleBible:
      'High-detail anime-cinema lighting, crisp linework, volumetric rim light, consistent color grading, no text overlays',
    defaults: {
      imageModel: 'seedream-5.5',
      videoModel: 'seedance-2.6',
      resolution: '720p',
    },
    characters: [
      {
        id: 'lin',
        name: 'Lin',
        traits:
          '24-year-old woman, short jet-black bob hair, amber eyes, charcoal techwear trench coat with teal lapel pin',
      },
      {
        id: 'kai',
        name: 'Kai',
        traits:
          '26-year-old man, tousled silver-gray hair, rectangular titanium glasses, matte olive bomber jacket',
      },
    ],
    shots: [
      {
        id: 'S01',
        durationSec: 5,
        characters: ['lin'],
        camera: 'slow push-in medium close-up',
        scene: 'Rain-slicked rooftop overlooking glowing skyline at dusk',
        action: 'Lin looks up as distant transit lights flicker across her coat',
      },
      {
        id: 'S02',
        durationSec: 5,
        characters: ['lin', 'kai'],
        camera: 'over-the-shoulder two-shot, subtle handheld drift',
        scene: 'Dim glass skybridge with amber reflections on wet steel',
        action: 'Kai hands Lin a sealed brass drive while checking the corridor behind them',
      },
      {
        id: 'S03',
        durationSec: 6,
        characters: ['kai'],
        camera: 'low-angle wide tracking shot',
        scene: 'Empty neon subway platform with rushing train wind',
        action: 'Kai steps back from the yellow platform line as the express train doors slide open',
      },
    ],
  };
}

export function compileEpisode(episode) {
  if (!episode || typeof episode !== 'object') {
    throw new Error('Episode must be a JSON object');
  }
  const aspect = episode.aspect || '9:16';
  const size = ASPECT_TO_SIZE[aspect];
  if (!size) {
    throw new Error(`Unsupported aspect ratio "${aspect}". Use 9:16, 16:9, or 1:1.`);
  }
  if (!Array.isArray(episode.shots) || episode.shots.length === 0) {
    throw new Error('Episode must contain at least one shot');
  }

  const charMap = new Map();
  for (const ch of episode.characters || []) {
    if (!ch.id || !ch.traits) {
      throw new Error('Each character must include "id" and "traits"');
    }
    charMap.set(ch.id, ch);
  }

  const seenShotIds = new Set();
  const styleBible = String(episode.styleBible || '').trim();
  const defaultImageModel = episode.defaults?.imageModel || 'seedream-5.5';
  const defaultVideoModel = episode.defaults?.videoModel || 'seedance-2.6';
  const defaultResolution = episode.defaults?.resolution || '720p';

  let cursorSec = 0;
  const compiledShots = episode.shots.map((shot, idx) => {
    const id = String(shot.id || `S${String(idx + 1).padStart(2, '0')}`).trim();
    if (seenShotIds.has(id)) {
      throw new Error(`Duplicate shot id: ${id}`);
    }
    seenShotIds.add(id);

    const durationSec = Number(shot.durationSec || 5);
    if (!Number.isFinite(durationSec) || durationSec <= 0 || durationSec > 30) {
      throw new Error(`Invalid durationSec on shot ${id}: ${shot.durationSec}`);
    }

    const anchors = [];
    for (const cid of shot.characters || []) {
      const found = charMap.get(cid);
      if (!found) {
        throw new Error(`Shot ${id} references unknown character "${cid}"`);
      }
      anchors.push(`${found.name || cid}: ${found.traits}`);
    }

    const imagePromptParts = [
      styleBible,
      anchors.length ? `Characters: ${anchors.join('; ')}` : '',
      shot.scene ? `Scene: ${shot.scene}` : '',
      shot.camera ? `Framing: ${shot.camera}` : '',
      shot.action ? `Keyframe beat: ${shot.action}` : '',
    ].filter(Boolean);

    const videoPromptParts = [
      shot.camera ? `Camera motion: ${shot.camera}` : '',
      shot.action ? `Motion: ${shot.action}` : '',
      shot.scene ? `Environment: ${shot.scene}` : '',
      styleBible ? `Style lock: ${styleBible}` : '',
    ].filter(Boolean);

    const imageModel = shot.imageModel || defaultImageModel;
    const videoModel = shot.videoModel || defaultVideoModel;
    const resolution = shot.resolution || defaultResolution;
    const imagePrompt = imagePromptParts.join('. ');
    const videoPrompt = videoPromptParts.join('. ');
    const fingerprint = sha256Short(
      JSON.stringify({ id, aspect, size, imageModel, videoModel, durationSec, resolution, imagePrompt, videoPrompt }),
    );

    const startSec = cursorSec;
    cursorSec += durationSec;

    return {
      id,
      startSec,
      endSec: cursorSec,
      durationSec,
      aspect,
      size,
      resolution,
      imageModel,
      videoModel,
      characters: shot.characters || [],
      imagePrompt,
      videoPrompt,
      fingerprint,
      idempotencyKey: `toonflow-${id.toLowerCase()}-${fingerprint}`,
    };
  });

  return {
    schema: 'toonflow-compiled-episode/v1',
    title: episode.title || 'Untitled Episode',
    aspect,
    size,
    totalDurationSec: cursorSec,
    shotCount: compiledShots.length,
    shots: compiledShots,
  };
}

export async function estimateEpisodeCost(compiled, options = {}) {
  const baseUrl = normalizeBaseUrl(options.baseUrl);
  const apiKey = options.apiKey || '';
  const live = Boolean(options.live && apiKey);
  const fetchImpl = options.fetchImpl || globalThis.fetch;

  const shotEstimates = [];
  let totalCredits = 0;

  for (const shot of compiled.shots) {
    if (live) {
      const res = await fetchImpl(`${baseUrl}/videos/estimate`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: shot.videoModel,
          duration: shot.durationSec,
          resolution: shot.resolution,
          aspect_ratio: shot.aspect,
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Estimate failed for ${shot.id} (HTTP ${res.status}): ${text.slice(0, 180)}`);
      }
      const data = await res.json();
      const estimatedCredits = Number(
        data.estimated_cost ?? data.estimated_credits ?? data.cost ?? data.price ?? 0,
      );
      totalCredits += estimatedCredits;
      shotEstimates.push({
        id: shot.id,
        videoModel: shot.videoModel,
        durationSec: shot.durationSec,
        resolution: shot.resolution,
        mode: 'live-api',
        estimatedCredits,
      });
    } else {
      const resMultiplier = shot.resolution === '1080p' ? 1.5 : 1.0;
      const estimatedCredits = Number((shot.durationSec * 0.05 * resMultiplier).toFixed(4));
      totalCredits += estimatedCredits;
      shotEstimates.push({
        id: shot.id,
        videoModel: shot.videoModel,
        durationSec: shot.durationSec,
        resolution: shot.resolution,
        mode: 'offline-heuristic',
        estimatedCredits,
      });
    }
  }

  return {
    title: compiled.title,
    mode: live ? 'live-api' : 'offline-heuristic',
    shotCount: compiled.shotCount,
    totalDurationSec: compiled.totalDurationSec,
    totalEstimatedCredits: Number(totalCredits.toFixed(4)),
    shots: shotEstimates,
  };
}

function buildPlaceholderSvg(shot) {
  const [w, h] = shot.size.split('x').map(Number);
  const safePrompt = shot.imagePrompt
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .slice(0, 110);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`,
    `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#1e293b"/></linearGradient></defs>`,
    `<rect width="100%" height="100%" fill="url(#bg)"/>`,
    `<rect x="36" y="36" width="${w - 72}" height="${h - 72}" rx="20" fill="none" stroke="#38bdf8" stroke-width="3" stroke-dasharray="10 8"/>`,
    `<text x="72" y="128" fill="#38bdf8" font-family="ui-monospace,monospace" font-size="34" font-weight="700">TOONFLOW DRY-RUN · ${shot.id} (${shot.aspect} · ${shot.durationSec}s)</text>`,
    `<text x="72" y="186" fill="#cbd5e1" font-family="system-ui,sans-serif" font-size="24">Image: ${shot.imageModel} · Video: ${shot.videoModel} (${shot.resolution})</text>`,
    `<text x="72" y="246" fill="#94a3b8" font-family="system-ui,sans-serif" font-size="20">${safePrompt}...</text>`,
    `</svg>`,
  ].join('\n');
}

export async function renderEpisodeAssets(compiled, options = {}) {
  const outDir = path.resolve(options.outDir || './renders');
  const dryRun = Boolean(options.dryRun);
  const resume = options.resume !== false;
  const includeVideo = Boolean(options.includeVideo);
  const baseUrl = normalizeBaseUrl(options.baseUrl);
  const apiKey = options.apiKey || '';
  const maxCostUsd = options.maxCostUsd;
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const budgetHeaders =
    Number.isFinite(Number(maxCostUsd)) && Number(maxCostUsd) > 0
      ? { 'x-max-cost': String(Number(maxCostUsd)) }
      : {};

  await fs.mkdir(outDir, { recursive: true });
  const statePath = resolveSafePath(outDir, '.toonflow-bridge.state.json');

  let state = { schema: 'toonflow-render-state/v1', title: compiled.title, shots: {} };
  if (resume) {
    try {
      const existing = JSON.parse(await fs.readFile(statePath, 'utf8'));
      if (existing && typeof existing.shots === 'object') {
        state = existing;
      }
    } catch {
      // Fresh state file
    }
  }

  const results = [];
  for (const shot of compiled.shots) {
    const prev = state.shots[shot.id];
    if (resume && prev && prev.fingerprint === shot.fingerprint && prev.status === 'done') {
      results.push({ id: shot.id, action: 'reused-cache', imageFile: prev.imageFile, videoTaskId: prev.videoTaskId || null });
      continue;
    }

    if (dryRun) {
      const relImage = `${shot.id}.svg`;
      const absImage = resolveSafePath(outDir, relImage);
      await fs.writeFile(absImage, buildPlaceholderSvg(shot), 'utf8');
      state.shots[shot.id] = {
        fingerprint: shot.fingerprint,
        idempotencyKey: shot.idempotencyKey,
        status: 'done',
        mode: 'dry-run',
        imageFile: relImage,
        videoTaskId: includeVideo ? `dryrun-task-${shot.id.toLowerCase()}` : null,
      };
      results.push({
        id: shot.id,
        action: 'generated-dry-run',
        imageFile: relImage,
        videoTaskId: state.shots[shot.id].videoTaskId,
      });
      continue;
    }

    if (!apiKey) {
      throw new Error('Missing API key. Set AINESTRA_API_KEY (get key: https://ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=toonflow-media-bridge) or pass --dry-run for offline preview.');
    }

    const imgRes = await fetchImpl(`${baseUrl}/images/generations`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
        'idempotency-key': `img-${shot.idempotencyKey}`,
        ...budgetHeaders,
      },
      body: JSON.stringify({
        model: shot.imageModel,
        prompt: shot.imagePrompt,
        size: shot.size,
        response_format: 'b64_json',
      }),
    });
    if (!imgRes.ok) {
      const errText = await imgRes.text();
      throw new Error(`Image generation failed for ${shot.id} (HTTP ${imgRes.status}): ${errText.slice(0, 180)}`);
    }
    const imgJson = await imgRes.json();
    const first = imgJson.data?.[0] || {};
    const relImage = `${shot.id}.png`;
    const absImage = resolveSafePath(outDir, relImage);
    if (first.b64_json) {
      await fs.writeFile(absImage, Buffer.from(first.b64_json, 'base64'));
    } else if (first.url) {
      await fs.writeFile(resolveSafePath(outDir, `${shot.id}.url.txt`), `${first.url}\n`, 'utf8');
    } else {
      throw new Error(`Image response for ${shot.id} missing b64_json or url`);
    }

    let videoTaskId = null;
    if (includeVideo) {
      const vidRes = await fetchImpl(`${baseUrl}/videos`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${apiKey}`,
          'idempotency-key': shot.idempotencyKey,
          ...budgetHeaders,
        },
        body: JSON.stringify({
          model: shot.videoModel,
          prompt: shot.videoPrompt,
          duration: shot.durationSec,
          resolution: shot.resolution,
          aspect_ratio: shot.aspect,
        }),
      });
      if (!vidRes.ok) {
        const errText = await vidRes.text();
        throw new Error(`Video task failed for ${shot.id} (HTTP ${vidRes.status}): ${errText.slice(0, 180)}`);
      }
      const vidJson = await vidRes.json();
      videoTaskId = vidJson.id || vidJson.task_id || null;
    }

    state.shots[shot.id] = {
      fingerprint: shot.fingerprint,
      idempotencyKey: shot.idempotencyKey,
      status: 'done',
      mode: 'live',
      imageFile: relImage,
      videoTaskId,
    };
    results.push({ id: shot.id, action: 'generated-live', imageFile: relImage, videoTaskId });
  }

  await fs.writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  return { outDir, statePath, results };
}
