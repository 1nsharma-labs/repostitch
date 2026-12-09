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

const SVG_ICONS = {
  play: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
  sparkles:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z"/></svg>',
  terminal:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>',
  chevronRight:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>',
  layers:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
};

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
  const radiusCard = preset.id === 'tactile' ? '16px' : '12px';
  const radiusBtn = preset.id === 'tactile' ? '9999px' : '8px';
  const primaryText = isLight ? '#FFFFFF' : '#09090B';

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
  <style>
    :root {
      --bg: ${t.background};
      --surface: ${t.surface};
      --surface-muted: ${t.surfaceMuted};
      --text: ${t.text};
      --muted: ${t.mutedText};
      --border: ${t.border};
      --primary: ${t.primary};
      --secondary: ${t.secondary};
      --on-primary: ${primaryText};
      --r-card: ${radiusCard};
      --r-btn: ${radiusBtn};
    }
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100%;
      background: var(--bg);
      color: var(--text);
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .mono { font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .shell { min-height: 100vh; display: flex; flex-direction: column; }
    .topbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 18px;
      background: var(--surface-muted);
      border-bottom: 1px solid var(--border);
      backdrop-filter: blur(10px);
    }
    .brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .brand-icon {
      width: 28px; height: 28px; border-radius: var(--r-btn);
      background: var(--primary); color: var(--on-primary);
      display: inline-flex; align-items: center; justify-content: center;
      font-weight: 700; font-size: 13px; flex-shrink: 0;
    }
    .brand-title { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .brand-sub { font-size: 11px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .topbar-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .pill {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 4px 10px; border-radius: 9999px;
      background: var(--surface); border: 1px solid var(--border);
      color: var(--secondary); font-size: 11px;
    }
    .dot { width: 6px; height: 6px; border-radius: 9999px; background: var(--secondary); display: inline-block; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      padding: 7px 13px; border-radius: var(--r-btn); border: 1px solid transparent;
      font-size: 12px; font-weight: 600; cursor: pointer;
      transition: opacity 150ms ease-out, border-color 150ms ease-out, transform 150ms ease-out;
    }
    .btn:hover { opacity: 0.92; }
    .btn-primary { background: var(--primary); color: var(--on-primary); }
    .btn-secondary { background: var(--secondary); color: var(--on-primary); }
    .btn-ghost { background: var(--surface); color: var(--text); border-color: var(--border); }
    .btn-ghost:hover { border-color: var(--primary); }
    .input {
      background: var(--bg); color: var(--text); border: 1px solid var(--border);
      border-radius: var(--r-btn); padding: 8px 12px; font-size: 12px; outline: none;
      transition: border-color 150ms ease-out;
    }
    .input:focus { border-color: var(--primary); }
    .card {
      background: var(--surface); border: 1px solid var(--border);
      border-radius: var(--r-card); padding: 16px;
    }

    /* Landing Layout */
    .landing-main { max-width: 980px; width: 100%; margin: 0 auto; padding: 24px 18px 40px; display: flex; flex-direction: column; gap: 28px; }
    .hero {
      background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-card);
      padding: 36px 24px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 14px;
      box-shadow: 0 18px 50px rgba(0, 0, 0, ${isLight ? '0.06' : '0.35'});
    }
    .hero h1 { margin: 0; font-size: clamp(24px, 3.5vw, 36px); line-height: 1.15; letter-spacing: -0.025em; max-width: 720px; }
    .hero p { margin: 0; font-size: 14px; line-height: 1.55; color: var(--muted); max-width: 600px; }
    .waitlist-form { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 4px; }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
    .grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
    .section-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
    .section-head h2 { margin: 0; font-size: 16px; font-weight: 600; }
    .badge-tag {
      display: inline-block; padding: 2px 8px; border-radius: 6px;
      background: var(--surface-muted); border: 1px solid var(--border);
      color: var(--muted); font-size: 11px;
    }
    .tier-btn { text-align: left; cursor: pointer; width: 100%; transition: border-color 150ms ease-out; }
    .tier-price { font-size: 24px; font-weight: 700; margin: 6px 0; }

    /* Dashboard Layout */
    .dash-layout { flex: 1; display: grid; grid-template-columns: 230px 1fr; min-height: 0; }
    @media (max-width: 760px) { .dash-layout { grid-template-columns: 1fr; } }
    .dash-sidebar {
      background: var(--surface-muted); border-right: 1px solid var(--border);
      padding: 14px; display: flex; flex-direction: column; gap: 16px;
    }
    .nav-list { display: flex; flex-direction: column; gap: 4px; }
    .dash-nav-btn {
      width: 100%; display: flex; align-items: center; justify-content: space-between;
      padding: 8px 10px; border-radius: var(--r-btn); border: 1px solid transparent;
      background: transparent; color: var(--muted); font-size: 12px; font-weight: 500; cursor: pointer;
    }
    .dash-nav-btn.active { background: var(--surface); border-color: var(--border); color: var(--text); }
    .stack-list { border-top: 1px solid var(--border); padding-top: 12px; display: flex; flex-direction: column; gap: 8px; }
    .stack-item { background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-btn); padding: 9px 10px; }
    .dash-main { padding: 18px; display: flex; flex-direction: column; gap: 16px; overflow-y: auto; }
    .kpi-card { display: flex; flex-direction: column; gap: 4px; }
    .kpi-val { font-size: 22px; font-weight: 700; letter-spacing: -0.02em; }
    .toolbar-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
    .mod-pills { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
    .mod-pill {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 4px 8px; border-radius: 6px; border: 1px solid var(--border);
      background: var(--surface-muted); color: var(--text); font-size: 11px; cursor: pointer;
    }
    .mod-pill:hover { border-color: var(--secondary); }
    .console-box {
      background: var(--bg); border: 1px solid var(--border); border-radius: var(--r-btn);
      padding: 10px 12px; font-size: 11px; color: var(--muted);
      max-height: 130px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px;
    }
    .bridge-form { display: flex; gap: 8px; }
    .bridge-form .input { flex: 1; min-width: 0; }

    /* Mobile Surface */
    .mobile-stage { flex: 1; display: flex; align-items: center; justify-content: center; padding: 20px; }
    .phone-frame {
      width: 100%; max-width: 350px; min-height: 550px;
      background: var(--surface-muted); border: 4px solid var(--border); border-radius: 30px;
      overflow: hidden; display: flex; flex-direction: column;
      box-shadow: 0 24px 60px rgba(0, 0, 0, ${isLight ? '0.12' : '0.6'});
    }
    .phone-notch {
      height: 28px; background: var(--bg); padding: 0 18px;
      display: flex; align-items: center; justify-content: space-between; font-size: 10px;
    }
    .notch-bar { width: 58px; height: 5px; border-radius: 9999px; background: var(--border); }
    .phone-body { flex: 1; padding: 14px; display: flex; flex-direction: column; gap: 12px; overflow-y: auto; }
    .phone-tabs {
      height: 48px; background: var(--bg); border-top: 1px solid var(--border);
      display: flex; align-items: center; justify-content: space-around; padding: 0 8px;
    }
    .mobile-tab-btn { background: transparent; border: none; font-size: 11px; cursor: pointer; padding: 6px 8px; }
    .hidden { display: none; }
  </style>
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <span class="brand-icon mono">${safeProduct.charAt(0).toUpperCase()}</span>
        <div style="min-width:0">
          <div class="brand-title">${safeProduct}</div>
          <div class="brand-sub mono">${escapeHtml(preset.name)} · ${repos.length} repos stitched</div>
        </div>
      </div>

      <div class="topbar-actions">
        <span class="pill mono">
          <span class="dot"></span>
          <span>${escapeHtml(surface.toUpperCase())}</span>
        </span>
        <button id="open-runner-btn" type="button" class="btn btn-primary">
          ${SVG_ICONS.play}
          <span>${escapeHtml(blueprint.dashboard.primaryActionLabel)}</span>
        </button>
      </div>
    </header>

    ${
      surface === 'landing'
        ? `
    <main class="landing-main">
      <section class="hero">
        <span class="pill mono" style="color:var(--primary)">
          ${SVG_ICONS.sparkles}
          <span>${escapeHtml(blueprint.targetAudience)}</span>
        </span>
        <h1>${safeHero}</h1>
        <p>${safeSubHero}</p>
        <form id="waitlist-form" class="waitlist-form">
          <input id="waitlist-email" class="input mono" type="email" required placeholder="engineer@company.dev" style="width:240px" />
          <button type="submit" class="btn btn-primary">
            <span id="waitlist-cta">${escapeHtml(blueprint.landing.primaryCta)}</span>
          </button>
        </form>
        <div id="waitlist-status" class="mono hidden" style="font-size:12px;color:var(--secondary)"></div>
      </section>

      <section>
        <div class="section-head">
          <h2>Synthesized Multi-Stack Capabilities</h2>
          <span class="mono" style="font-size:11px;color:var(--muted)">${repos.length} repositories wired</span>
        </div>
        <div class="grid-2">
          ${blueprint.landing.features
            .map(
              (f, idx) => `
          <article class="card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
              <span class="mono" style="font-size:11px;color:var(--secondary)">${escapeHtml(f.sourceRepo)}</span>
              <span class="badge-tag mono">Module #${idx + 1}</span>
            </div>
            <h3 style="margin:0 0 6px;font-size:15px;">${escapeHtml(f.title)}</h3>
            <p style="margin:0;font-size:12px;line-height:1.5;color:var(--muted)">${escapeHtml(f.description)}</p>
          </article>`
            )
            .join('')}
        </div>
      </section>

      <section class="grid-3">
        ${blueprint.landing.pricingTiers
          .map(
            (tier, idx) => `
        <button type="button" data-tier="${escapeHtml(tier.name)}" class="card tier-btn" style="border-color:${idx === 1 ? 'var(--primary)' : 'var(--border)'}">
          <div class="mono" style="font-size:11px;color:var(--muted)">${escapeHtml(tier.name)}</div>
          <div class="tier-price">${escapeHtml(tier.price)}</div>
          <div style="font-size:12px;color:var(--muted)">${escapeHtml(tier.summary)}</div>
        </button>`
          )
          .join('')}
      </section>
    </main>`
        : surface === 'mobile'
          ? `
    <main class="mobile-stage">
      <div class="phone-frame">
        <div class="phone-notch mono">
          <span>9:41</span>
          <span class="notch-bar"></span>
          <span style="color:var(--secondary)">LIVE</span>
        </div>

        <div class="phone-body">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <div id="mobile-tab-title" class="mono" style="font-size:11px;color:var(--secondary);text-transform:uppercase">${escapeHtml(blueprint.mobile.tabs[0] || 'Home')}</div>
              <div style="font-size:15px;font-weight:700">${escapeHtml(blueprint.mobile.greeting)}</div>
            </div>
            <span class="brand-icon mono" style="border-radius:9999px">${safeProduct.charAt(0).toUpperCase()}</span>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${blueprint.mobile.quickActions
              .map(
                (act) => `
            <button type="button" data-action="${escapeHtml(act)}" class="mobile-action-btn btn btn-ghost mono" style="padding:5px 10px;border-radius:9999px;font-size:11px">
              ${escapeHtml(act)}
            </button>`
              )
              .join('')}
          </div>

          <div id="mobile-toast" class="card mono hidden" style="padding:8px 10px;border-color:var(--secondary);color:var(--secondary);font-size:11px"></div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            ${blueprint.mobile.cards
              .map(
                (card) => `
            <div class="card" style="padding:12px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
                <strong style="font-size:12px;">${escapeHtml(card.title)}</strong>
                <span class="badge-tag mono" style="color:var(--primary)">${escapeHtml(card.badge)}</span>
              </div>
              <p style="margin:0 0 6px;font-size:11px;line-height:1.4;color:var(--muted)">${escapeHtml(card.subtitle)}</p>
              <div class="mono" style="font-size:10px;color:var(--muted)">${escapeHtml(card.repoSlug)}</div>
            </div>`
              )
              .join('')}
          </div>
        </div>

        <nav class="phone-tabs">
          ${blueprint.mobile.tabs
            .map(
              (tab, idx) => `
          <button type="button" data-mobile-tab="${escapeHtml(tab)}" class="mobile-tab-btn mono" style="color:${idx === 0 ? 'var(--secondary)' : 'var(--muted)'}">
            ${escapeHtml(tab)}
          </button>`
            )
            .join('')}
        </nav>
      </div>
    </main>`
          : `
    <div class="dash-layout">
      <aside class="dash-sidebar">
        <div class="nav-list">
          ${blueprint.dashboard.navItems
            .map(
              (nav, idx) => `
          <button type="button" data-nav="${escapeHtml(nav)}" class="dash-nav-btn ${idx === 0 ? 'active' : ''}">
            <span>${escapeHtml(nav)}</span>
            ${SVG_ICONS.chevronRight}
          </button>`
            )
            .join('')}
        </div>

        <div class="stack-list">
          <div class="mono" style="font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:var(--muted);padding:0 4px;">
            Architecture Stack
          </div>
          ${repos
            .map(
              (r) => `
          <div class="stack-item">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span class="mono" style="font-size:11px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(r.slug)}</span>
              <span class="mono" style="font-size:10px;color:var(--secondary);flex-shrink:0">${escapeHtml(r.framework)}</span>
            </div>
            <div class="mono" style="font-size:10px;color:var(--muted);margin-top:2px">${escapeHtml(r.architectureLayer)}</div>
          </div>`
            )
            .join('')}
        </div>
      </aside>

      <main class="dash-main">
        <section class="grid-3">
          ${blueprint.dashboard.kpis
            .map(
              (kpi) => `
          <div class="card kpi-card">
            <span class="mono" style="font-size:11px;color:var(--muted)">${escapeHtml(kpi.label)}</span>
            <span class="kpi-val">${escapeHtml(kpi.value)}</span>
            <span class="mono" style="font-size:11px;color:var(--secondary)">${escapeHtml(kpi.delta)}</span>
          </div>`
            )
            .join('')}
        </section>

        <section class="toolbar-row">
          <input id="module-search" class="input mono" type="search" placeholder="Filter stitched modules, APIs, or agents..." style="flex:1;min-width:200px" />
          <span id="active-section-label" class="mono" style="font-size:11px;color:var(--muted)">
            View: ${escapeHtml(blueprint.dashboard.navItems[0] || 'Overview')}
          </span>
        </section>

        <section id="modules-grid" class="grid-2"></section>

        <section class="card" style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--text)">
              <span style="color:var(--primary);display:inline-flex">${SVG_ICONS.terminal}</span>
              <span>Interactive Runtime Bridge</span>
            </span>
            <span class="mono" style="font-size:11px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:280px">${safeTagline}</span>
          </div>
          <div id="bridge-log" class="console-box mono">
            <div>✓ ${safeProduct} initialized with ${repos.length} polyglot repositories.</div>
          </div>
          <form id="bridge-form" class="bridge-form">
            <input id="bridge-input" class="input mono" type="text" placeholder="Run a prompt, API probe, or agent command..." />
            <button type="submit" class="btn btn-secondary">Execute</button>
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
          '<button type="button" data-run-mod="' + repo.slug + '::' + m.name + '" class="mod-pill mono">' +
            '<span style="color:' + TOKENS.secondary + '">[' + m.kind.toUpperCase() + ']</span> ' + m.name +
          '</button>'
        ).join('');

        return '<article class="card">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">' +
            '<span class="mono" style="font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + repo.slug + '</span>' +
            '<span class="badge-tag mono" style="color:' + TOKENS.primary + '">' + repo.stack + ' · ' + repo.layer + '</span>' +
          '</div>' +
          '<p style="margin:0;font-size:12px;line-height:1.5;color:' + TOKENS.mutedText + '">' + (repo.description || 'Connected repository module') + '</p>' +
          '<div class="mod-pills">' + (pills || '<span class="mono" style="font-size:11px;color:' + TOKENS.mutedText + '">Core repository linked</span>') + '</div>' +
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
        document.querySelectorAll('.dash-nav-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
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
      ? 'Design a conversion-grade SaaS / Developer Product LANDING PAGE with hero, interactive demo/waitlist form, capability showcase derived from every stitched repo, architecture preview card, and interactive pricing/CTA.'
      : surface === 'mobile'
        ? 'Design a sleek MOBILE APP wrapped inside a centered 360px phone viewport frame with status bar, interactive quick actions, gesture-friendly cards driven by the repos, a working interactive drawer/sheet or modal, and a clickable bottom tab bar that switches views.'
        : 'Design a rich, human-usable interactive WEB APPLICATION DASHBOARD combining all stitched repos into a cohesive workspace: sidebar navigation switching real views, KPI metrics, interactive controls/filters, live simulated API/Agent/Tool execution outputs, and clean inline SVG charts/sparklines.';

  const prompt = `You are a Principal UI/UX Engineer and Frontend Architect (Google Stitch quality).

Generate a COMPLETE, 100% SELF-CONTAINED, interactive HTML5 document for the following invented software product:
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
Palette Tokens: ${JSON.stringify(preset.paletteTokens)}
Typography: ${preset.typographyHint}

CRITICAL Self-Containment & Styling Requirements:
1. Output ONLY raw valid HTML starting with <!DOCTYPE html> and ending with </html> (NO markdown fences, NO commentary).
2. ZERO EXTERNAL CDN DEPENDENCIES: Do NOT rely on cdn.tailwindcss.com, unpkg.com, Bootstrap, or external CSS/JS CDNs for layout, styling, or icons—they may be blocked by strict iframe/COEP policies.
3. Write COMPLETE, modern, responsive inline <style> CSS using CSS Custom Properties (:root tokens), CSS Grid, Flexbox, crisp 1px borders, glassmorphism/card elevation, typography scale (system-ui + monospace), pill badges, styled inputs/buttons, and hover/focus states.
4. Use crisp inline <svg> icons (and inline SVG charts/diagrams where helpful) — never external icon fonts or scripts.
5. Make the UI genuinely interactive with Vanilla JavaScript inside a <script> tag: working tab switches, live search/filters, clickable action buttons that update DOM state realistically, interactive forms/drawers, and realistic domain-specific data derived from the stitched repos (ZERO "Lorem ipsum" or empty placeholders).`;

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

  const injectedWidget = `
  <section style="margin:16px auto;max-width:960px;padding:16px;border-radius:12px;border:1px solid #8B5CF6;background:rgba(139,92,246,0.08);font-family:Inter,system-ui,sans-serif;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px;">
      <strong style="font-size:13px;">Refined Module: ${escapeHtml(instruction)}</strong>
      <span style="font-family:ui-monospace,monospace;font-size:11px;color:#06B6D4;">Applied locally</span>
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
  const prompt = `You are a Principal UI/UX Engineer refining an existing self-contained interactive HTML5 web application.

Active Design Preset: ${activePreset.name} (${activePreset.promptDirectives})

User Refinement Instruction:
"${instruction}"

Stitched Repositories Available:
${repos.map((r) => `- ${r.slug} (${r.framework} / ${r.architectureLayer}): ${r.description}`).join('\n')}

Current HTML Document:
${currentHtml.slice(0, 24000)}

Instructions:
- Apply the user's requested changes cleanly to the existing HTML document.
- Keep 100% self-contained inline <style> CSS, inline <svg> icons, and Vanilla JS (NO external CDNs like cdn.tailwindcss.com or unpkg.com).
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
