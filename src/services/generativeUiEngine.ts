import type {
  DesignPresetId,
  ExternalContextUrl,
  ProductBlueprint,
  RepoItem,
  SurfaceMode,
} from '../types/repostitch';
import { buildDesignContract, DESIGN_PRESETS, type DesignSystemPreset } from './designPresets';
import { getOrBuildRepoDossier } from './slashGraphDossier';

export interface GeneratedDesignResult {
  html: string;
  source: 'gemini' | 'local';
  retakeCount?: number;
  retakeNotes?: string[];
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

export function resolveEffectivePreset(
  presetId: DesignPresetId,
  repos: RepoItem[] = []
): DesignSystemPreset {
  if (presetId !== 'auto') return DESIGN_PRESETS[presetId];
  const combined = repos
    .map((r) => `${r.slug} ${r.framework} ${r.architectureLayer} ${r.description}`)
    .join(' ')
    .toLowerCase();

  if (/rust|go|telemetry|osint|security|mcp|cli/.test(combined)) return DESIGN_PRESETS['dark-ops'];
  if (/docs|notion|cms|blog|stripe|commerce/.test(combined)) return DESIGN_PRESETS['crisp-saas'];
  return DESIGN_PRESETS.obsidian;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Guarantees every generated HTML document (Gemini or local) has complete base
 * typography, dark/light surface tokens, button/input/nav/card defaults, and
 * utility layout classes injected before </head> so an iframe never renders unstyled.
 */
export function injectGuaranteedBaseStyles(
  html: string,
  presetId: DesignPresetId,
  repos: RepoItem[] = []
): string {
  const preset = resolveEffectivePreset(presetId, repos);
  const t = preset.paletteTokens;
  const isLight = preset.themeMode === 'light';
  const onPrimary = isLight ? '#FFFFFF' : '#09090B';
  const radiusBtn = preset.id === 'tactile' ? '9999px' : '8px';
  const radiusCard = preset.id === 'tactile' ? '16px' : '12px';

  const stripped = html.replace(
    /<style\s+id=["']repostitch-guaranteed-base["'][\s\S]*?<\/style>\s*/gi,
    ''
  );

  const styleBlock = `<style id="repostitch-guaranteed-base">
  :root {
    --rs-bg: ${t.background};
    --rs-surface: ${t.surface};
    --rs-surface-muted: ${t.surfaceMuted};
    --rs-text: ${t.text};
    --rs-muted: ${t.mutedText};
    --rs-border: ${t.border};
    --rs-primary: ${t.primary};
    --rs-secondary: ${t.secondary};
    --rs-on-primary: ${onPrimary};
  }
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    min-height: 100%;
    background-color: var(--rs-bg);
    color: var(--rs-text);
    font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
  }
  h1, h2, h3, h4 { margin: 0; font-weight: 600; letter-spacing: -0.02em; color: var(--rs-text); }
  p { margin: 0; color: var(--rs-muted); }
  a { color: var(--rs-secondary); text-decoration: none; }
  a:hover { text-decoration: underline; }
  code, pre, .font-mono, .mono {
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  }
  button {
    font-family: inherit;
    font-size: 13px;
    font-weight: 500;
    color: var(--rs-text);
    background-color: var(--rs-surface);
    border: 1px solid var(--rs-border);
    border-radius: ${radiusBtn};
    padding: 7px 12px;
    cursor: pointer;
    transition: border-color 150ms ease-out, opacity 150ms ease-out, background-color 150ms ease-out;
  }
  button:hover { border-color: var(--rs-primary); }
  input, textarea, select {
    font-family: inherit;
    font-size: 13px;
    color: var(--rs-text);
    background-color: var(--rs-bg);
    border: 1px solid var(--rs-border);
    border-radius: ${radiusBtn};
    padding: 8px 12px;
    outline: none;
  }
  input:focus, textarea:focus, select:focus { border-color: var(--rs-primary); }
  header, nav {
    background-color: var(--rs-surface-muted);
    border-color: var(--rs-border);
  }
  article, .card {
    background-color: var(--rs-surface);
    border: 1px solid var(--rs-border);
    border-radius: ${radiusCard};
  }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 8px 12px; border-bottom: 1px solid var(--rs-border); text-align: left; font-size: 13px; }
  pre {
    background-color: var(--rs-bg);
    border: 1px solid var(--rs-border);
    border-radius: 8px;
    padding: 12px;
    overflow-x: auto;
    font-size: 12px;
  }
  .hidden { display: none !important; }
  .flex { display: flex; }
  .inline-flex { display: inline-flex; }
  .flex-col { flex-direction: column; }
  .flex-wrap { flex-wrap: wrap; }
  .items-center { align-items: center; }
  .justify-between { justify-content: space-between; }
  .justify-center { justify-content: center; }
  .grid { display: grid; }
  .gap-2 { gap: 8px; }
  .gap-3 { gap: 12px; }
  .gap-4 { gap: 16px; }
  .p-2 { padding: 8px; }
  .p-3 { padding: 12px; }
  .p-4 { padding: 16px; }
  .p-6 { padding: 24px; }
  .w-full { width: 100%; }
  .mx-auto { margin-left: auto; margin-right: auto; }
  .rounded { border-radius: 8px; }
  .rounded-lg { border-radius: 12px; }
  .rounded-xl { border-radius: 16px; }
  .rounded-2xl { border-radius: 20px; }
  .rounded-full { border-radius: 9999px; }
  .border { border: 1px solid var(--rs-border); }
  .text-xs { font-size: 12px; }
  .text-sm { font-size: 13px; }
  .text-base { font-size: 15px; }
  .text-lg { font-size: 18px; }
  .text-xl { font-size: 20px; }
  .text-2xl { font-size: 24px; }
  .font-semibold { font-weight: 600; }
  .font-bold { font-weight: 700; }
  .truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>`;

  if (/<\/head>/i.test(stripped)) {
    return stripped.replace(/<\/head>/i, `${styleBlock}\n</head>`);
  }
  if (/<head[^>]*>/i.test(stripped)) {
    return stripped.replace(/<head[^>]*>/i, (m) => `${m}\n${styleBlock}`);
  }
  if (/<body[^>]*>/i.test(stripped)) {
    return stripped.replace(/<body[^>]*>/i, (m) => `<head>${styleBlock}</head>\n${m}`);
  }
  return `${styleBlock}\n${stripped}`;
}

const SVG_ICONS = {
  play: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
  sparkles:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z"/></svg>',
  terminal:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>',
  chevronRight:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>',
  home:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
  layers:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
  activity:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
  user:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
};

function getMobileTabIcon(tab: string, index: number): string {
  const lower = tab.toLowerCase();
  if (lower.includes('home') || index === 0) return SVG_ICONS.home;
  if (lower.includes('work') || lower.includes('studio') || index === 1) return SVG_ICONS.layers;
  if (lower.includes('act') || lower.includes('feed') || index === 2) return SVG_ICONS.activity;
  return SVG_ICONS.user;
}

export function buildLocalStitchHtml(params: {
  blueprint: ProductBlueprint;
  repos: RepoItem[];
  surface: SurfaceMode;
  presetId: DesignPresetId;
}): string {
  const { blueprint, repos, surface, presetId } = params;
  const preset = resolveEffectivePreset(presetId, repos);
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

  const rawHtml = `<!DOCTYPE html>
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
    .shell { min-height: 100vh; display: flex; flex-direction: column; background: var(--bg); color: var(--text); }
    .topbar {
      position: sticky; top: 0; z-index: 20;
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 10px 18px; background: var(--surface-muted); border-bottom: 1px solid var(--border);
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
    }
    .btn-primary { background: var(--primary); color: var(--on-primary); border-color: var(--primary); }
    .btn-secondary { background: var(--secondary); color: var(--on-primary); border-color: var(--secondary); }
    .btn-ghost { background: var(--surface); color: var(--text); border-color: var(--border); }
    .btn-ghost:hover { border-color: var(--primary); }
    .input {
      background: var(--bg); color: var(--text); border: 1px solid var(--border);
      border-radius: var(--r-btn); padding: 8px 12px; font-size: 12px; outline: none;
    }
    .input:focus { border-color: var(--primary); }
    .card {
      background: var(--surface); border: 1px solid var(--border);
      border-radius: var(--r-card); padding: 16px;
    }

    /* Landing Surface */
    .landing-main { max-width: 980px; width: 100%; margin: 0 auto; padding: 24px 18px 40px; display: flex; flex-direction: column; gap: 28px; }
    .hero {
      background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-card);
      padding: 36px 24px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 14px;
      box-shadow: 0 18px 50px rgba(0, 0, 0, ${isLight ? '0.06' : '0.35'});
    }
    .hero h1 { font-size: clamp(24px, 3.5vw, 36px); line-height: 1.15; max-width: 720px; }
    .hero p { font-size: 14px; line-height: 1.55; color: var(--muted); max-width: 600px; }
    .waitlist-form { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 4px; }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
    .grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
    .section-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
    .section-head h2 { font-size: 16px; font-weight: 600; }
    .badge-tag {
      display: inline-block; padding: 2px 8px; border-radius: 6px;
      background: var(--surface-muted); border: 1px solid var(--border);
      color: var(--muted); font-size: 11px;
    }
    .tier-btn { text-align: left; cursor: pointer; width: 100%; display: flex; flex-direction: column; gap: 4px; }
    .tier-price { font-size: 24px; font-weight: 700; margin: 4px 0; color: var(--text); }

    /* Dashboard Surface */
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
    .kpi-val { font-size: 22px; font-weight: 700; letter-spacing: -0.02em; color: var(--text); }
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
    .mobile-stage {
      flex: 1; display: flex; align-items: center; justify-content: center; padding: 20px;
      background: radial-gradient(circle at top, rgba(139, 92, 246, 0.14), transparent 55%), var(--bg);
    }
    .phone-frame {
      width: 100%; max-width: 356px; min-height: 560px;
      background: var(--surface-muted); border: 3px solid var(--border); border-radius: 30px;
      overflow: hidden; display: flex; flex-direction: column;
      box-shadow: 0 24px 64px rgba(0, 0, 0, ${isLight ? '0.14' : '0.68'});
    }
    .phone-notch {
      height: 28px; background: var(--bg); padding: 0 18px;
      display: flex; align-items: center; justify-content: space-between; font-size: 10px;
      border-bottom: 1px solid var(--border);
    }
    .notch-bar { width: 58px; height: 5px; border-radius: 9999px; background: var(--border); }
    .phone-body { flex: 1; padding: 14px; display: flex; flex-direction: column; gap: 12px; overflow-y: auto; }
    .phone-card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 14px;
      padding: 12px; display: flex; flex-direction: column; gap: 6px;
    }
    .phone-tabs {
      height: 56px; background: var(--bg); border-top: 1px solid var(--border);
      display: grid; grid-template-columns: repeat(4, 1fr); align-items: center; padding: 4px 6px; gap: 4px;
    }
    .mobile-tab-btn {
      background: transparent; border: 1px solid transparent; border-radius: 10px;
      padding: 6px 4px; cursor: pointer; display: flex; flex-direction: column;
      align-items: center; justify-content: center; gap: 3px; font-size: 10px; color: var(--muted);
    }
    .mobile-tab-btn.active {
      background: var(--surface); border-color: var(--border); color: var(--secondary); font-weight: 600;
    }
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
          <span class="mono" style="font-size:11px;color:var(--muted)">${escapeHtml(tier.name)}</span>
          <span class="tier-price">${escapeHtml(tier.price)}</span>
          <span style="font-size:12px;color:var(--muted);font-weight:400">${escapeHtml(tier.summary)}</span>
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
            <div style="min-width:0">
              <div id="mobile-tab-title" class="mono" style="font-size:11px;color:var(--secondary);text-transform:uppercase">${escapeHtml(blueprint.mobile.tabs[0] || 'Home')}</div>
              <div style="font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(blueprint.mobile.greeting)}</div>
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

          <div id="mobile-toast" class="phone-card mono hidden" style="padding:8px 10px;border-color:var(--secondary);color:var(--secondary);font-size:11px"></div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            ${blueprint.mobile.cards
              .map(
                (card) => `
            <div class="phone-card">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <strong style="font-size:12px;color:var(--text)">${escapeHtml(card.title)}</strong>
                <span class="badge-tag mono" style="color:var(--primary)">${escapeHtml(card.badge)}</span>
              </div>
              <p style="margin:0;font-size:11px;line-height:1.45;color:var(--muted)">${escapeHtml(card.subtitle)}</p>
              <div class="mono" style="font-size:10px;color:var(--muted)">${escapeHtml(card.repoSlug)}</div>
            </div>`
              )
              .join('')}
          </div>
        </div>

        <nav class="phone-tabs" aria-label="Mobile bottom navigation">
          ${blueprint.mobile.tabs
            .slice(0, 4)
            .map(
              (tab, idx) => `
          <button type="button" data-mobile-tab="${escapeHtml(tab)}" class="mobile-tab-btn mono ${idx === 0 ? 'active' : ''}">
            ${getMobileTabIcon(tab, idx)}
            <span>${escapeHtml(tab)}</span>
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
        document.querySelectorAll('.mobile-tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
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

  return injectGuaranteedBaseStyles(rawHtml, presetId, repos);
}

function auditAndRetakeHtml(params: {
  html: string;
  blueprint: ProductBlueprint;
  repos: RepoItem[];
  surface: SurfaceMode;
  presetId: DesignPresetId;
}): { html: string; retakeCount: number; retakeNotes: string[] } {
  let current = params.html;
  const notes: string[] = [];

  // Check 1: Missing interactive JS / event handlers
  if (!/<script[\s>]/i.test(current) || !/(addEventListener|onclick|onsubmit)/i.test(current)) {
    const interactiveScript = `<script>
  document.querySelectorAll('button').forEach(function (btn) {
    if (!btn.dataset.rsBound) {
      btn.dataset.rsBound = '1';
      btn.addEventListener('click', function () {
        btn.style.borderColor = 'var(--rs-secondary, #06B6D4)';
      });
    }
  });
</script>`;
    current = /<\/body>/i.test(current)
      ? current.replace(/<\/body>/i, `${interactiveScript}\n</body>`)
      : `${current}\n${interactiveScript}`;
    notes.push('Jerry Retake: Attached interactive fallback event bindings');
  }

  // Check 2: Strip accidental Lorem ipsum / placeholder copy
  if (/lorem ipsum/i.test(current)) {
    current = current.replace(/lorem ipsum[^.<]*/gi, params.blueprint.tagline);
    notes.push('Tom Retake: Replaced Lorem Ipsum placeholder with synthesized product tagline');
  }

  // Check 3: Verify every connected repo is surfaced in the UI
  const missingRepos = params.repos.filter(
    (r) => !current.toLowerCase().includes(r.slug.toLowerCase())
  );
  if (missingRepos.length > 0) {
    const coverageStrip = `<section style="margin:12px auto;max-width:960px;padding:12px 16px;border-radius:10px;border:1px solid var(--rs-border,#27272A);background:var(--rs-surface,#18181B);display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
  <span style="font-size:11px;color:var(--rs-muted,#A1A1AA);font-family:ui-monospace,monospace;">Synced Stack:</span>
  ${missingRepos
    .map(
      (r) =>
        `<span style="padding:3px 8px;border-radius:6px;border:1px solid var(--rs-border,#27272A);font-size:11px;font-family:ui-monospace,monospace;color:var(--rs-secondary,#06B6D4);">${escapeHtml(
          r.slug
        )} (${escapeHtml(r.framework)})</span>`
    )
    .join('')}
</section>`;
    current = /<\/main>/i.test(current)
      ? current.replace(/<\/main>/i, `${coverageStrip}\n</main>`)
      : /<\/body>/i.test(current)
        ? current.replace(/<\/body>/i, `${coverageStrip}\n</body>`)
        : `${current}\n${coverageStrip}`;
    notes.push(
      `Tom Retake: Surfaced ${missingRepos.map((r) => r.slug).join(', ')} in ${params.surface} UI`
    );
  }

  // Check 4: Always enforce guaranteed base styles
  current = injectGuaranteedBaseStyles(current, params.presetId, params.repos);

  return {
    html: current,
    retakeCount: notes.length,
    retakeNotes: notes,
  };
}

export async function generateStitchHtml(params: {
  blueprint: ProductBlueprint;
  repos: RepoItem[];
  externalContextUrls?: ExternalContextUrl[];
  surface: SurfaceMode;
  presetId: DesignPresetId;
  geminiApiKey?: string | null;
}): Promise<GeneratedDesignResult> {
  const { blueprint, repos, externalContextUrls = [], surface, presetId, geminiApiKey } = params;
  const activeKey = geminiApiKey?.trim();
  const preset = resolveEffectivePreset(presetId, repos);
  const contract = buildDesignContract(presetId, repos);

  if (!activeKey) {
    const audited = auditAndRetakeHtml({
      html: buildLocalStitchHtml({ blueprint, repos, surface, presetId }),
      blueprint,
      repos,
      surface,
      presetId,
    });
    return {
      html: audited.html,
      source: 'local',
      retakeCount: audited.retakeCount,
      retakeNotes: audited.retakeNotes,
    };
  }

  const repoSummaries = repos.map((r) => {
    const dossier = getOrBuildRepoDossier(r);
    return {
      slug: r.slug,
      stackBadge: r.framework,
      architectureLayer: r.architectureLayer,
      detectedStacks: r.detectedStacks,
      description: r.description,
      readmeSummary: r.readmeSummary || '',
      dossier: {
        routes: dossier.routes,
        schemas: dossier.schemas,
        envVars: dossier.envVars,
        compactSummary: dossier.compactSummary,
      },
      selectedModules: r.components
        .filter((c) => c.selected && !c.isPlaceholder)
        .map((c) => ({ name: c.name, kind: c.category, path: c.filePath })),
    };
  });

  const surfaceInstruction =
    surface === 'landing'
      ? 'Design a conversion-grade SaaS / Developer Product LANDING PAGE with hero, interactive demo/waitlist form, capability showcase derived from every stitched repo, architecture preview card, and interactive pricing/CTA.'
      : surface === 'mobile'
        ? 'Design a sleek MOBILE APP wrapped inside a centered 360px phone viewport frame with status bar, interactive quick actions, gesture-friendly cards driven by the repos, a working interactive drawer/sheet or modal, and a clickable bottom tab bar that switches views.'
        : 'Design a rich, human-usable interactive WEB APPLICATION DASHBOARD combining all stitched repos into a cohesive workspace: sidebar navigation switching real views, KPI metrics, interactive controls/filters, live simulated API/Agent/Tool execution outputs, and clean inline SVG charts/sparklines.';

  const prompt = `You are a Principal UI/UX Engineer and Frontend Architect (Google Stitch + OpenDesign quality).

Generate a COMPLETE, 100% SELF-CONTAINED, interactive HTML5 document for the following invented software product:
Product Name: ${blueprint.productName}
Tagline: ${blueprint.tagline}
Target Audience: ${blueprint.targetAudience}
Core Problem Solved: ${blueprint.coreProblemSolved}

Stitched Repositories & SlashGraph Dossiers:
${JSON.stringify(repoSummaries, null, 2)}

${
  externalContextUrls.length > 0
    ? `Bridged Web / OpenAPI / Spec URLs:\n${JSON.stringify(externalContextUrls, null, 2)}\n`
    : ''
}${
  blueprint.fourZoneArchitecture
    ? `4-Zone Business Architecture:\n${JSON.stringify(blueprint.fourZoneArchitecture, null, 2)}\n`
    : ''
}Target Surface: ${surface.toUpperCase()}
${surfaceInstruction}

OpenDesign Contract (FOLLOW STRICTLY):
${JSON.stringify(contract, null, 2)}

Theme Directives: ${preset.promptDirectives}

CRITICAL Self-Containment & Styling Requirements:
1. Output ONLY raw valid HTML starting with <!DOCTYPE html> and ending with </html> (NO markdown fences, NO commentary).
2. ZERO EXTERNAL CDN DEPENDENCIES: Do NOT rely on cdn.tailwindcss.com, unpkg.com, Bootstrap, or external CSS/JS CDNs for layout, styling, or icons—they may be blocked by strict iframe/COEP policies.
3. Write COMPLETE, modern, responsive inline <style> CSS using CSS Custom Properties (:root tokens), CSS Grid, Flexbox, crisp 1px borders, glassmorphism/card elevation, typography scale (system-ui + monospace), pill badges, styled inputs/buttons, and hover/focus states.
4. Use crisp inline <svg> icons (and inline SVG charts/diagrams where helpful) — never external icon fonts or scripts.
5. Make the UI genuinely interactive with Vanilla JavaScript inside a <script> tag: working tab switches, live search/filters, clickable action buttons that update DOM state realistically, interactive forms/drawers, and realistic domain-specific data derived from every stitched repo (ZERO "Lorem ipsum" or empty placeholders).`;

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
    const extracted = extractCleanHtmlDocument(rawText);
    if (!extracted) {
      throw new Error('Gemini output did not contain valid HTML');
    }
    const audited = auditAndRetakeHtml({
      html: extracted,
      blueprint,
      repos,
      surface,
      presetId,
    });
    return {
      html: audited.html,
      source: 'gemini',
      retakeCount: audited.retakeCount,
      retakeNotes: audited.retakeNotes,
    };
  } catch {
    const audited = auditAndRetakeHtml({
      html: buildLocalStitchHtml({ blueprint, repos, surface, presetId }),
      blueprint,
      repos,
      surface,
      presetId,
    });
    return {
      html: audited.html,
      source: 'local',
      retakeCount: audited.retakeCount,
      retakeNotes: audited.retakeNotes,
    };
  }
}

function applyLocalRefinement(
  currentHtml: string,
  instruction: string,
  repos: RepoItem[],
  surface: SurfaceMode,
  blueprint: ProductBlueprint,
  presetId: DesignPresetId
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
  <section style="margin:16px auto;max-width:960px;padding:16px;border-radius:12px;border:1px solid var(--rs-primary, #8B5CF6);background:rgba(139,92,246,0.08);font-family:Inter,system-ui,sans-serif;color:var(--rs-text, #FAFAFA);">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px;">
      <strong style="font-size:13px;">Refined Module: ${escapeHtml(instruction)}</strong>
      <span style="font-family:ui-monospace,monospace;font-size:11px;color:var(--rs-secondary, #06B6D4);">Applied locally</span>
    </div>
    <p style="font-size:12px;opacity:0.85;margin:0;color:var(--rs-muted, #A1A1AA);">
      Interactive module synthesized for "${escapeHtml(instruction)}" across ${repos
        .map((r) => escapeHtml(r.slug))
        .join(', ')}. Add a Gemini API Key for full AI structural redesigns.
    </p>
  </section>`;

  let updated = currentHtml;
  if (/<\/main>/i.test(updated)) {
    updated = updated.replace(/<\/main>/i, `${injectedWidget}\n</main>`);
  } else if (/<\/body>/i.test(updated)) {
    updated = updated.replace(/<\/body>/i, `${injectedWidget}\n</body>`);
  } else {
    updated = updated + injectedWidget;
  }
  return injectGuaranteedBaseStyles(updated, presetId, repos);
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
      html: applyLocalRefinement(currentHtml, instruction, repos, surface, blueprint, presetId),
      source: 'local',
    };
  }

  const activeContract = buildDesignContract(presetId, repos);
  const prompt = `You are a Principal UI/UX Engineer refining an existing self-contained interactive HTML5 web application.

OpenDesign Contract:
${JSON.stringify(activeContract, null, 2)}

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
    const extracted = extractCleanHtmlDocument(rawText);
    if (!extracted) {
      throw new Error('Refined HTML invalid');
    }
    return {
      html: injectGuaranteedBaseStyles(extracted, presetId, repos),
      source: 'gemini',
    };
  } catch {
    return {
      html: applyLocalRefinement(currentHtml, instruction, repos, surface, blueprint, presetId),
      source: 'local',
    };
  }
}
