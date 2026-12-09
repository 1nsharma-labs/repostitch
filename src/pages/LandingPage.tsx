import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GitHubIcon, RepoStitchLogo } from '../components/Logo';
import { ConnectGitHubModal } from '../components/modals/ConnectGitHubModal';
import { GeminiKeyModal } from '../components/modals/GeminiKeyModal';
import { ImportSheetModal } from '../components/modals/ImportSheetModal';
import { DESIGN_PRESETS } from '../services/designPresets';
import { buildLocalStitchHtml } from '../services/generativeUiEngine';
import {
  createPlaceholderRepo,
  parseGitHubRepoUrl,
  PRESET_REPOS,
} from '../services/github';
import { buildLocalBlueprint } from '../services/productSynthesizer';
import { useStitchStore } from '../store/useStitchStore';
import type { DesignPresetId, RepoAccent, RepoItem, SurfaceMode } from '../types/repostitch';

interface TemplateItem {
  title: string;
  subtitle: string;
  subtitleAccent: 'secondary' | 'primary';
  description: string;
  meta: string;
  repos: string[];
  presetId: DesignPresetId;
  prompt: string;
}

const TEMPLATES: TemplateItem[] = [
  {
    title: 'AI Chat + Docs Viewer',
    subtitle: 'open-webui + fumadocs',
    subtitleAccent: 'secondary',
    description: 'Streaming chat sidebar wired directly to an interactive MDX documentation pane.',
    meta: '2 repos · Framer Kinetic',
    repos: ['open-webui', 'fumadocs'],
    presetId: 'framer',
    prompt: 'AI knowledge assistant pairing streaming chat with interactive MDX docs',
  },
  {
    title: 'SaaS Dashboard + Auth',
    subtitle: 'shadcn/ui + better-auth',
    subtitleAccent: 'primary',
    description: 'Structured 12-col analytics layout paired with client-side session and role switcher mocks.',
    meta: '2 repos · Webflow Editorial',
    repos: ['shadcn/ui', 'better-auth'],
    presetId: 'webflow',
    prompt: 'Structured B2B SaaS platform with onboarding, role auth, and telemetry dashboard',
  },
  {
    title: 'Design System Playground',
    subtitle: 'radix-ui + tailwindcss',
    subtitleAccent: 'secondary',
    description: 'Inspect accessible primitives and live theme tokens side by side in one sandbox.',
    meta: '2 repos · Obsidian DevTool',
    repos: ['radix-ui', 'tailwindcss'],
    presetId: 'obsidian',
    prompt: 'Interactive UI component playground and live design-token studio',
  },
];

const FEATURED_AESTHETICS: Array<{
  id: DesignPresetId;
  label: string;
  tag: string;
}> = [
  { id: 'framer', label: 'Framer Kinetic', tag: 'Motion & Bento' },
  { id: 'webflow', label: 'Webflow Editorial', tag: 'Structured SaaS' },
  { id: 'obsidian', label: 'Obsidian DevTool', tag: 'Dark Precision' },
  { id: 'dark-ops', label: 'Dark-Ops Telemetry', tag: 'Cyber HUD' },
];

const STARTER_PROMPTS: Array<{
  label: string;
  prompt: string;
  repos: string[];
  presetId: DesignPresetId;
}> = [
  {
    label: 'AI Agent Studio',
    prompt: 'Build an AI Agent Workspace combining visual canvas, streaming chat & tool calls',
    repos: ['shadcn/ui', 'open-webui', 'excalidraw'],
    presetId: 'framer',
  },
  {
    label: 'SaaS Analytics Portal',
    prompt: 'Build a structured B2B SaaS portal with onboarding, live KPIs & billing workflow',
    repos: ['shadcn/ui', 'better-auth', 'fumadocs'],
    presetId: 'webflow',
  },
  {
    label: 'Creator Tool',
    prompt: 'Build an interactive browser design & diagramming studio with instant export',
    repos: ['tldraw/tldraw', 'shadcn/ui', 'radix-ui'],
    presetId: 'framer',
  },
  {
    label: 'SecOps / OSINT HUD',
    prompt: 'Build a Dark-Ops telemetry console uniting API probes, route monitoring & alerts',
    repos: ['vercel/ai-chatbot', 'better-auth'],
    presetId: 'dark-ops',
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const {
    landingRepos,
    addLandingRepo,
    removeLandingRepo,
    setLandingRepos,
    launchWorkspaceWithRepos,
    githubUser,
    geminiApiKey,
    openRouterApiKey,
    llmProvider,
    openGitHubModal,
    openGeminiModal,
    openImportSheetModal,
    hydrateGitHubSession,
  } = useStitchStore();

  const [inputValue, setInputValue] = useState('');
  const [promptInput, setPromptInput] = useState('');
  const [selectedPreset, setSelectedPreset] = useState<DesignPresetId>('framer');
  const [previewSurface, setPreviewSurface] = useState<SurfaceMode>('landing');

  const hasActiveAiKey =
    llmProvider === 'openrouter' ? Boolean(openRouterApiKey) : Boolean(geminiApiKey);

  useEffect(() => {
    void hydrateGitHubSession();
  }, [hydrateGitHubSession]);

  const resolveFinalRepos = () => {
    let finalRepos = [...landingRepos];
    if (inputValue.trim()) {
      const parsed = parseGitHubRepoUrl(inputValue);
      const slug = parsed
        ? parsed.displaySlug
        : inputValue.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/\/+$/, '');
      if (slug && !finalRepos.includes(slug)) {
        finalRepos = [...finalRepos, slug];
      }
    }
    return finalRepos;
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && inputValue.trim()) {
      e.preventDefault();
      addLandingRepo(inputValue.replace(/,$/, ''));
      setInputValue('');
    } else if (e.key === 'Backspace' && !inputValue && landingRepos.length > 0) {
      removeLandingRepo(landingRepos[landingRepos.length - 1]);
    }
  };

  const handleLaunchWorkspace = (autoBuild: boolean) => {
    const finalRepos = resolveFinalRepos();
    if (inputValue.trim()) setInputValue('');
    void launchWorkspaceWithRepos(finalRepos, [], {
      prompt: promptInput.trim() || undefined,
      presetId: selectedPreset,
      autoBuild,
    });
    navigate('/workspace');
  };

  const handleLoadTemplate = (tpl: TemplateItem) => {
    setLandingRepos(tpl.repos);
    setSelectedPreset(tpl.presetId);
    setPromptInput(tpl.prompt);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const previewRepos: RepoItem[] = useMemo(() => {
    const slugs =
      landingRepos.length > 0 ? landingRepos : ['shadcn/ui', 'open-webui', 'excalidraw'];
    return slugs.map((slug, idx) => {
      const accent: RepoAccent = idx % 2 === 0 ? 'primary' : 'secondary';
      const preset = PRESET_REPOS[slug];
      return preset ? { ...preset, accent } : createPlaceholderRepo(slug, accent);
    });
  }, [landingRepos]);

  const liveLandingPreviewHtml = useMemo(() => {
    const bp = buildLocalBlueprint(
      'RepoStitch Studio',
      previewRepos.map((r) => ({
        slug: r.slug,
        description: r.description,
        topics: r.topics ?? [],
        readmeExcerpt: '',
        selectedComponents: r.components.filter((c) => c.selected).map((c) => c.name),
        framework: r.framework,
        architectureLayer: r.architectureLayer,
      })),
      promptInput.trim()
        ? {
            productGoalPreset: 'custom',
            productGoal: promptInput.trim(),
            targetAudience: 'Builders, product teams & early adopters',
            selectedScreens: ['landing', 'dashboard', 'mobile'],
            designPresetId: selectedPreset,
            preferredProvider: llmProvider,
            preferredModel: '',
            additionalNotes: '',
          }
        : undefined
    );
    return buildLocalStitchHtml({
      blueprint: bp,
      repos: previewRepos,
      surface: previewSurface,
      presetId: selectedPreset,
    });
  }, [previewRepos, promptInput, selectedPreset, previewSurface, llmProvider]);

  return (
    <div className="min-h-screen relative overflow-x-hidden dot-grid-bg flex flex-col bg-background text-on-background">
      {/* Subtle ambient top glow */}
      <div
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[380px] rounded-full bg-primary/15 blur-[120px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute top-28 left-1/2 -translate-x-1/3 w-[520px] h-[260px] rounded-full bg-secondary/10 blur-[110px]"
        aria-hidden="true"
      />

      {/* 1. Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-outline bg-background/80 backdrop-blur-md">
        <div className="max-w-[1200px] mx-auto px-gutter-lg h-16 flex items-center justify-between gap-gutter-md">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
          >
            <span className="w-8 h-8 rounded bg-surface border border-outline-strong flex items-center justify-center shadow-[0_0_16px_rgba(139,92,246,0.28)]">
              <RepoStitchLogo size={18} />
            </span>
            <span className="font-headline text-title-md text-on-background tracking-tight">
              RepoStitch
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-gutter-lg">
            <a
              href="#templates"
              className="font-label text-label-lg text-on-surface-muted hover:text-on-background transition-colors duration-state-change ease-state-change"
            >
              Explore Remixes
            </a>
            <a
              href="#preview"
              className="font-label text-label-lg text-on-surface-muted hover:text-on-background transition-colors duration-state-change ease-state-change"
            >
              Docs
            </a>
            <span
              role="status"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface border border-outline font-mono text-mono-sm text-on-surface tabular-nums"
            >
              <span
                className="material-symbols-outlined text-[14px] text-warning"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                star
              </span>
              <span>GitHub Stars 4.2k</span>
            </span>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openGeminiModal}
              title="Configure OpenRouter (Nemotron) or Google Gemini API Key"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-surface text-on-surface border border-outline font-mono text-mono-sm transition-colors duration-state-change ease-state-change hover:border-secondary hover:bg-surface-elevated"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${hasActiveAiKey ? 'bg-success' : 'bg-on-surface-muted'}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">
                {llmProvider === 'openrouter' ? 'OpenRouter' : 'AI Key'}
              </span>
            </button>

            <button
              type="button"
              onClick={openGitHubModal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-surface text-on-surface border border-outline font-label text-label-lg transition-colors duration-state-change ease-state-change hover:border-primary hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {githubUser ? (
                <img
                  src={githubUser.avatarUrl}
                  alt={githubUser.login}
                  className="w-4 h-4 rounded-full shrink-0"
                />
              ) : (
                <GitHubIcon className="w-4 h-4 text-on-surface shrink-0" />
              )}
              <span>{githubUser ? `@${githubUser.login}` : 'Connect GitHub'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 relative z-10">
        {/* 2. Hero Section + 3. Interactive Studio Entry Bar */}
        <section className="max-w-[1200px] mx-auto px-gutter-lg pt-12 pb-8 flex flex-col items-center text-center gap-gutter-md framer-reveal">
          <div className="flex flex-col items-center gap-gutter-sm max-w-3xl">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface border border-outline-strong font-mono text-mono-sm text-secondary">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" aria-hidden="true" />
              <span>Framer Motion + Webflow Bento + Multi-Repo WebContainers</span>
            </span>
            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-background text-balance">
              Stitch Open-Source Repos into One Live Frontend.
            </h1>
            <p className="font-body text-body-lg text-on-surface-muted text-pretty max-w-2xl">
              Describe what you want to build or paste GitHub repos/Sheets, pick a visual aesthetic, and preview the live `.com` product immediately.
            </p>
          </div>

          {/* 3. Interactive Multi-Repo + Prompt + Aesthetic Builder Card */}
          <div className="w-full max-w-4xl relative mt-1">
            <div
              className="pointer-events-none absolute -inset-0.5 rounded-md bg-gradient-to-r from-primary/40 via-secondary/30 to-primary/40 blur-md opacity-75"
              aria-hidden="true"
            />

            <div className="relative rounded-md bg-surface/95 backdrop-blur-md border border-outline-strong p-3 flex flex-col gap-2.5 shadow-[0_0_40px_rgba(139,92,246,0.16)] text-left">
              {/* Row 1: Quick Product Prompt */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 px-2 py-1.5 rounded bg-background/70 border border-outline">
                <span className="material-symbols-outlined text-[18px] text-primary shrink-0 hidden sm:inline" aria-hidden="true">
                  auto_awesome
                </span>
                <input
                  id="quick-product-prompt"
                  type="text"
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && promptInput.trim()) {
                      e.preventDefault();
                      handleLaunchWorkspace(true);
                    }
                  }}
                  aria-label="Describe what product you want to build"
                  placeholder="Describe your product idea (e.g., AI agent studio, SaaS billing portal, creator tool)..."
                  className="flex-1 min-w-0 bg-transparent border-none text-on-surface placeholder-on-surface-muted font-body text-body-md focus:ring-0 focus:outline-none py-0.5"
                />
                <div className="flex flex-wrap items-center gap-1 shrink-0">
                  {STARTER_PROMPTS.map((sp) => (
                    <button
                      key={sp.label}
                      type="button"
                      onClick={() => {
                        setPromptInput(sp.prompt);
                        setLandingRepos(sp.repos);
                        setSelectedPreset(sp.presetId);
                      }}
                      className="px-2 py-0.5 rounded-full bg-surface border border-outline font-mono text-[10px] text-on-surface-muted hover:text-on-surface hover:border-secondary transition-colors"
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Row 2: GitHub Repo Chips + Sheet Import + Actions */}
              <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
                <div className="flex-1 flex flex-wrap items-center gap-2 px-2 py-1 rounded bg-background/50 border border-outline/70">
                  {landingRepos.map((slug, idx) => {
                    const dotColor = idx % 2 === 0 ? 'bg-primary' : 'bg-secondary';
                    return (
                      <span
                        key={slug}
                        className="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded bg-surface-elevated text-on-surface border border-outline-strong font-mono text-mono-md"
                      >
                        <span className={`w-2 h-2 rounded-full ${dotColor} shrink-0`} aria-hidden="true" />
                        <span>{slug}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${slug}`}
                          onClick={() => removeLandingRepo(slug)}
                          className="inline-flex items-center justify-center w-5 h-5 rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                            close
                          </span>
                        </button>
                      </span>
                    );
                  })}

                  <input
                    id="repo-url-input"
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    aria-label="Paste GitHub repository URL"
                    placeholder="Paste github.com/owner/repo and press Enter..."
                    className="flex-1 min-w-[180px] bg-transparent border-none text-on-surface placeholder-on-surface-muted font-mono text-mono-md focus:ring-0 focus:outline-none px-1 py-1"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={openImportSheetModal}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded bg-surface-elevated text-on-surface border border-outline-strong font-label text-label-md transition-colors duration-state-change ease-state-change hover:border-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary shrink-0"
                    title="Extract repos & URLs from Google Sheet, CSV, or bulk notes"
                  >
                    <span className="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">
                      table_view
                    </span>
                    <span>Import Sheet</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleLaunchWorkspace(false)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded bg-surface-elevated text-on-surface border border-outline-strong font-label text-label-md hover:border-primary transition-colors shrink-0"
                  >
                    <span>Open Canvas</span>
                  </button>

                  <button
                    id="launch-canvas-btn"
                    type="button"
                    onClick={() => handleLaunchWorkspace(true)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-gradient-to-r from-primary to-secondary text-on-primary font-label text-label-lg transition-opacity duration-state-change ease-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary shadow-[0_0_24px_rgba(139,92,246,0.45)] shrink-0"
                  >
                    <span>Generate &amp; Preview →</span>
                  </button>
                </div>
              </div>

              {/* Row 3: Visual Aesthetic Picker */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-outline/70">
                <span className="font-mono text-[11px] text-on-surface-muted">
                  Visual Aesthetic:
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {FEATURED_AESTHETICS.map((aes) => {
                    const preset = DESIGN_PRESETS[aes.id];
                    const active = selectedPreset === aes.id;
                    return (
                      <button
                        key={aes.id}
                        type="button"
                        onClick={() => setSelectedPreset(aes.id)}
                        className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full border font-mono text-[11px] transition-all ${
                          active
                            ? 'bg-primary-soft border-primary text-on-primary-soft shadow-[0_0_14px_rgba(139,92,246,0.28)]'
                            : 'bg-background/60 border-outline text-on-surface-muted hover:text-on-surface hover:border-outline-strong'
                        }`}
                      >
                        <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                          <span
                            className="w-2 h-2 rounded-full border border-white/20"
                            style={{ backgroundColor: preset.swatchColors[1] }}
                          />
                          <span
                            className="w-2 h-2 rounded-full border border-white/20"
                            style={{ backgroundColor: preset.swatchColors[2] }}
                          />
                        </span>
                        <span>{aes.label}</span>
                        <span className="opacity-70 hidden sm:inline">· {aes.tag}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Live Interactive First-Screen Preview */}
        <section id="preview" className="max-w-[1200px] mx-auto px-gutter-lg pt-2 pb-16 framer-reveal">
          <div className="rounded-lg bg-surface/90 backdrop-blur-md border border-outline-strong overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.65),0_0_48px_rgba(6,182,212,0.12)]">
            {/* Window Top Chrome */}
            <div className="px-gutter-md py-2.5 border-b border-outline bg-surface-muted flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-outline-strong" aria-hidden="true" />
                <span className="w-2.5 h-2.5 rounded-full bg-outline-strong" aria-hidden="true" />
                <span className="w-2.5 h-2.5 rounded-full bg-outline-strong" aria-hidden="true" />
                <span className="ml-2 font-mono text-mono-sm text-on-surface-muted">
                  Live Interactive Sandbox · {DESIGN_PRESETS[selectedPreset].name}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center p-0.5 rounded bg-surface border border-outline">
                  {(
                    [
                      { key: 'landing', label: 'Landing' },
                      { key: 'dashboard', label: 'Dashboard' },
                      { key: 'mobile', label: 'Mobile' },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setPreviewSurface(s.key)}
                      className={`px-2 py-0.5 rounded-sm font-mono text-[11px] transition-colors ${
                        previewSurface === s.key
                          ? 'bg-primary text-on-primary'
                          : 'text-on-surface-muted hover:text-on-surface'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-mono-sm text-secondary hidden sm:inline">
                  {previewRepos.length} Repos Linked
                </span>
              </div>
            </div>

            {/* Interactive Node Graph + Live Embedded UI */}
            <div className="canvas-dot-grid p-4 lg:p-6 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch relative text-left">
              <div className="lg:col-span-4 flex flex-col justify-center gap-3 relative z-10">
                {previewRepos.slice(0, 3).map((repo, idx) => (
                  <article
                    key={repo.id}
                    className="framer-card-hover p-3.5 rounded-md bg-surface/95 border border-outline-strong flex flex-col gap-1.5 relative shadow-[0_0_20px_rgba(139,92,246,0.1)]"
                  >
                    <header className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${idx % 2 === 0 ? 'bg-primary' : 'bg-secondary'}`}
                          aria-hidden="true"
                        />
                        <h3 className="font-mono text-mono-md text-on-surface truncate">{repo.slug}</h3>
                      </div>
                      <span className="font-mono text-[10px] text-secondary shrink-0">
                        {repo.framework}
                      </span>
                    </header>
                    <p className="text-body-md text-on-surface-muted line-clamp-2">
                      {repo.description}
                    </p>
                  </article>
                ))}
                <button
                  type="button"
                  onClick={() => handleLaunchWorkspace(true)}
                  className="mt-1 px-4 py-2 rounded bg-surface-elevated border border-outline-strong font-mono text-mono-sm text-secondary hover:border-secondary transition-colors text-center"
                >
                  Open Full Studio + Swarm Replay →
                </button>
              </div>

              {/* Right Column: Real Interactive Live Preview Iframe */}
              <div className="lg:col-span-8 rounded-md bg-background border border-outline-strong overflow-hidden flex flex-col min-h-[420px]">
                <iframe
                  key={`${selectedPreset}-${previewSurface}-${previewRepos.map((r) => r.slug).join(',')}-${promptInput}`}
                  srcDoc={liveLandingPreviewHtml}
                  title="RepoStitch First-Screen Interactive Preview"
                  sandbox="allow-scripts allow-forms allow-modals"
                  className="w-full h-full flex-1 border-0 bg-background min-h-[420px]"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 5. Quick Templates Row */}
        <section id="templates" className="max-w-[1200px] mx-auto px-gutter-lg pb-20">
          <div className="flex items-center justify-between mb-gutter-lg">
            <h2 className="font-headline text-headline-md text-on-background">
              Popular Multi-Repo Stitches
            </h2>
            <span className="font-mono text-mono-sm text-on-surface-muted">Instant browser templates</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
            {TEMPLATES.map((tpl) => (
              <article
                key={tpl.title}
                className="framer-card-hover h-full p-5 rounded-md bg-surface/85 border border-outline flex flex-col justify-between gap-4 hover:border-outline-strong"
              >
                <header className="flex flex-col gap-1.5">
                  <h3 className="font-headline text-title-md text-on-surface">{tpl.title}</h3>
                  <p
                    className={`font-mono text-mono-sm ${
                      tpl.subtitleAccent === 'secondary' ? 'text-secondary' : 'text-on-primary-soft'
                    }`}
                  >
                    {tpl.subtitle}
                  </p>
                </header>
                <p className="text-body-md text-on-surface-muted">{tpl.description}</p>
                <footer className="flex items-center justify-between pt-3 border-t border-outline">
                  <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                    {tpl.meta}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleLoadTemplate(tpl)}
                    className="inline-flex items-center justify-center px-3 py-1.5 rounded bg-surface-elevated text-on-surface border border-outline font-label text-label-md hover:border-primary transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span>Remix</span>
                  </button>
                </footer>
              </article>
            ))}
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-outline bg-background/90 relative z-10">
        <div className="max-w-[1200px] mx-auto px-gutter-lg py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="font-mono text-mono-sm text-on-surface-muted">
            RepoStitch · MIT Open Source
          </span>
          <div className="flex items-center gap-gutter-lg">
            <a
              href="#templates"
              className="font-label text-label-md text-on-surface-muted hover:text-on-surface transition-colors duration-state-change ease-state-change"
            >
              Templates
            </a>
            <a
              href="#preview"
              className="font-label text-label-md text-on-surface-muted hover:text-on-surface transition-colors duration-state-change ease-state-change"
            >
              Architecture
            </a>
          </div>
        </div>
      </footer>

      <ConnectGitHubModal />
      <ImportSheetModal />
      <GeminiKeyModal />
    </div>
  );
}
