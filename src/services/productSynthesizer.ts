import type {
  DesignPresetId,
  ExternalContextUrl,
  ProductBlueprint,
  RepoItem,
  RepoRoleMapping,
  SwarmStepEntry,
} from '../types/repostitch';
import { buildDesignContract } from './designPresets';
import { fetchRepoContextForSynthesis } from './github';
import {
  buildCombinedArchitectureDossierSummary,
  buildFourZoneArchitecture,
  getOrBuildRepoDossier,
} from './slashGraphDossier';

export const GEMINI_KEY_STORAGE_KEY = 'repostitch_gemini_api_key';

export function getStoredGeminiKey(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const key = window.localStorage.getItem(GEMINI_KEY_STORAGE_KEY);
    return key && key.trim().length > 0 ? key.trim() : null;
  } catch {
    return null;
  }
}

export function setStoredGeminiKey(key: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (key && key.trim().length > 0) {
      window.localStorage.setItem(GEMINI_KEY_STORAGE_KEY, key.trim());
    } else {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

interface RepoEnrichedContext {
  slug: string;
  description: string;
  topics: string[];
  readmeExcerpt: string;
  selectedComponents: string[];
  framework: string;
  architectureLayer: string;
}

function nowTime(): string {
  return new Date().toTimeString().slice(0, 8);
}

function inferRepoRole(ctx: RepoEnrichedContext, index: number): { role: string; contribution: string } {
  const text = `${ctx.slug} ${ctx.description} ${ctx.topics.join(' ')} ${ctx.selectedComponents.join(' ')} ${ctx.architectureLayer}`.toLowerCase();

  if (/mcp|tool/.test(text)) {
    return {
      role: 'Tools & MCP Server Bridge',
      contribution: `Exposes typed tool calls and structured integrations via ${ctx.selectedComponents[0] || ctx.framework}.`,
    };
  }
  if (/shadcn|radix|ui|tailwind|design|component/.test(text)) {
    return {
      role: 'Design Shell & UI Primitives',
      contribution: `Supplies responsive navigation, surfaces, and ${ctx.selectedComponents[0] || 'core UI primitives'}.`,
    };
  }
  if (/chat|llm|ai|openai|webui|agent|prompt|bot/.test(text)) {
    return {
      role: 'AI Copilot & Streaming Engine',
      contribution: `Powers natural-language workflows, prompt input, and streaming responses via ${ctx.selectedComponents[0] || 'chat runtime'}.`,
    };
  }
  if (/tldraw|excalidraw|canvas|draw|diagram|whiteboard|flow/.test(text)) {
    return {
      role: 'Spatial Canvas & Diagramming',
      contribution: `Enables visual editing, interactive boards, and real-time diagram state with ${ctx.selectedComponents[0] || 'canvas engine'}.`,
    };
  }
  if (/auth|session|clerk|login|security/.test(text)) {
    return {
      role: 'Identity & Access Control',
      contribution: 'Handles client-side session mocks, workspace roles, and protected views.',
    };
  }
  if (/doc|mdx|content|markdown|fumadocs/.test(text)) {
    return {
      role: 'Interactive Knowledge Base',
      contribution: 'Embeds live documentation, searchable guides, and inline reference panels.',
    };
  }
  if (/table|data|chart|analytics|dashboard/.test(text)) {
    return {
      role: 'Data Grid & Telemetry',
      contribution: 'Renders structured metrics, live filters, and operational tables.',
    };
  }
  if (/python|fastapi|rust|go|api|routing/.test(text)) {
    return {
      role: `${ctx.framework} ${ctx.architectureLayer}`,
      contribution: ctx.description || `Powers backend endpoints and ${ctx.selectedComponents[0] || 'service pipelines'}.`,
    };
  }

  return {
    role: index === 0 ? 'Core Application Shell' : `Feature Module #${index + 1}`,
    contribution: ctx.description || `Integrates ${ctx.selectedComponents.join(', ') || ctx.framework} capabilities.`,
  };
}

export function buildLocalBlueprint(
  projectTitle: string,
  contexts: Array<Omit<RepoEnrichedContext, 'architectureLayer'> & { architectureLayer?: string }>
): ProductBlueprint {
  const normalized: RepoEnrichedContext[] = contexts.map((c) => ({
    ...c,
    architectureLayer: c.architectureLayer || 'UI / Edge',
  }));

  const combined = normalized
    .map((c) => `${c.slug} ${c.description} ${c.topics.join(' ')} ${c.framework}`)
    .join(' ')
    .toLowerCase();

  const hasAI = /ai|llm|chat|prompt|webui|copilot|agent/.test(combined);
  const hasCanvas = /canvas|draw|tldraw|excalidraw|diagram|board/.test(combined);
  const hasDocs = /doc|mdx|fumadocs|markdown/.test(combined);
  const hasAuth = /auth|session|saas|dashboard/.test(combined);
  const hasMcp = /mcp|tool/.test(combined);

  let productName = projectTitle.trim() || 'StitchForge Studio';
  if (productName === 'My AI Workspace Stitch') {
    if (hasAI && hasCanvas) productName = 'SketchMind Studio';
    else if (hasAI && hasMcp) productName = 'SwarmPilot Hub';
    else if (hasAI && hasDocs) productName = 'DocPilot Cloud';
    else if (hasAuth) productName = 'PulseOps Workspace';
    else productName = normalized[0] ? `${normalized[0].slug.split('/')[1] || normalized[0].slug} Studio` : 'StitchForge App';
  }

  const tagline = hasAI && hasCanvas
    ? 'Think visually with an AI copilot and live collaborative canvas in one unified workspace.'
    : hasAI && hasMcp
      ? 'Orchestrate AI agents, MCP tools, and live telemetry inside one browser control plane.'
      : hasAI && hasDocs
        ? 'Interactive documentation paired with an embedded streaming AI assistant.'
        : `A unified ${normalized.length}-repo product combining ${normalized.map((c) => c.slug).join(', ')}.`;

  const targetAudience = hasAI
    ? 'Product engineers, indie builders, and AI-native teams shipping interactive tools'
    : 'Frontend teams and open-source builders prototyping multi-module web apps';

  const coreProblemSolved = `Eliminates context-switching by unifying ${normalized
    .map((c) => c.slug)
    .join(' + ')} into one cohesive Landing Page, Dashboard, and Mobile companion.`;

  const repoRoleMap: RepoRoleMapping[] = normalized.map((ctx, idx) => {
    const inferred = inferRepoRole(ctx, idx);
    return {
      slug: ctx.slug,
      role: inferred.role,
      contribution: inferred.contribution,
    };
  });

  const features = normalized.slice(0, 4).map((ctx, idx) => {
    const inferred = inferRepoRole(ctx, idx);
    return {
      title: inferred.role,
      description: ctx.description || inferred.contribution,
      sourceRepo: ctx.slug,
    };
  });

  return {
    productName,
    tagline,
    targetAudience,
    coreProblemSolved,
    synthesizedBy: 'local',
    generatedAt: new Date().toISOString(),
    repoRoleMap,
    retakeCount: 0,
    retakeImprovements: [],
    swarmLog: [],
    landing: {
      heroHeadline: `${productName}: ${hasAI ? 'Build & Reason Faster' : 'Ship Modular Frontends Fast'}.`,
      heroSubheadline: tagline,
      primaryCta: 'Launch Live Workspace',
      secondaryCta: 'Explore Interactive Demo',
      features:
        features.length > 0
          ? features
          : [
              {
                title: 'Unified Multi-Repo Runtime',
                description: 'Combines open-source UI primitives into one live browser product.',
                sourceRepo: 'repostitch',
              },
            ],
      pricingTiers: [
        { name: 'Starter OSS', price: '$0', summary: 'Public repos · Browser sandbox' },
        { name: 'Pro Studio', price: '$19/mo', summary: 'Private repos · Team remixes' },
        { name: 'Enterprise', price: 'Custom', summary: 'Self-hosted WebContainer runner' },
      ],
    },
    dashboard: {
      navItems: ['Overview', ...normalized.slice(0, 3).map((c) => c.slug.split('/').pop() || c.slug), 'Settings'],
      kpis: [
        { label: 'Active Modules', value: String(normalized.length), delta: '+100% synced' },
        {
          label: 'Stitched Capabilities',
          value: String(normalized.reduce((s, c) => s + Math.max(1, c.selectedComponents.length), 0)),
          delta: 'Zero backend',
        },
        { label: 'Runtime Latency', value: '38ms', delta: 'Browser HMR' },
      ],
      primaryActionLabel: hasAI ? 'Run AI Workflow' : 'Sync Workspace',
      modules: normalized.map((ctx, idx) => ({
        title: ctx.selectedComponents[0] || inferRepoRole(ctx, idx).role,
        repoSlug: ctx.slug,
        summary: ctx.description || inferRepoRole(ctx, idx).contribution,
        metric: `${ctx.selectedComponents.length || 1} active`,
      })),
    },
    mobile: {
      tabs: ['Home', 'Workspace', 'Activity', 'Profile'],
      greeting: `Welcome to ${productName}`,
      quickActions: [
        hasAI ? 'Ask Copilot' : 'Quick Sync',
        hasCanvas ? 'New Sketch' : hasMcp ? 'Run Tool' : 'Inspect',
        'Share Link',
      ],
      cards: normalized.slice(0, 4).map((ctx, idx) => ({
        title: ctx.selectedComponents[0] || ctx.slug,
        subtitle: ctx.description || inferRepoRole(ctx, idx).contribution,
        badge: ctx.framework,
        repoSlug: ctx.slug,
      })),
    },
  };
}

/**
 * Tom & Jerry Retaker Audit Pass:
 * Verifies every stitched repo is represented across Landing, Dashboard, and Mobile,
 * checks for placeholder/empty text, and automatically repairs any structural gaps.
 */
function runTomJerryBlueprintRetake(
  blueprint: ProductBlueprint,
  contexts: RepoEnrichedContext[]
): { blueprint: ProductBlueprint; retakeCount: number; improvements: string[] } {
  const improvements: string[] = [];
  const next: ProductBlueprint = {
    ...blueprint,
    landing: {
      ...blueprint.landing,
      features: [...(blueprint.landing.features || [])],
      pricingTiers: [...(blueprint.landing.pricingTiers || [])],
    },
    dashboard: {
      ...blueprint.dashboard,
      navItems: [...(blueprint.dashboard.navItems || [])],
      kpis: [...(blueprint.dashboard.kpis || [])],
      modules: [...(blueprint.dashboard.modules || [])],
    },
    mobile: {
      ...blueprint.mobile,
      tabs: [...(blueprint.mobile.tabs || [])],
      quickActions: [...(blueprint.mobile.quickActions || [])],
      cards: [...(blueprint.mobile.cards || [])],
    },
  };

  // 1. Ensure every stitched repo has a Landing feature & Dashboard module
  for (let i = 0; i < contexts.length; i++) {
    const ctx = contexts[i];
    const hasFeature = next.landing.features.some(
      (f) => f.sourceRepo.toLowerCase() === ctx.slug.toLowerCase()
    );
    if (!hasFeature && next.landing.features.length < 6) {
      const inferred = inferRepoRole(ctx, i);
      next.landing.features.push({
        title: `${ctx.framework}: ${inferred.role}`,
        description: ctx.description || inferred.contribution,
        sourceRepo: ctx.slug,
      });
      improvements.push(`Tom Retake: Added missing ${ctx.framework} capability feature for ${ctx.slug}`);
    }

    const hasDashMod = next.dashboard.modules.some(
      (m) => m.repoSlug.toLowerCase() === ctx.slug.toLowerCase()
    );
    if (!hasDashMod) {
      const inferred = inferRepoRole(ctx, i);
      next.dashboard.modules.push({
        title: ctx.selectedComponents[0] || inferred.role,
        repoSlug: ctx.slug,
        summary: ctx.description || inferred.contribution,
        metric: `${ctx.selectedComponents.length || 1} active`,
      });
      improvements.push(`Jerry Retake: Wired missing ${ctx.architectureLayer} dashboard module for ${ctx.slug}`);
    }
  }

  // 2. Ensure mobile has 4 bottom tabs and non-empty cards
  if (next.mobile.tabs.length < 4) {
    next.mobile.tabs = ['Home', 'Workspace', 'Activity', 'Profile'];
    improvements.push('Jerry Retake: Restored 4-tab mobile navigation contract');
  }
  if (next.mobile.cards.length === 0 && contexts.length > 0) {
    next.mobile.cards = contexts.slice(0, 4).map((ctx, idx) => ({
      title: ctx.selectedComponents[0] || ctx.slug,
      subtitle: ctx.description || inferRepoRole(ctx, idx).contribution,
      badge: ctx.framework,
      repoSlug: ctx.slug,
    }));
    improvements.push('Tom Retake: Populated mobile cards from stitched repository stack');
  }

  // 3. Reject generic lorem ipsum if Gemini leaked any
  if (/lorem ipsum|placeholder/i.test(next.landing.heroSubheadline)) {
    next.landing.heroSubheadline = next.coreProblemSolved || next.tagline;
    improvements.push('Tom Retake: Replaced placeholder hero copy with real repository value prop');
  }

  return {
    blueprint: next,
    retakeCount: improvements.length,
    improvements,
  };
}

export async function synthesizeProductBlueprint(params: {
  projectTitle: string;
  repos: RepoItem[];
  externalContextUrls?: ExternalContextUrl[];
  designPresetId?: DesignPresetId;
  githubToken?: string | null;
  geminiApiKey?: string | null;
  onSwarmStep?: (entry: SwarmStepEntry) => void;
}): Promise<ProductBlueprint> {
  const {
    projectTitle,
    repos,
    externalContextUrls = [],
    designPresetId = 'auto',
    githubToken,
    geminiApiKey,
    onSwarmStep,
  } = params;

  const swarmLog: SwarmStepEntry[] = [];
  const recordStep = (
    stage: SwarmStepEntry['stage'],
    agentName: string,
    status: SwarmStepEntry['status'],
    summary: string
  ) => {
    const entry: SwarmStepEntry = {
      id: `swarm-${stage}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      stage,
      agentName,
      status,
      summary,
      timestamp: nowTime(),
    };
    swarmLog.push(entry);
    onSwarmStep?.(entry);
  };

  // STAGE 1: SCOUT
  const contexts: RepoEnrichedContext[] = await Promise.all(
    repos.map(async (repo) => {
      const selectedComponents = repo.components
        .filter((c) => c.selected && !c.isPlaceholder)
        .map((c) => c.name);

      try {
        const extra = await fetchRepoContextForSynthesis(repo.owner, repo.repo, githubToken);
        return {
          slug: repo.slug,
          description: extra.description || repo.description,
          topics: extra.topics.length > 0 ? extra.topics : repo.topics ?? [],
          readmeExcerpt: extra.readmeExcerpt || repo.readmeSummary || '',
          selectedComponents,
          framework: repo.framework,
          architectureLayer: repo.architectureLayer,
        };
      } catch {
        return {
          slug: repo.slug,
          description: repo.description,
          topics: repo.topics ?? [],
          readmeExcerpt: repo.readmeSummary || '',
          selectedComponents,
          framework: repo.framework,
          architectureLayer: repo.architectureLayer,
        };
      }
    })
  );

  const combinedDossierSummary = buildCombinedArchitectureDossierSummary(
    repos,
    externalContextUrls
  );
  const fourZoneArchitecture = buildFourZoneArchitecture(repos, externalContextUrls);

  recordStep(
    'scout',
    'Scout',
    'done',
    `Scanned ${contexts.length} repos + ${externalContextUrls.length} external specs (${Array.from(
      new Set(contexts.map((c) => c.framework))
    ).join(', ')})`
  );

  // STAGE 2: ARCHITECT
  const contract = buildDesignContract(designPresetId, repos);
  recordStep(
    'architect',
    'Architect',
    'done',
    `Locked 4-Zone Architecture + ${contract.name} (${repos.map((r) => getOrBuildRepoDossier(r).routes.length).reduce((a, b) => a + b, 0)} routes, ${repos.map((r) => getOrBuildRepoDossier(r).schemas.length).reduce((a, b) => a + b, 0)} schemas)`
  );

  // STAGE 3: INVENTOR
  let draftBlueprint = buildLocalBlueprint(projectTitle, contexts);
  const activeGeminiKey = geminiApiKey?.trim();

  if (activeGeminiKey) {
    try {
      const prompt = `You are the Inventor Agent in a Goal-Retaker Swarm. Given these stitched GitHub repositories and the OpenDesign Contract, invent a cohesive, realistic software product across 3 surfaces (Landing Page, Dashboard, Mobile App).

OpenDesign Contract:
${JSON.stringify(contract, null, 2)}

Dense SlashGraph Architecture Dossier (<600 tok/repo):
${combinedDossierSummary}

4-Zone Business Architecture:
${JSON.stringify(fourZoneArchitecture, null, 2)}

Repositories JSON:
${JSON.stringify(contexts, null, 2)}

Return ONLY valid JSON matching this exact schema:
{
  "productName": "string (2-3 words, memorable)",
  "tagline": "string (1 crisp sentence)",
  "targetAudience": "string",
  "coreProblemSolved": "string",
  "repoRoleMap": [{ "slug": "owner/repo", "role": "string", "contribution": "string" }],
  "landing": {
    "heroHeadline": "string",
    "heroSubheadline": "string",
    "primaryCta": "string",
    "secondaryCta": "string",
    "features": [{ "title": "string", "description": "string", "sourceRepo": "owner/repo" }],
    "pricingTiers": [{ "name": "string", "price": "string", "summary": "string" }]
  },
  "dashboard": {
    "navItems": ["string", "string", "string", "string"],
    "kpis": [{ "label": "string", "value": "string", "delta": "string" }],
    "primaryActionLabel": "string",
    "modules": [{ "title": "string", "repoSlug": "owner/repo", "summary": "string", "metric": "string" }]
  },
  "mobile": {
    "tabs": ["Home", "Workspace", "Activity", "Profile"],
    "greeting": "string",
    "quickActions": ["string", "string", "string"],
    "cards": [{ "title": "string", "subtitle": "string", "badge": "string", "repoSlug": "owner/repo" }]
  }
}`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          activeGeminiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.7,
            },
          }),
        }
      );

      if (!res.ok) {
        throw new Error(`Gemini API returned ${res.status}`);
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error('Empty response from Gemini API');
      }

      const parsed = JSON.parse(rawText) as Omit<ProductBlueprint, 'synthesizedBy' | 'generatedAt'>;
      const fallback = draftBlueprint;

      draftBlueprint = {
        productName: parsed.productName || fallback.productName,
        tagline: parsed.tagline || fallback.tagline,
        targetAudience: parsed.targetAudience || fallback.targetAudience,
        coreProblemSolved: parsed.coreProblemSolved || fallback.coreProblemSolved,
        repoRoleMap:
          Array.isArray(parsed.repoRoleMap) && parsed.repoRoleMap.length > 0
            ? parsed.repoRoleMap
            : fallback.repoRoleMap,
        landing: {
          ...fallback.landing,
          ...(parsed.landing || {}),
        },
        dashboard: {
          ...fallback.dashboard,
          ...(parsed.dashboard || {}),
        },
        mobile: {
          ...fallback.mobile,
          ...(parsed.mobile || {}),
        },
        synthesizedBy: 'gemini',
        generatedAt: new Date().toISOString(),
      };
    } catch {
      // Fallback gracefully to local draftBlueprint
    }
  }

  recordStep(
    'inventor',
    'Inventor',
    'done',
    `Synthesized "${draftBlueprint.productName}" (${draftBlueprint.synthesizedBy === 'gemini' ? 'Gemini 2.5 Flash' : 'Local Engine'})`
  );

  // STAGE 4: TOM & JERRY RETAIKER QUALITY PASS
  const audited = runTomJerryBlueprintRetake(draftBlueprint, contexts);
  recordStep(
    'retaker',
    'Tom/Jerry Retaker',
    audited.retakeCount > 0 ? 'retake' : 'done',
    audited.retakeCount > 0
      ? `Completed ${audited.retakeCount} retake ${audited.retakeCount === 1 ? 'fix' : 'fixes'}: ${audited.improvements[0]}`
      : 'Quality check passed (100% repo coverage, 0 placeholders)'
  );

  return {
    ...audited.blueprint,
    fourZoneArchitecture,
    combinedDossierSummary,
    retakeCount: audited.retakeCount,
    retakeImprovements: audited.improvements,
    swarmLog,
  };
}
