import type {
  DesignPresetId,
  ProductBlueprint,
  RepoItem,
  SurfaceMode,
} from '../types/repostitch';
import { DESIGN_PRESETS, type DesignSystemPreset } from './designPresets';

export interface GeneratedDesignResult {
  html: string;
  source: 'gemini' | 'local';
}

function extractCleanHtmlDocument(rawText: string): string | null {
  let cleaned = rawText.trim();
  const fenceMatch = cleaned.match(/```(?:html)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }
  const doctypeIdx = cleaned.search(/<!doctype\s+html/i);
  const htmlIdx = cleaned.search(/<html[\s>]/i);
  const startIdx = doctypeIdx !== -1 ? doctypeIdx : htmlIdx;
  if (startIdx === -1) return null;

  cleaned = cleaned.slice(startIdx);
  if (!/<\/html>/i.test(cleaned)) {
    cleaned += '\n</html>';
  }
  return cleaned;
}

function resolveEffectivePreset(
  presetId: DesignPresetId,
  repos: RepoItem[],
  surface: SurfaceMode
): DesignSystemPreset {
  if (presetId !== 'auto') return DESIGN_PRESETS[presetId];
  const combined = repos
    .map((r) => `${r.slug} ${r.framework} ${r.architectureLayer} ${r.description}`)
    .join(' ')
    .toLowerCase();

  if (surface === 'mobile') return DESIGN_PRESETS.tactile;
  if (/rust|go|telemetry|osint|security|mcp|cli/.test(combined)) return DESIGN_PRESETS['dark-ops'];
  if (/docs|notion|cms|blog|stripe|saas|commerce/.test(combined)) return DESIGN_PRESETS['crisp-saas'];
  return DESIGN_PRESETS.obsidian;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildLocalStitchHtml(params: {
  blueprint: ProductBlueprint;
  repos: RepoItem[];
  surface: SurfaceMode;
  presetId: DesignPresetId;
}): string {
  const { blueprint, repos, surface, presetId } = params;
  const preset = resolveEffectivePreset(presetId, repos, surface);
  const t = preset.paletteTokens;
  const isLight = preset.themeMode === 'light';
  const radiusCard = preset.id === 'tactile' ? 'rounded-2xl' : 'rounded-xl';
  const radiusBtn = preset.id === 'tactile' ? 'rounded-full' : 'rounded-lg';

  const repoPayload = repos.map((r) => ({
    slug: r.slug,
    stack: r.framework,
    layer: r.architectureLayer,
    description: r.description,
    readmeSummary: r.readmeSummary || '',
    modules: r.components
      .filter((c) => c.selected && !c.isPlaceholder)
      .map((c) => ({ name: c.name, kind: c.category, filePath: c.filePath })),
  }));

  const safeProduct = escapeHtml(blueprint.productName);
  const safeTagline = escapeHtml(blueprint.tagline);
  const safeHero = escapeHtml(blueprint.landing.heroHeadline);
  const safeSubHero = escapeHtml(blueprint.landing.heroSubheadline);

  return `<!DOCTYPE html>
<html lang="en" class="${isLight ? '' : 'dark'}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeProduct}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://unpkg.com/lucide@latest"></script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    body {
      font-family: 'Inter', system-ui, sans-serif;
      background-color: ${t.background};
      color: ${t.text};
      margin: 0;
    }
    .font-mono { font-family: 'JetBrains Mono', monospace; }
  </style>
</head>
<body class="min-h-screen antialiased">
  <div id="app" class="min-h-screen flex flex-col">
    <!-- Top Header -->
    <header style="background:${t.surfaceMuted};border-color:${t.border}" class="border-b px-5 h-14 flex items-center justify-between gap-3 sticky top-0 z-20 backdrop-blur">
      <div class="flex items-center gap-2.5 min-w-0">
        <span style="background:${t.primary}" class="w-7 h-7 ${radiusBtn} flex items-center justify-center text-white font-mono text-xs font-bold shrink-0">
          ${safeProduct.charAt(0).toUpperCase()}
        </span>
        <div class="min-w-0">
          <div class="text-sm font-semibold truncate">${safeProduct}</div>
          <div style="color:${t.mutedText}" class="text-[11px] font-mono truncate">${escapeHtml(preset.name)} · ${repos.length} repos stitched</div>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <span style="background:${t.surface};border-color:${t.border};color:${t.secondary}" class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-mono text-[11px]">
          <span style="background:${t.secondary}" class="w-1.5 h-1.5 rounded-full"></span>
          ${escapeHtml(surface.toUpperCase())}
        </span>
        <button id="open-runner-btn" type="button" style="background:${t.primary};color:${isLight ? '#FFFFFF' : '#09090B'}" class="${radiusBtn} px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition">
          <i data-lucide="play" class="w-3.5 h-3.5"></i>
          <span>${escapeHtml(blueprint.dashboard.primaryActionLabel)}</span>
        </button>
      </div>
    </header>

    ${
      surface === 'landing'
        ? `
    <!-- LANDING PAGE SURFACE -->
    <main class="flex-1 max-w-5xl mx-auto w-full p-6 space-y-8">
      <section style="background:${t.surface};border-color:${t.border}" class="${radiusCard} border p-7 sm:p-10 text-center space-y-5 relative overflow-hidden">
        <span style="background:${t.surfaceMuted};border-color:${t.border};color:${t.primary}" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border font-mono text-xs">
          <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
          <span>${escapeHtml(blueprint.targetAudience)}</span>
        </span>
        <h1 class="text-3xl sm:text-4xl font-bold tracking-tight max-w-3xl mx-auto">${safeHero}</h1>
        <p style="color:${t.mutedText}" class="text-sm sm:text-base max-w-2xl mx-auto">${safeSubHero}</p>
        <form id="waitlist-form" class="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <input id="waitlist-email" type="email" required placeholder="engineer@company.dev" style="background:${t.background};border-color:${t.border};color:${t.text}" class="${radiusBtn} border px-3.5 py-2 text-xs font-mono w-64 focus:outline-none" />
          <button type="submit" style="background:${t.primary};color:${isLight ? '#FFFFFF' : '#09090B'}" class="${radiusBtn} px-4 py-2 text-xs font-semibold hover:opacity-90 transition">
            <span id="waitlist-cta">${escapeHtml(blueprint.landing.primaryCta)}</span>
          </button>
        </form>
        <div id="waitlist-status" style="color:${t.secondary}" class="hidden text-xs font-mono"></div>
      </section>

      <!-- Stack & Capability Feature Grid -->
      <section class="space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-lg font-semibold">Synthesized Multi-Stack Capabilities</h2>
          <span style="color:${t.mutedText}" class="font-mono text-xs">${repos.length} repositories wired</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          ${blueprint.landing.features
            .map(
              (f, idx) => `
          <article style="background:${t.surface};border-color:${t.border}" class="${radiusCard} border p-5 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span style="color:${t.secondary}" class="font-mono text-xs">${escapeHtml(f.sourceRepo)}</span>
              <span style="background:${t.surfaceMuted};border-color:${t.border};color:${t.mutedText}" class="px-2 py-0.5 rounded font-mono text-[11px] border">Module #${idx + 1}</span>
            </div>
            <h3 class="text-base font-semibold">${escapeHtml(f.title)}</h3>
            <p style="color:${t.mutedText}" class="text-xs leading-relaxed">${escapeHtml(f.description)}</p>
          </article>`
            )
            .join('')}
        </div>
      </section>

      <!-- Interactive Pricing Tiers -->
      <section class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        ${blueprint.landing.pricingTiers
          .map(
            (tier, idx) => `
        <button type="button" data-tier="${escapeHtml(tier.name)}" style="background:${t.surface};border-color:${idx === 1 ? t.primary : t.border}" class="tier-btn text-left ${radiusCard} border p-5 space-y-2 transition">
          <div style="color:${t.mutedText}" class="font-mono text-xs">${escapeHtml(tier.name)}</div>
          <div class="text-2xl font-bold">${escapeHtml(tier.price)}</div>
          <p style="color:${t.mutedText}" class="text-xs">${escapeHtml(tier.summary)}</p>
        </button>`
          )
          .join('')}
      </section>
    </main>`
        : surface === 'mobile'
          ? `
    <!-- MOBILE APP SURFACE -->
    <main class="flex-1 flex items-center justify-center p-5">
      <div style="background:${t.surfaceMuted};border-color:${t.border}" class="w-full max-w-[350px] rounded-[30px] border-4 overflow-hidden shadow-2xl flex flex-col min-h-[560px]">
        <div style="background:${t.background}" class="h-7 px-5 flex items-center justify-between text-[10px] font-mono">
          <span>9:41</span>
          <span style="background:${t.border}" class="w-16 h-1.5 rounded-full"></span>
          <span style="color:${t.secondary}">LIVE</span>
        </div>

        <div class="flex-1 p-4 space-y-3.5 overflow-y-auto">
          <div class="flex items-center justify-between">
            <div>
              <div id="mobile-tab-title" style="color:${t.secondary}" class="font-mono text-[11px] uppercase">${escapeHtml(blueprint.mobile.tabs[0] || 'Home')}</div>
              <h1 class="text-base font-bold">${escapeHtml(blueprint.mobile.greeting)}</h1>
            </div>
            <span style="background:${t.primary};color:${isLight ? '#FFFFFF' : '#09090B'}" class="w-8 h-8 rounded-full flex items-center justify-center font-mono text-xs font-bold">
              ${safeProduct.charAt(0).toUpperCase()}
            </span>
          </div>

          <div class="flex flex-wrap gap-1.5">
            ${blueprint.mobile.quickActions
              .map(
                (act) => `
            <button type="button" data-action="${escapeHtml(act)}" style="background:${t.surface};border-color:${t.border}" class="mobile-action-btn px-3 py-1.5 rounded-full border font-mono text-[11px] hover:opacity-80">
              ${escapeHtml(act)}
            </button>`
              )
              .join('')}
          </div>

          <div id="mobile-toast" style="background:${t.surface};border-color:${t.secondary};color:${t.secondary}" class="hidden px-3 py-2 rounded-xl border font-mono text-[11px]"></div>

          <div class="space-y-2.5">
            ${blueprint.mobile.cards
              .map(
                (card) => `
            <div style="background:${t.surface};border-color:${t.border}" class="rounded-2xl border p-3.5 space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-semibold">${escapeHtml(card.title)}</span>
                <span style="color:${t.primary};background:${t.surfaceMuted}" class="px-2 py-0.5 rounded-full font-mono text-[10px]">${escapeHtml(card.badge)}</span>
              </div>
              <p style="color:${t.mutedText}" class="text-[11px] leading-snug">${escapeHtml(card.subtitle)}</p>
              <div style="color:${t.mutedText}" class="font-mono text-[10px]">${escapeHtml(card.repoSlug)}</div>
            </div>`
              )
              .join('')}
          </div>
        </div>

        <nav style="background:${t.background};border-color:${t.border}" class="h-13 border-t py-2.5 px-2 flex items-center justify-around">
          ${blueprint.mobile.tabs
            .map(
              (tab, idx) => `
          <button type="button" data-mobile-tab="${escapeHtml(tab)}" style="color:${idx === 0 ? t.secondary : t.mutedText}" class="mobile-tab-btn px-2 py-1 rounded font-mono text-[11px]">
            ${escapeHtml(tab)}
          </button>`
            )
            .join('')}
        </nav>
      </div>
    </main>`
          : `
    <!-- DASHBOARD SURFACE -->
    <div class="flex-1 grid grid-cols-1 md:grid-cols-12">
      <aside style="background:${t.surfaceMuted};border-color:${t.border}" class="md:col-span-3 border-b md:border-b-0 md:border-r p-4 space-y-4">
        <div class="space-y-1">
          ${blueprint.dashboard.navItems
            .map(
              (nav, idx) => `
          <button type="button" data-nav="${escapeHtml(nav)}" style="${idx === 0 ? `background:${t.surface};border-color:${t.border};color:${t.text}` : `color:${t.mutedText}`}" class="dash-nav-btn w-full text-left px-3 py-2 ${radiusBtn} border border-transparent text-xs font-medium flex items-center justify-between">
            <span>${escapeHtml(nav)}</span>
            <i data-lucide="chevron-right" class="w-3.5 h-3.5 opacity-60"></i>
          </button>`
            )
            .join('')}
        </div>

        <div style="border-color:${t.border}" class="pt-3 border-t space-y-2">
          <div style="color:${t.mutedText}" class="font-mono text-[11px] uppercase tracking-wider px-1">Architecture Stack</div>
          ${repos
            .map(
              (r) => `
          <div style="background:${t.surface};border-color:${t.border}" class="p-2.5 ${radiusBtn} border space-y-1">
            <div class="flex items-center justify-between gap-1.5">
              <span class="font-mono text-[11px] font-semibold truncate">${escapeHtml(r.slug)}</span>
              <span style="color:${t.secondary}" class="font-mono text-[10px] shrink-0">${escapeHtml(r.framework)}</span>
            </div>
            <div style="color:${t.mutedText}" class="font-mono text-[10px]">${escapeHtml(r.architectureLayer)}</div>
          </div>`
            )
            .join('')}
        </div>
      </aside>

      <main class="md:col-span-9 p-5 space-y-5 overflow-y-auto">
        <!-- KPI Strip + Sparkline -->
        <section class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          ${blueprint.dashboard.kpis
            .map(
              (kpi) => `
          <div style="background:${t.surface};border-color:${t.border}" class="${radiusCard} border p-4 space-y-1">
            <div style="color:${t.mutedText}" class="font-mono text-[11px]">${escapeHtml(kpi.label)}</div>
            <div class="text-2xl font-bold tracking-tight">${escapeHtml(kpi.value)}</div>
            <div style="color:${t.secondary}" class="font-mono text-[11px]">${escapeHtml(kpi.delta)}</div>
          </div>`
            )
            .join('')}
        </section>

        <!-- Search & Layer Filter -->
        <section class="flex flex-wrap items-center justify-between gap-2">
          <div class="relative flex-1 min-w-[200px]">
            <input id="module-search" type="search" placeholder="Filter stitched modules, APIs, or agents..." style="background:${t.surface};border-color:${t.border};color:${t.text}" class="w-full ${radiusBtn} border px-3 py-2 text-xs font-mono focus:outline-none" />
          </div>
          <div id="active-section-label" style="color:${t.mutedText}" class="font-mono text-xs">
            View: ${escapeHtml(blueprint.dashboard.navItems[0] || 'Overview')}
          </div>
        </section>

        <!-- Polyglot Repo Modules -->
        <section id="modules-grid" class="grid grid-cols-1 lg:grid-cols-2 gap-3.5"></section>

        <!-- Interactive Command / Execution Output -->
        <section style="background:${t.surface};border-color:${t.border}" class="${radiusCard} border p-4 space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold inline-flex items-center gap-1.5">
              <i data-lucide="terminal" class="w-3.5 h-3.5" style="color:${t.primary}"></i>
              <span>Interactive Runtime Bridge</span>
            </span>
            <span style="color:${t.mutedText}" class="font-mono text-[11px]">${safeTagline}</span>
          </div>
          <div id="bridge-log" style="background:${t.background};border-color:${t.border};color:${t.mutedText}" class="${radiusBtn} border p-3 font-mono text-xs space-y-1 max-h-36 overflow-y-auto">
            <div>✓ ${safeProduct} initialized with ${repos.length} polyglot repositories.</div>
          </div>
          <form id="bridge-form" class="flex items-center gap-2">
            <input id="bridge-input" type="text" placeholder="Run a prompt, API probe, or agent command..." style="background:${t.background};border-color:${t.border};color:${t.text}" class="flex-1 ${radiusBtn} border px-3 py-1.5 text-xs font-mono focus:outline-none" />
            <button type="submit" style="background:${t.secondary};color:${isLight ? '#FFFFFF' : '#09090B'}" class="${radiusBtn} px-3.5 py-1.5 text-xs font-semibold">Execute</button>
          </form>
        </section>
      </main>
    </div>`
    }
  </div>

  <script>
    const REPOS = ${JSON.stringify(repoPayload)};
    const TOKENS = ${JSON.stringify(t)};

    function renderModules(query = '') {
      const grid = document.getElementById('modules-grid');
      if (!grid) return;
      const q = query.trim().toLowerCase();
      const filtered = REPOS.filter((r) =>
        !q ||
        r.slug.toLowerCase().includes(q) ||
        r.stack.toLowerCase().includes(q) ||
        r.layer.toLowerCase().includes(q) ||
        r.modules.some((m) => m.name.toLowerCase().includes(q))
      );

      grid.innerHTML = filtered.map((repo) => {
        const pills = repo.modules.slice(0, 4).map((m) =>
          '<button type="button" data-run-mod="' + repo.slug + '::' + m.name + '" style="background:' + TOKENS.surfaceMuted + ';border-color:' + TOKENS.border + '" class="mod-pill px-2 py-1 rounded border font-mono text-[11px] hover:opacity-80">' +
            '<span style="color:' + TOKENS.secondary + '">[' + m.kind.toUpperCase() + ']</span> ' + m.name +
          '</button>'
        ).join('');

        return '<article style="background:' + TOKENS.surface + ';border-color:' + TOKENS.border + '" class="${radiusCard} border p-4 space-y-2.5">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<span class="font-mono text-xs font-semibold truncate">' + repo.slug + '</span>' +
            '<span style="color:' + TOKENS.primary + ';background:' + TOKENS.surfaceMuted + ';border-color:' + TOKENS.border + '" class="px-2 py-0.5 rounded border font-mono text-[10px]">' + repo.stack + ' · ' + repo.layer + '</span>' +
          '</div>' +
          '<p style="color:' + TOKENS.mutedText + '" class="text-xs leading-relaxed">' + (repo.description || 'Connected repository module') + '</p>' +
          '<div class="flex flex-wrap gap-1.5">' + (pills || '<span style="color:' + TOKENS.mutedText + '" class="font-mono text-[11px]">Core repository linked</span>') + '</div>' +
        '</article>';
      }).join('');

      document.querySelectorAll('.mod-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          const log = document.getElementById('bridge-log');
          if (log) {
            const line = document.createElement('div');
            line.style.color = TOKENS.secondary;
            line.textContent = '▶ Executed ' + btn.getAttribute('data-run-mod') + ' (200 OK · 24ms)';
            log.appendChild(line);
            log.scrollTop = log.scrollHeight;
          }
        });
      });
    }

    renderModules();

    const searchEl = document.getElementById('module-search');
    if (searchEl) {
      searchEl.addEventListener('input', (e) => renderModules(e.target.value));
    }

    document.querySelectorAll('.dash-nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.dash-nav-btn').forEach((b) => {
          b.style.background = 'transparent';
          b.style.borderColor = 'transparent';
          b.style.color = TOKENS.mutedText;
        });
        btn.style.background = TOKENS.surface;
        btn.style.borderColor = TOKENS.border;
        btn.style.color = TOKENS.text;
        const lbl = document.getElementById('active-section-label');
        if (lbl) lbl.textContent = 'View: ' + btn.getAttribute('data-nav');
      });
    });

    const bridgeForm = document.getElementById('bridge-form');
    if (bridgeForm) {
      bridgeForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('bridge-input');
        const log = document.getElementById('bridge-log');
        if (input && input.value.trim() && log) {
          const line = document.createElement('div');
          line.style.color = TOKENS.text;
          line.textContent = '→ ' + input.value.trim() + ' — dispatched across ' + REPOS.length + ' stitched modules';
          log.appendChild(line);
          log.scrollTop = log.scrollHeight;
          input.value = '';
        }
      });
    }

    const openRunnerBtn = document.getElementById('open-runner-btn');
    if (openRunnerBtn) {
      openRunnerBtn.addEventListener('click', () => {
        const log = document.getElementById('bridge-log');
        if (log) {
          const line = document.createElement('div');
          line.style.color = TOKENS.secondary;
          line.textContent = '✓ Workflow pulse completed across ' + REPOS.map((r) => r.slug).join(', ');
          log.appendChild(line);
          log.scrollTop = log.scrollHeight;
        }
      });
    }

    const waitlistForm = document.getElementById('waitlist-form');
    if (waitlistForm) {
      waitlistForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const cta = document.getElementById('waitlist-cta');
        const status = document.getElementById('waitlist-status');
        if (cta) cta.textContent = 'Access Requested ✓';
        if (status) {
          status.textContent = '✓ Added to ${safeProduct} early access queue.';
          status.classList.remove('hidden');
        }
      });
    }

    document.querySelectorAll('.tier-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tier-btn').forEach((b) => (b.style.borderColor = TOKENS.border));
        btn.style.borderColor = TOKENS.primary;
      });
    });

    document.querySelectorAll('.mobile-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mobile-tab-btn').forEach((b) => (b.style.color = TOKENS.mutedText));
        btn.style.color = TOKENS.secondary;
        const title = document.getElementById('mobile-tab-title');
        if (title) title.textContent = btn.getAttribute('data-mobile-tab');
      });
    });

    document.querySelectorAll('.mobile-action-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const toast = document.getElementById('mobile-toast');
        if (toast) {
          toast.textContent = '✓ Executed ' + btn.getAttribute('data-action');
          toast.classList.remove('hidden');
        }
      });
    });

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  </script>
</body>
</html>`;
}

export async function generateStitchHtml(params: {
  blueprint: ProductBlueprint;
  repos: RepoItem[];
  surface: SurfaceMode;
  presetId: DesignPresetId;
  geminiApiKey?: string | null;
}): Promise<GeneratedDesignResult> {
  const { blueprint, repos, surface, presetId, geminiApiKey } = params;
  const activeKey = geminiApiKey?.trim();
  const preset = DESIGN_PRESETS[presetId];

  if (!activeKey) {
    return {
      html: buildLocalStitchHtml({ blueprint, repos, surface, presetId }),
      source: 'local',
    };
  }

  const repoSummaries = repos.map((r) => ({
    slug: r.slug,
    stackBadge: r.framework,
    architectureLayer: r.architectureLayer,
    detectedStacks: r.detectedStacks,
    description: r.description,
    readmeSummary: r.readmeSummary || '',
    selectedModules: r.components
      .filter((c) => c.selected && !c.isPlaceholder)
      .map((c) => ({ name: c.name, kind: c.category, path: c.filePath })),
  }));

  const surfaceInstruction =
    surface === 'landing'
      ? 'Design a conversion-grade SaaS / Developer Product LANDING PAGE with hero, interactive demo/waitlist form, capability showcase derived from every stitched repo, architecture diagram or live sandbox preview card, and interactive pricing/CTA.'
      : surface === 'mobile'
        ? 'Design a sleek MOBILE APP wrapped inside a centered 360px phone viewport frame with status bar, interactive quick actions, gesture-friendly cards driven by the repos, a working interactive drawer/sheet or modal, and a clickable bottom tab bar that switches views.'
        : 'Design a rich, human-usable interactive WEB APPLICATION DASHBOARD combining all stitched repos into a cohesive workspace: sidebar navigation switching real views, KPI metrics, interactive controls/filters, live simulated API/Agent/Tool execution outputs, and clean SVG/CSS charts or node visualizations.';

  const prompt = `You are a Principal UI/UX Engineer and Frontend Architect (Google Stitch quality).

Generate a COMPLETE, self-contained, interactive HTML5 document for the following invented software product:
Product Name: ${blueprint.productName}
Tagline: ${blueprint.tagline}
Target Audience: ${blueprint.targetAudience}
Core Problem Solved: ${blueprint.coreProblemSolved}

Stitched Repositories & Modules:
${JSON.stringify(repoSummaries, null, 2)}

Target Surface: ${surface.toUpperCase()}
${surfaceInstruction}

Design System Preset: ${preset.name} (${preset.reference})
Theme Directives: ${preset.promptDirectives}
Typography: ${preset.typographyHint}

Technical Requirements:
1. Output ONLY raw valid HTML starting with <!DOCTYPE html> and ending with </html> (NO markdown fences, NO commentary).
2. Load Tailwind CSS via <script src="https://cdn.tailwindcss.com"></script> and Lucide Icons via <script src="https://unpkg.com/lucide@latest"></script> (call lucide.createIcons() at the end of your script).
3. Load Inter and JetBrains Mono from Google Fonts.
4. Make the UI genuinely interactive with Vanilla JavaScript: working tab switches, live search/filters, clickable action buttons that update DOM state realistically, interactive forms/drawers, and realistic domain-specific data derived from the stitched repos (ZERO "Lorem ipsum" or empty placeholders).`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        activeKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.75,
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
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const html = extractCleanHtmlDocument(rawText);
    if (!html) {
      throw new Error('Gemini output did not contain valid HTML');
    }
    return { html, source: 'gemini' };
  } catch {
    return {
      html: buildLocalStitchHtml({ blueprint, repos, surface, presetId }),
      source: 'local',
    };
  }
}

function applyLocalRefinement(
  currentHtml: string,
  instruction: string,
  repos: RepoItem[],
  surface: SurfaceMode,
  blueprint: ProductBlueprint
): string {
  const lower = instruction.toLowerCase();

  if (/\b(light mode|light theme|crisp|stripe|notion)\b/.test(lower)) {
    return buildLocalStitchHtml({
      blueprint,
      repos,
      surface,
      presetId: 'crisp-saas',
    });
  }
  if (/\b(dark mode|obsidian|vercel|linear)\b/.test(lower)) {
    return buildLocalStitchHtml({
      blueprint,
      repos,
      surface,
      presetId: 'obsidian',
    });
  }
  if (/\b(hud|cyber|osint|telemetry|terminal)\b/.test(lower)) {
    return buildLocalStitchHtml({
      blueprint,
      repos,
      surface,
      presetId: 'dark-ops',
    });
  }
  if (/\b(tactile|vibrant|consumer|playful)\b/.test(lower)) {
    return buildLocalStitchHtml({
      blueprint,
      repos,
      surface,
      presetId: 'tactile',
    });
  }

  // Otherwise inject a live interactive refinement banner/module card into the current HTML
  const injectedWidget = `
  <section style="margin:16px auto;max-width:960px;padding:16px;border-radius:12px;border:1px solid #8B5CF6;background:rgba(139,92,246,0.08);font-family:Inter,sans-serif;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px;">
      <strong style="font-size:13px;">Refined Module: ${escapeHtml(instruction)}</strong>
      <span style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#06B6D4;">Applied locally</span>
    </div>
    <p style="font-size:12px;opacity:0.85;margin:0;">
      Interactive module synthesized for "${escapeHtml(instruction)}" across ${repos
        .map((r) => escapeHtml(r.slug))
        .join(', ')}. Add a Gemini API Key for full AI structural redesigns.
    </p>
  </section>`;

  if (/<\/main>/i.test(currentHtml)) {
    return currentHtml.replace(/<\/main>/i, `${injectedWidget}\n</main>`);
  }
  if (/<\/body>/i.test(currentHtml)) {
    return currentHtml.replace(/<\/body>/i, `${injectedWidget}\n</body>`);
  }
  return currentHtml + injectedWidget;
}

export async function refineStitchHtml(params: {
  currentHtml: string;
  instruction: string;
  surface: SurfaceMode;
  presetId: DesignPresetId;
  blueprint: ProductBlueprint;
  repos: RepoItem[];
  geminiApiKey?: string | null;
}): Promise<GeneratedDesignResult> {
  const { currentHtml, instruction, surface, presetId, blueprint, repos, geminiApiKey } = params;
  const activeKey = geminiApiKey?.trim();

  if (!activeKey) {
    return {
      html: applyLocalRefinement(currentHtml, instruction, repos, surface, blueprint),
      source: 'local',
    };
  }

  const activePreset = DESIGN_PRESETS[presetId];
  const prompt = `You are a Principal UI/UX Engineer refining an existing interactive HTML5 + Tailwind CDN + Lucide web application.

Active Design Preset: ${activePreset.name} (${activePreset.promptDirectives})

User Refinement Instruction:
"${instruction}"

Stitched Repositories Available:
${repos.map((r) => `- ${r.slug} (${r.framework} / ${r.architectureLayer}): ${r.description}`).join('\n')}

Current HTML Document:
${currentHtml.slice(0, 24000)}

Instructions:
- Apply the user's requested changes cleanly to the existing HTML document.
- Preserve interactivity, Tailwind CDN, Lucide icons (lucide.createIcons()), and self-contained Vanilla JS.
- Output ONLY the complete updated HTML5 document starting with <!DOCTYPE html> and ending with </html> (NO markdown fences, NO commentary).`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        activeKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.65,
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
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const html = extractCleanHtmlDocument(rawText);
    if (!html) {
      throw new Error('Refined HTML invalid');
    }
    return { html, source: 'gemini' };
  } catch {
    return {
      html: applyLocalRefinement(currentHtml, instruction, repos, surface, blueprint),
      source: 'local',
    };
  }
}
