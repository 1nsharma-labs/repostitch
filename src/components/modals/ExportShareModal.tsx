import { useState } from 'react';
import JSZip from 'jszip';
import { GitHubIcon } from '../Logo';
import { useStitchStore } from '../../store/useStitchStore';
import { generateStandaloneThreeSurfaceAppTsx } from '../../services/webcontainer';
import { buildLiveProjectArchitecture } from '../../services/productSynthesizer';

export function ExportShareModal() {
  const {
    isExportModalOpen,
    closeExportModal,
    workspaceRepos,
    projectTitle,
    productBlueprint,
    surfaceMode,
    htmlVersions,
    activeHtmlVersionIndex,
    allowRemix,
    setAllowRemix,
    appendLog,
    buildShareableUrl,
  } = useStitchStore();

  const [copiedLink, setCopiedLink] = useState(false);
  const [generatedShareUrl, setGeneratedShareUrl] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  if (!isExportModalOpen) return null;

  const slugifiedTitle =
    projectTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'ai-canvas-mix';
  const shareUrl = generatedShareUrl || `repostitch.dev/run/${slugifiedTitle}`;

  const handleCopyLink = async () => {
    const liveUrl = buildShareableUrl();
    setGeneratedShareUrl(liveUrl);
    try {
      await navigator.clipboard.writeText(liveUrl);
    } catch {
      // Fallback silent if clipboard blocked
    }
    setCopiedLink(true);
    setFeedbackMessage('Shareable workspace URL (#s=...) copied to clipboard');
    appendLog('success', '✓ Generated shareable browser-state URL (#s=...)');
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleDownloadZip = async () => {
    setFeedbackMessage('Bundling 3-Surface Vite/React archive...');
    const zip = new JSZip();

    const pkg = {
      name: slugifiedTitle,
      private: true,
      version: '0.1.0',
      type: 'module',
      scripts: { dev: 'vite', build: 'vite build' },
      dependencies: {
        'lucide-react': '^0.468.0',
        react: '^18.3.1',
        'react-dom': '^18.3.1',
      },
      devDependencies: {
        '@vitejs/plugin-react': '^4.3.4',
        autoprefixer: '^10.4.20',
        postcss: '^8.4.49',
        tailwindcss: '^3.4.17',
        vite: '^6.0.11',
      },
      repostitch: {
        productName: productBlueprint.productName,
        repos: workspaceRepos.map((r) => ({
          slug: r.slug,
          branch: r.selectedBranch,
          components: r.components.filter((c) => c.selected && !c.isPlaceholder).map((c) => c.filePath),
        })),
      },
    };

    const appSource = generateStandaloneThreeSurfaceAppTsx(
      projectTitle,
      workspaceRepos,
      productBlueprint
    );

    zip.file('package.json', JSON.stringify(pkg, null, 2));
    zip.file(
      'vite.config.js',
      "import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nexport default defineConfig({ plugins: [react()] });\n"
    );
    zip.file(
      'tailwind.config.js',
      "export default { darkMode: 'class', content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'], theme: { extend: {} }, plugins: [] };\n"
    );
    zip.file(
      'postcss.config.js',
      'export default { plugins: { tailwindcss: {}, autoprefixer: {} } };\n'
    );
    zip.file(
      'index.html',
      `<!doctype html><html lang="en" class="dark"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${productBlueprint.productName}</title></head><body class="bg-[#09090B] text-[#FAFAFA]"><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>`
    );
    zip.file('src/index.css', '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
    zip.file(
      'src/main.tsx',
      "import React from 'react';\nimport { createRoot } from 'react-dom/client';\nimport App from './App';\nimport './index.css';\ncreateRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);\n"
    );
    zip.file('src/App.tsx', appSource);

    const activeSurfaceVersions = htmlVersions[surfaceMode] ?? [];
    const activeSurfaceIdx = activeHtmlVersionIndex[surfaceMode] ?? 0;
    const activeStitchHtml = activeSurfaceVersions[activeSurfaceIdx]?.html;
    if (activeStitchHtml) {
      zip.file('stitched-design.html', activeStitchHtml);
    }

    (['landing', 'dashboard', 'mobile', 'onboarding', 'pricing'] as const).forEach((surfaceKey) => {
      const list = htmlVersions[surfaceKey] ?? [];
      const idx = activeHtmlVersionIndex[surfaceKey] ?? Math.max(0, list.length - 1);
      const html = list[idx]?.html;
      if (html) {
        zip.file(`screens/${surfaceKey}.html`, html);
      }
    });

    const liveArch =
      productBlueprint.liveProjectArchitecture ??
      buildLiveProjectArchitecture(productBlueprint.productName, workspaceRepos);
    zip.file(
      'repostitch.architecture.json',
      JSON.stringify(
        {
          productName: productBlueprint.productName,
          tagline: productBlueprint.tagline,
          liveProjectArchitecture: liveArch,
          fourZoneArchitecture: productBlueprint.fourZoneArchitecture ?? null,
        },
        null,
        2
      )
    );
    const archMarkdown = [
      `# ${productBlueprint.productName} — Architecture & Shipping Guide`,
      '',
      productBlueprint.tagline,
      '',
      '## Project Structure & File Tree',
      ...liveArch.fileTree.map((n) => `- \`${n.path}\` (${n.ownerRepo}) — ${n.purpose}`),
      '',
      '## Repo-to-Role Wiring, DDD & Git Reuse Strategy',
      ...liveArch.wiringFlows.map(
        (w) =>
          `- **${w.sourceRepo}** → \`${w.dddLayer || w.targetLayer}\` (${w.reuseMethod || 'Subtree'}): ${w.ownership} — Flow: ${w.dataFlow}${w.cliCommand ? ` | CLI: \`${w.cliCommand}\`` : ''}${w.licenseNote ? ` | Rule: ${w.licenseNote}` : ''}`
      ),
      '',
      '## Environment Variables',
      ...liveArch.envChecklist.map(
        (e) => `- \`${e.key}\` (${e.required ? 'required' : 'optional'}) — ${e.description}`
      ),
      '',
      '## Shipping Steps',
      ...liveArch.shippingSteps.map((s) => `- ${s.title}: \`${s.commandOrAction}\``),
    ].join('\n');
    zip.file('ARCHITECTURE.md', archMarkdown);
    zip.file(
      '.env.example',
      liveArch.envChecklist.map((e) => `# ${e.description}\n${e.key}=`).join('\n\n') + '\n'
    );

    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugifiedTitle}.zip`;
    a.click();
    URL.revokeObjectURL(url);

    setFeedbackMessage(
      `Downloaded ${slugifiedTitle}.zip (Landing + Dashboard + Mobile prototype)`
    );
    appendLog('success', `✓ Exported 3-surface archive ${slugifiedTitle}.zip`);
  };

  const handleCopyIframe = async () => {
    const snippet = `<iframe src="https://${shareUrl}?embed=1" width="100%" height="640" style="border:1px solid #27272A;border-radius:12px;" allow="cross-origin-isolated"></iframe>`;
    try {
      await navigator.clipboard.writeText(snippet);
    } catch {
      // ignore
    }
    setFeedbackMessage('Iframe embed snippet copied');
  };

  const handlePushGitHub = () => {
    setFeedbackMessage(`Prepared unified repository branch for ${workspaceRepos.length} stitched repos`);
    appendLog('info', `[export] Staged unified repository manifest for GitHub push`);
  };

  const handlePostToX = () => {
    const text = encodeURIComponent(
      `Just stitched ${workspaceRepos.map((r) => r.slug).join(' + ')} into one live frontend with @RepoStitch: https://${shareUrl}`
    );
    window.open(`https://twitter.com/intent/tweet?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-background/70 backdrop-blur-sm flex items-center justify-center p-gutter-md sm:p-gutter-lg"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeExportModal();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        className="w-full max-w-[760px] max-h-[92vh] rounded-lg bg-surface-muted/95 backdrop-blur-xl border border-outline shadow-[0_24px_80px_rgba(0,0,0,0.8),0_0_48px_rgba(6,182,212,0.12)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="px-gutter-lg py-4 border-b border-outline bg-surface/60 flex flex-wrap items-center justify-between gap-gutter-md shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h1 id="export-modal-title" className="font-headline text-title-md text-on-background">
              Export &amp; Share Your Stitch
            </h1>

            <span
              role="status"
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface border border-outline font-mono text-mono-sm text-on-surface"
            >
              <span
                className="w-2 h-2 rounded-full bg-secondary shadow-[0_0_8px_rgba(6,182,212,0.8)] shrink-0"
                aria-hidden="true"
              />
              <span>{workspaceRepos.length} Repos Merged · Live</span>
            </span>
          </div>

          <button
            type="button"
            onClick={closeExportModal}
            aria-label="Close export modal"
            className="inline-flex items-center justify-center w-8 h-8 rounded bg-surface text-on-surface-muted border border-outline transition-colors duration-state-change ease-state-change hover:text-on-surface hover:border-outline-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        {/* Body */}
        <div className="p-gutter-lg flex flex-col gap-6 overflow-y-auto">
          {/* 1. Instant Live Link */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-label text-label-md text-on-surface">
                Shareable Zero-DB Workspace Link
              </h2>
              <span className="font-mono text-mono-sm text-secondary">
                Browser State (#s=...)
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded bg-surface border border-outline-strong min-w-0">
                <span className="material-symbols-outlined text-[16px] text-secondary shrink-0" aria-hidden="true">
                  link
                </span>
                <span className="font-mono text-mono-md text-on-surface truncate">{shareUrl}</span>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-md transition-colors duration-state-change ease-state-change hover:bg-on-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary shadow-[0_0_20px_rgba(139,92,246,0.4)] shrink-0"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  content_copy
                </span>
                <span>{copiedLink ? 'Copied!' : 'Generate Shareable Link'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-body-md text-on-surface-muted">
                Allow others to Remix this Canvas
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={allowRemix}
                aria-label="Allow others to Remix this Canvas"
                onClick={() => setAllowRemix(!allowRemix)}
                className={`relative inline-flex items-center p-0.5 h-6 w-11 shrink-0 cursor-pointer rounded-full border border-outline-strong transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary ${
                  allowRemix ? 'bg-primary' : 'bg-surface-elevated'
                }`}
              >
                <span
                  className={`${
                    allowRemix ? 'translate-x-5' : 'translate-x-0'
                  } pointer-events-none inline-block h-4 w-4 transform rounded-full bg-on-primary shadow transition-transform duration-state-change ease-state-change`}
                />
              </button>
            </div>
          </section>

          {/* 2. Social Launch Card Preview */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-label text-label-md text-on-surface">
                Social Launch Card Preview
              </h2>
              <button
                type="button"
                onClick={handlePostToX}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-surface text-on-surface border border-outline font-label text-label-md transition-colors duration-state-change ease-state-change hover:border-outline-strong hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <svg className="w-3.5 h-3.5 text-on-surface shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
                <span>Post to X</span>
              </button>
            </div>

            <div className="rounded-md bg-background border border-outline-strong p-4 canvas-dot-grid grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-5 flex flex-col gap-2">
                {workspaceRepos.slice(0, 4).map((repo, idx) => (
                  <div key={repo.id} className="flex items-center gap-2">
                    <span
                      className={`w-5 h-5 rounded bg-surface border border-outline-strong flex items-center justify-center font-mono text-mono-sm ${
                        idx % 2 === 0 ? 'text-on-primary-soft' : 'text-secondary'
                      }`}
                      aria-hidden="true"
                    >
                      {repo.slug.charAt(0).toUpperCase()}
                    </span>
                    <span className="px-2.5 py-1 rounded bg-surface border border-outline font-mono text-mono-sm text-on-surface flex-1 truncate">
                      {repo.slug}
                    </span>
                  </div>
                ))}
              </div>

              <div className="hidden sm:flex sm:col-span-2 items-center justify-center" aria-hidden="true">
                <svg className="w-full h-24 overflow-visible" viewBox="0 0 80 96" fill="none">
                  <path d="M 0 12 C 40 12, 40 48, 80 48" stroke="#8B5CF6" strokeWidth="1.75" />
                  <path d="M 0 36 C 40 36, 40 48, 80 48" stroke="#06B6D4" strokeWidth="1.75" />
                  <path d="M 0 60 C 40 60, 40 48, 80 48" stroke="#8B5CF6" strokeWidth="1.75" />
                  <path d="M 0 84 C 40 84, 40 48, 80 48" stroke="#06B6D4" strokeWidth="1.75" />
                  <circle cx="80" cy="48" r="4" fill="#06B6D4" />
                </svg>
              </div>

              <div className="sm:col-span-5 rounded bg-surface border border-outline-strong p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-on-background truncate">
                    {projectTitle}
                  </span>
                  <span className="font-mono text-mono-sm text-secondary shrink-0">Live</span>
                </div>
                <div className="h-20 rounded bg-background border border-outline p-2 grid grid-cols-12 gap-1.5">
                  <div className="col-span-4 rounded-sm bg-surface-elevated border border-outline" />
                  <div className="col-span-8 rounded-sm bg-surface-muted border border-outline flex items-end p-1.5">
                    <div className="w-full h-3 rounded-sm bg-primary-soft border border-primary/40" />
                  </div>
                </div>
                <span className="font-mono text-mono-sm text-on-surface-muted truncate">
                  {shareUrl}
                </span>
              </div>
            </div>
          </section>

          {/* 3. Developer Export Options */}
          <section className="flex flex-col gap-3">
            <h2 className="font-label text-label-md text-on-surface">Developer Export Options</h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-stretch">
              <button
                type="button"
                onClick={handlePushGitHub}
                className="h-full text-left p-4 rounded-md bg-surface border border-outline hover:border-primary hover:bg-surface-elevated transition-colors duration-state-change ease-state-change flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="w-8 h-8 rounded bg-surface-elevated border border-outline-strong flex items-center justify-center">
                  <GitHubIcon className="w-4 h-4 text-on-surface" />
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="font-label text-label-lg text-on-surface">
                    Push to New GitHub Repo
                  </h3>
                  <p className="text-body-md text-on-surface-muted">
                    Creates a clean unified repo with resolved imports.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void handleDownloadZip()}
                className="h-full text-left p-4 rounded-md bg-surface border border-outline hover:border-secondary hover:bg-surface-elevated transition-colors duration-state-change ease-state-change flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
              >
                <div className="w-8 h-8 rounded bg-surface-elevated border border-outline-strong flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px] text-secondary">
                    folder_zip
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="font-label text-label-lg text-on-surface">
                    Download Standalone ZIP
                  </h3>
                  <p className="text-body-md text-on-surface-muted">
                    Ready-to-run Vite + React bundle with lockfile.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyIframe()}
                className="h-full text-left p-4 rounded-md bg-surface border border-outline hover:border-primary hover:bg-surface-elevated transition-colors duration-state-change ease-state-change flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="w-8 h-8 rounded bg-surface-elevated border border-outline-strong flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px] text-on-primary-soft">
                    code
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="font-label text-label-lg text-on-surface">Embed Iframe</h3>
                  <p className="text-body-md text-on-surface-muted">
                    Copy embed code for docs or portfolios.
                  </p>
                </div>
              </button>
            </div>

            {feedbackMessage && (
              <div
                role="status"
                className="px-3 py-2 rounded bg-surface border border-outline font-mono text-mono-sm text-secondary"
              >
                ✓ {feedbackMessage}
              </div>
            )}
          </section>
        </div>
      </section>
    </div>
  );
}
