import { useEffect, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GitHubIcon, RepoStitchLogo } from '../components/Logo';
import { ConnectGitHubModal } from '../components/modals/ConnectGitHubModal';
import { ImportSheetModal } from '../components/modals/ImportSheetModal';
import { useStitchStore } from '../store/useStitchStore';
import { parseGitHubRepoUrl } from '../services/github';

interface TemplateItem {
  title: string;
  subtitle: string;
  subtitleAccent: 'secondary' | 'primary';
  description: string;
  meta: string;
  repos: string[];
}

const TEMPLATES: TemplateItem[] = [
  {
    title: 'AI Chat + Docs Viewer',
    subtitle: 'open-webui + fumadocs',
    subtitleAccent: 'secondary',
    description: 'Streaming chat sidebar wired directly to an interactive MDX documentation pane.',
    meta: '2 repos · 142ms boot',
    repos: ['open-webui', 'fumadocs'],
  },
  {
    title: 'SaaS Dashboard + Auth',
    subtitle: 'shadcn/ui + better-auth',
    subtitleAccent: 'primary',
    description: 'Full analytics table layout paired with client-side session and role switcher mocks.',
    meta: '2 repos · 118ms boot',
    repos: ['shadcn/ui', 'better-auth'],
  },
  {
    title: 'Design System Playground',
    subtitle: 'radix-ui + tailwindcss',
    subtitleAccent: 'secondary',
    description: 'Inspect accessible primitives and live theme tokens side by side in one sandbox.',
    meta: '2 repos · 96ms boot',
    repos: ['radix-ui', 'tailwindcss'],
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
    openGitHubModal,
    openImportSheetModal,
    hydrateGitHubSession,
  } = useStitchStore();

  const [inputValue, setInputValue] = useState('');

  useEffect(() => {
    void hydrateGitHubSession();
  }, [hydrateGitHubSession]);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && inputValue.trim()) {
      e.preventDefault();
      addLandingRepo(inputValue.replace(/,$/, ''));
      setInputValue('');
    } else if (e.key === 'Backspace' && !inputValue && landingRepos.length > 0) {
      removeLandingRepo(landingRepos[landingRepos.length - 1]);
    }
  };

  const handleLaunchCanvas = () => {
    let finalRepos = [...landingRepos];
    if (inputValue.trim()) {
      const parsed = parseGitHubRepoUrl(inputValue);
      const slug = parsed
        ? parsed.displaySlug
        : inputValue.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/\/+$/, '');
      if (slug && !finalRepos.includes(slug)) {
        finalRepos = [...finalRepos, slug];
      }
      setInputValue('');
    }
    void launchWorkspaceWithRepos(finalRepos);
    navigate('/workspace');
  };

  const handleLoadTemplate = (repos: string[]) => {
    setLandingRepos(repos);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
      </header>

      <main className="flex-1 relative z-10">
        {/* 2. Hero Section + 3. Interactive Input Bar */}
        <section className="max-w-[1200px] mx-auto px-gutter-lg pt-14 pb-10 flex flex-col items-center text-center gap-gutter-lg">
          <div className="flex flex-col items-center gap-gutter-md max-w-3xl">
            <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-background text-balance">
              Stitch Open-Source Repos into One Live Frontend.
            </h1>
            <p className="font-body text-body-lg text-on-surface-muted text-pretty max-w-2xl">
              Paste any GitHub URLs, pick components, and run them together instantly in your browser—zero setup.
            </p>
          </div>

          {/* 3. Interactive Multi-Repo Input Bar */}
          <div className="w-full max-w-4xl relative mt-2">
            <div
              className="pointer-events-none absolute -inset-0.5 rounded-md bg-gradient-to-r from-primary/40 via-secondary/30 to-primary/40 blur-md opacity-75"
              aria-hidden="true"
            />

            <div className="relative rounded-md bg-surface/95 backdrop-blur-md border border-outline-strong p-2.5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 shadow-[0_0_40px_rgba(139,92,246,0.16)]">
              <div className="flex-1 flex flex-wrap items-center gap-2 px-2 py-1">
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
                  placeholder="Paste github.com/owner/repo..."
                  className="flex-1 min-w-[180px] bg-transparent border-none text-on-surface placeholder-on-surface-muted font-mono text-mono-md focus:ring-0 focus:outline-none px-1 py-1"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={openImportSheetModal}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded bg-surface-elevated text-on-surface border border-outline-strong font-label text-label-md transition-colors duration-state-change ease-state-change hover:border-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary shrink-0"
                  title="Extract repos from Google Sheet, CSV, or bulk notes"
                >
                  <span className="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">
                    table_view
                  </span>
                  <span>Import Sheet / CSV</span>
                </button>

                <button
                  id="launch-canvas-btn"
                  type="button"
                  onClick={handleLaunchCanvas}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-on-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary shadow-[0_0_24px_rgba(139,92,246,0.5)] shrink-0"
                >
                  <span>Launch Canvas →</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Visual Preview Card */}
        <section id="preview" className="max-w-[1200px] mx-auto px-gutter-lg pt-2 pb-16">
          <div className="tilted-frame rounded-lg bg-surface/85 backdrop-blur-md border border-outline-strong overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.65),0_0_48px_rgba(6,182,212,0.12)]">
            {/* Window Top Chrome */}
            <div className="px-gutter-md py-3 border-b border-outline bg-surface-muted flex items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-outline-strong" aria-hidden="true" />
                <span className="w-2.5 h-2.5 rounded-full bg-outline-strong" aria-hidden="true" />
                <span className="w-2.5 h-2.5 rounded-full bg-outline-strong" aria-hidden="true" />
                <span className="ml-2 font-mono text-mono-sm text-on-surface-muted">
                  repostitch.dev/canvas/ai-whiteboard
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  role="status"
                  aria-label="Live runtime active"
                  className="inline-block w-2 h-2 rounded-full bg-secondary shadow-[0_0_8px_rgba(6,182,212,0.8)]"
                />
                <span className="font-mono text-mono-sm text-on-surface">
                  WebContainer Ready · {landingRepos.length || 3} Repos Linked
                </span>
              </div>
            </div>

            {/* Node-Based Canvas Interior */}
            <div className="canvas-dot-grid p-gutter-lg lg:p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center relative text-left">
              <div className="lg:col-span-4 flex flex-col gap-gutter-md relative z-10">
                <article className="p-4 rounded-md bg-surface/95 border border-outline-strong flex flex-col gap-2 relative shadow-[0_0_20px_rgba(139,92,246,0.1)]">
                  <header className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-primary" aria-hidden="true" />
                      <h3 className="font-mono text-mono-md text-on-surface">shadcn/ui</h3>
                    </div>
                    <span className="font-mono text-mono-sm text-on-surface-muted">UI Shell</span>
                  </header>
                  <p className="text-body-md text-on-surface-muted">
                    Exports Command, Sidebar, and Dialog primitives.
                  </p>
                  <span
                    className="hidden lg:block absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-primary border-2 border-background"
                    aria-hidden="true"
                  />
                </article>

                <article className="p-4 rounded-md bg-surface/95 border border-outline-strong flex flex-col gap-2 relative shadow-[0_0_20px_rgba(6,182,212,0.1)]">
                  <header className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-secondary" aria-hidden="true" />
                      <h3 className="font-mono text-mono-md text-on-surface">open-webui</h3>
                    </div>
                    <span className="font-mono text-mono-sm text-on-surface-muted">Chat Core</span>
                  </header>
                  <p className="text-body-md text-on-surface-muted">
                    Streams prompt responses into local state.
                  </p>
                  <span
                    className="hidden lg:block absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-secondary border-2 border-background"
                    aria-hidden="true"
                  />
                </article>

                <article className="p-4 rounded-md bg-surface/95 border border-outline-strong flex flex-col gap-2 relative shadow-[0_0_20px_rgba(139,92,246,0.1)]">
                  <header className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-primary" aria-hidden="true" />
                      <h3 className="font-mono text-mono-md text-on-surface">excalidraw</h3>
                    </div>
                    <span className="font-mono text-mono-sm text-on-surface-muted">Canvas</span>
                  </header>
                  <p className="text-body-md text-on-surface-muted">
                    Renders collaborative vector diagrams inline.
                  </p>
                  <span
                    className="hidden lg:block absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-primary border-2 border-background"
                    aria-hidden="true"
                  />
                </article>
              </div>

              {/* Middle Column: SVG Node Connector Cables */}
              <div className="hidden lg:flex lg:col-span-2 h-full items-center justify-center relative" aria-hidden="true">
                <svg className="w-full h-80 overflow-visible" viewBox="0 0 160 320" fill="none">
                  <path d="M 0 48 C 80 48, 80 160, 160 160" stroke="#8B5CF6" strokeWidth="2" strokeDasharray="4 4" />
                  <path d="M 0 160 C 80 160, 80 160, 160 160" stroke="#06B6D4" strokeWidth="2.5" />
                  <path d="M 0 272 C 80 272, 80 160, 160 160" stroke="#8B5CF6" strokeWidth="2" strokeDasharray="4 4" />
                  <circle cx="160" cy="160" r="5" fill="#06B6D4" />
                </svg>
              </div>

              {/* Right Column: Live Stitched UI Preview Window */}
              <div className="lg:col-span-6 rounded-md bg-background border border-outline-strong overflow-hidden flex flex-col">
                <div className="px-4 py-2.5 border-b border-outline bg-surface-muted flex items-center justify-between">
                  <span className="font-mono text-mono-sm text-on-surface">Live Frontend Preview</span>
                  <span className="font-mono text-mono-sm text-secondary">localhost:5173</span>
                </div>

                <div className="p-4 grid grid-cols-12 gap-3 min-h-[260px]">
                  <div className="col-span-4 rounded bg-surface border border-outline p-3 flex flex-col justify-between gap-3">
                    <div className="flex flex-col gap-2">
                      <span className="font-mono text-mono-sm text-on-surface-muted">WORKSPACE</span>
                      <div className="px-2 py-1.5 rounded bg-surface-elevated border border-outline-strong font-label text-label-md text-on-surface">
                        System Graph
                      </div>
                      <div className="px-2 py-1.5 rounded font-label text-label-md text-on-surface-muted">
                        Prompt History
                      </div>
                      <div className="px-2 py-1.5 rounded font-label text-label-md text-on-surface-muted">
                        Export Bundle
                      </div>
                    </div>
                    <div className="pt-2 border-t border-outline flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-on-surface-muted">⌘K</span>
                      <span className="font-mono text-mono-sm text-on-primary-soft">shadcn/ui</span>
                    </div>
                  </div>

                  <div className="col-span-8 flex flex-col gap-3">
                    <div className="flex-1 rounded bg-surface-muted border border-outline p-3 flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-mono-sm text-on-surface-muted">excalidraw/canvas</span>
                        <span className="font-mono text-mono-sm text-on-surface-muted">100%</span>
                      </div>
                      <div className="my-3 flex items-center justify-center gap-3">
                        <div className="px-3 py-2 rounded bg-surface border border-primary font-mono text-mono-sm text-on-surface">
                          Auth Edge
                        </div>
                        <span className="text-secondary font-mono text-mono-sm">→</span>
                        <div className="px-3 py-2 rounded bg-surface border border-secondary font-mono text-mono-sm text-on-surface">
                          LLM Stream
                        </div>
                      </div>
                    </div>

                    <div className="rounded bg-surface border border-outline-strong px-3 py-2 flex items-center justify-between gap-2">
                      <span className="font-mono text-mono-sm text-on-surface-muted">
                        open-webui: &quot;Generate sequence diagram...&quot;
                      </span>
                      <span className="px-2 py-0.5 rounded bg-primary-soft text-on-primary-soft border border-primary/40 font-mono text-mono-sm">
                        Run
                      </span>
                    </div>
                  </div>
                </div>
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
                className="h-full p-5 rounded-md bg-surface/85 border border-outline flex flex-col justify-between gap-4 transition-colors duration-state-change ease-state-change hover:border-outline-strong"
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
                    onClick={() => handleLoadTemplate(tpl.repos)}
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
    </div>
  );
}
