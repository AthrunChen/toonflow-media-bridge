export const MCP_PROMPTS = [
  {
    name: 'short_drama_episode_studio',
    title: '6-Shot Vertical Short-Drama Episode (9:16)',
    description:
      'Character-locked 9:16 short-drama episode pipeline: unified preset -> prompt compilation -> zero-cost video estimate -> offline SVG dry-run -> budgeted live render.',
    arguments: [
      {
        name: 'episode_title',
        description: 'Episode title and premise (e.g. Neon Rain Rooftop Ep.01).',
        required: true,
      },
      {
        name: 'lead_characters',
        description: 'Brief character appearance anchors to lock across every shot.',
        required: true,
      },
      {
        name: 'max_cost_usd',
        description: 'Optional per-call USD cap sent via X-Max-Cost (default: 1.50).',
        required: false,
      },
    ],
  },
  {
    name: 'anime_pv_trailer_pipeline',
    title: 'Wuxia / Anime PV Trailer Pipeline (16:9)',
    description:
      '5-shot 16:9 anime trailer workflow locking art direction, character sheets, and pre-flight Seedance/Kling/Veo video credit estimation.',
    arguments: [
      {
        name: 'trailer_concept',
        description: 'Worldbuilding setting, protagonist look, and climax action beat.',
        required: true,
      },
      {
        name: 'max_cost_usd',
        description: 'Optional per-call USD cap sent via X-Max-Cost (default: 2.00).',
        required: false,
      },
    ],
  },
  {
    name: 'brand_story_micro_film',
    title: 'Commercial Brand Micro-Film Storyboard',
    description:
      '5-shot commercial storyboarding & idempotent video render workflow with resumable SHA-256 checkpoints and strict budget caps.',
    arguments: [
      {
        name: 'brand_brief',
        description: 'Product/brand hook, visual mood, and target aspect ratio (9:16 or 16:9).',
        required: true,
      },
      {
        name: 'max_cost_usd',
        description: 'Optional per-call USD cap sent via X-Max-Cost (default: 1.20).',
        required: false,
      },
    ],
  },
];

function parseBudget(raw, fallback) {
  const n = Number(raw);
  if (Number.isFinite(n) && n >= 0.01 && n <= 500) {
    return Number(n.toFixed(2));
  }
  return fallback;
}

export function getMcpPrompt(name, args = {}) {
  const def = MCP_PROMPTS.find((p) => p.name === name);
  if (!def) return null;

  if (name === 'short_drama_episode_studio') {
    const title = String(args.episode_title || 'Neon Alley Episode 01').trim();
    const chars = String(args.lead_characters || 'Two leads with locked hair, coat, and lighting').trim();
    const budget = parseBudget(args.max_cost_usd, 1.5);
    return {
      description: def.description,
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Produce a character-locked 6-shot 9:16 short-drama episode titled "${title}" featuring: ${chars}.`,
              '',
              'Follow this cost-safe workflow using the toonflow-media-bridge MCP tools:',
              '1. Call `generate_toonflow_preset` to fetch unified Text, Image, and Async Video lanes for Ainestra Cloud (`https://api.ainestracloud.com/v1`).',
              '2. Author a `toonflow-episode/v1` JSON (or start from `templates/cyberpunk-rooftop-ep01.episode.json`) with locked `characters[]` visual anchors and a shared `styleBible`.',
              '3. Call `compile_episode_prompts` on the episode JSON to lock character traits and derive deterministic SHA-256 `Idempotency-Key` values for every shot.',
              '4. Call `estimate_episode_cost` BEFORE rendering so total video credits are verified up front.',
              `5. Preview offline with \`--dry-run\`, then run live rendering with \`AINESTRA_API_KEY\` and per-call budget guard \`max_cost_usd: ${budget}\` (get a unified key at https://ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=toonflow-media-bridge).`,
            ].join('\n'),
          },
        },
      ],
    };
  }

  if (name === 'anime_pv_trailer_pipeline') {
    const concept = String(args.trailer_concept || 'Moonlit bamboo duel wuxia anime trailer').trim();
    const budget = parseBudget(args.max_cost_usd, 2.0);
    return {
      description: def.description,
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Build a 5-shot 16:9 anime PV trailer storyboard for: ${concept}.`,
              '',
              'Execution steps:',
              '1. Call `generate_toonflow_preset` to inspect recommended script LLMs, keyframe image models (`seedream-5.5` / `gpt-image-2.6-sunburst`), and video models (`seedance-2.0-mini-720p` / `kling-v3-pro` / `Veo-3.1-lite-1080P`).',
              '2. Draft the 16:9 episode JSON (referencing `templates/wuxia-anime-pv-16x9.episode.json`) with locked cel-shading `styleBible` and character anchors.',
              '3. Call `compile_episode_prompts` and `estimate_episode_cost` to confirm timeline pacing and pre-flight credits.',
              `4. Preview offline SVG frames first, then render live keyframes + video tasks with \`max_cost_usd: ${budget}\` and resumable \`.toonflow-bridge.state.json\` checkpoints via Ainestra Cloud (https://ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=toonflow-media-bridge).`,
            ].join('\n'),
          },
        },
      ],
    };
  }

  if (name === 'brand_story_micro_film') {
    const brief = String(args.brand_brief || 'Minimalist wearable hardware launch micro-film (9:16)').trim();
    const budget = parseBudget(args.max_cost_usd, 1.2);
    return {
      description: def.description,
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Create a 5-shot commercial micro-film episode JSON for: ${brief}.`,
              '',
              'Execution steps:',
              '1. Call `generate_toonflow_preset` to align text, image, and async video endpoints.',
              '2. Lock product materials, lighting palette, and hero framing inside `styleBible` and `characters[]`.',
              '3. Call `compile_episode_prompts` followed by `estimate_episode_cost` to verify exact shot count and pre-flight cost.',
              `4. Preview via \`--dry-run\`, then render live assets with \`X-Max-Cost\` budget cap \`${budget}\` and deterministic \`Idempotency-Key\` protection via Ainestra Cloud (https://ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=toonflow-media-bridge).`,
            ].join('\n'),
          },
        },
      ],
    };
  }

  return null;
}
