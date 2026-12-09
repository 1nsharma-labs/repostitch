import type { ProductBlueprint, RepoItem, RepoRoleMapping } from '../types/repostitch';
import { fetchRepoContextForSynthesis } from './github';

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
}

function inferRepoRole(ctx: RepoEnrichedContext, index: number): { role: string; contribution: string } {
  const text = `${ctx.slug} ${ctx.description} ${ctx.topics.join(' ')} ${ctx.selectedComponents.join(' ')}`.toLowerCase();

  if (/shadcn|radix|ui|tailwind|design|component/.test(text)) {
    return {
      role: 'Design Shell & UI Primitives',
      contribution: `Supplies responsive navigation, dark-mode surfaces, and ${ctx.selectedComponents[0] || 'core UI primitives'}.`,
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
      contribution: `Handles client-side session mocks, workspace roles, and protected views.`,
    };
  }
  if (/doc|mdx|content|markdown|fumadocs/.test(text)) {
    return {
      role: 'Interactive Knowledge Base',
      contribution: `Embeds live documentation, searchable guides, and inline reference panels.`,
    };
  }
  if (/table|data|chart|analytics|dashboard/.test(text)) {
    return {
      role: 'Data Grid & Telemetry',
      contribution: `Renders structured metrics, live filters, and operational tables.`,
    };
  }

  return {
    role: index === 0 ? 'Core Application Shell' : `Feature Module #${index + 1}`,
    contribution: ctx.description || `Integrates ${ctx.selectedComponents.join(', ') || ctx.framework} capabilities.`,
  };
}

export function buildLocalBlueprint(
  projectTitle: string,
  contexts: RepoEnrichedContext[]
): ProductBlueprint {
  const combined = contexts
    .map((c) => `${c.slug} ${c.description} ${c.topics.join(' ')}`)
    .join(' ')
    .toLowerCase();

  const hasAI = /ai|llm|chat|prompt|webui|copilot/.test(combined);
  const hasCanvas = /canvas|draw|tldraw|excalidraw|diagram|board/.test(combined);
  const hasDocs = /doc|mdx|fumadocs|markdown/.test(combined);
  const hasAuth = /auth|session|saas|dashboard/.test(combined);

  let productName = projectTitle.trim() || 'StitchForge Studio';
  if (productName === 'My AI Workspace Stitch') {
    if (hasAI && hasCanvas) productName = 'SketchMind Studio';
    else if (hasAI && hasDocs) productName = 'DocPilot Cloud';
    else if (hasAuth) productName = 'PulseOps Workspace';
    else productName = contexts[0] ? `${contexts[0].slug.split('/')[1] || contexts[0].slug} Studio` : 'StitchForge App';
  }

  const tagline = hasAI && hasCanvas
    ? 'Think visually with an AI copilot and live collaborative canvas in one unified workspace.'
    : hasAI && hasDocs
      ? 'Interactive documentation paired with an embedded streaming AI assistant.'
      : `A unified ${contexts.length}-repo product combining ${contexts.map((c) => c.slug).join(', ')}.`;

  const targetAudience = hasAI
    ? 'Product engineers, indie builders, and AI-native teams shipping interactive tools'
    : 'Frontend teams and open-source builders prototyping multi-module web apps';

  const coreProblemSolved = `Eliminates context-switching by unifying ${contexts
    .map((c) => c.slug)
    .join(' + ')} into one cohesive Landing Page, Dashboard, and Mobile companion.`;

  const repoRoleMap: RepoRoleMapping[] = contexts.map((ctx, idx) => {
    const inferred = inferRepoRole(ctx, idx);
    return {
      slug: ctx.slug,
      role: inferred.role,
      contribution: inferred.contribution,
    };
  });

  const features = contexts.slice(0, 4).map((ctx, idx) => {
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
      navItems: ['Overview', ...contexts.slice(0, 3).map((c) => c.slug.split('/').pop() || c.slug), 'Settings'],
      kpis: [
        { label: 'Active Modules', value: String(contexts.length), delta: '+100% synced' },
        {
          label: 'Stitched Components',
          value: String(contexts.reduce((s, c) => s + Math.max(1, c.selectedComponents.length), 0)),
          delta: 'Zero backend',
        },
        { label: 'Runtime Latency', value: '38ms', delta: 'Browser HMR' },
      ],
      primaryActionLabel: hasAI ? 'Run AI Workflow' : 'Sync Workspace',
      modules: contexts.map((ctx, idx) => ({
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
        hasCanvas ? 'New Sketch' : 'Inspect',
        'Share Link',
      ],
      cards: contexts.slice(0, 4).map((ctx, idx) => ({
        title: ctx.selectedComponents[0] || ctx.slug,
        subtitle: ctx.description || inferRepoRole(ctx, idx).contribution,
        badge: ctx.framework,
        repoSlug: ctx.slug,
      })),
    },
  };
}

export async function synthesizeProductBlueprint(params: {
  projectTitle: string;
  repos: RepoItem[];
  githubToken?: string | null;
  geminiApiKey?: string | null;
}): Promise<ProductBlueprint> {
  const { projectTitle, repos, githubToken, geminiApiKey } = params;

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
          readmeExcerpt: extra.readmeExcerpt,
          selectedComponents,
          framework: repo.framework,
        };
      } catch {
        return {
          slug: repo.slug,
          description: repo.description,
          topics: repo.topics ?? [],
          readmeExcerpt: '',
          selectedComponents,
          framework: repo.framework,
        };
      }
    })
  );

  const activeGeminiKey = geminiApiKey?.trim();
  if (!activeGeminiKey) {
    return buildLocalBlueprint(projectTitle, contexts);
  }

  try {
    const prompt = `You are a Principal Product Architect. Given these stitched GitHub repositories, invent a cohesive, realistic software product that combines their capabilities across 3 surfaces (Landing Page, Dashboard, Mobile App).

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
    const fallback = buildLocalBlueprint(projectTitle, contexts);

    return {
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
    return buildLocalBlueprint(projectTitle, contexts);
  }
}
