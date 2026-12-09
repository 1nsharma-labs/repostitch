import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useStitchStore } from '../../store/useStitchStore';
import type { PreviewDevice, PreviewMode, SurfaceMode } from '../../types/repostitch';

export function LivePreviewPane() {
  const {
    workspaceRepos,
    connections,
    previewMode,
    setPreviewMode,
    surfaceMode,
    setSurfaceMode,
    previewDevice,
    setPreviewDevice,
    productBlueprint,
    isSynthesizing,
    inventProduct,
    consoleLogs,
    isConsoleOpen,
    toggleConsole,
    refreshPreview,
    previewRefreshKey,
    appendLog,
    openInspector,
    webContainerPhase,
    webContainerUrl,
    webContainerError,
    runStitch,
  } = useStitchStore();

  const [blueprintExpanded, setBlueprintExpanded] = useState(false);
  const [chatPrompt, setChatPrompt] = useState('');
  const [chatMessages, setChatMessages] = useState<string[]>([
    'Added auth edge node to canvas.',
  ]);
  const [activeNavItem, setActiveNavItem] = useState(
    productBlueprint.dashboard.navItems[0] || 'Overview'
  );
  const [selectedTier, setSelectedTier] = useState(
    productBlueprint.landing.pricingTiers[1]?.name || 'Pro Studio'
  );
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistJoined, setWaitlistJoined] = useState(false);
  const [activeMobileTab, setActiveMobileTab] = useState(
    productBlueprint.mobile.tabs[0] || 'Home'
  );
  const [mobileToast, setMobileToast] = useState<string | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveNavItem(productBlueprint.dashboard.navItems[0] || 'Overview');
    setActiveMobileTab(productBlueprint.mobile.tabs[0] || 'Home');
    setSelectedTier(productBlueprint.landing.pricingTiers[1]?.name || 'Pro Studio');
  }, [productBlueprint.generatedAt]);

  useEffect(() => {
    if (isConsoleOpen) {
      logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [consoleLogs.length, isConsoleOpen]);

  const connectedRepoIds = new Set(connections.map((c) => c.source));
  const activeRepos = workspaceRepos.filter((r) => connectedRepoIds.has(r.id));

  const selectedComponents = activeRepos.flatMap((repo) =>
    repo.components
      .filter((c) => c.selected && !c.isPlaceholder)
      .map((c) => ({ repoSlug: repo.slug, repoId: repo.id, accent: repo.accent, component: c }))
  );

  const handleSendChat = () => {
    const trimmed = chatPrompt.trim();
    if (!trimmed) return;
    setChatMessages((prev) => [
      ...prev.slice(-2),
      `You: ${trimmed}`,
      `${productBlueprint.productName}: Executed across ${selectedComponents.length} stitched modules.`,
    ]);
    appendLog('info', `[preview] Dispatched prompt "${trimmed}" to ${productBlueprint.productName}`);
    setChatPrompt('');
  };

  const handleChatKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSendChat();
    }
  };

  const deviceWidthClass =
    surfaceMode === 'mobile' || previewDevice === 'mobile'
      ? 'max-w-[340px] mx-auto w-full'
      : previewDevice === 'tablet'
        ? 'max-w-[460px] mx-auto w-full'
        : 'w-full';

  const devices: { key: PreviewDevice; icon: string; label: string }[] = [
    { key: 'desktop', icon: 'desktop_windows', label: 'Desktop preview' },
    { key: 'tablet', icon: 'tablet_mac', label: 'Tablet preview' },
    { key: 'mobile', icon: 'smartphone', label: 'Mobile preview' },
  ];

  const previewModes: { key: PreviewMode; label: string }[] = [
    { key: 'webcontainer', label: 'WebContainer Live' },
    { key: 'mock', label: 'Instant Preview' },
  ];

  const surfaces: { key: SurfaceMode; label: string; icon: string }[] = [
    { key: 'landing', label: 'Landing Page', icon: 'web' },
    { key: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    { key: 'mobile', label: 'Mobile App', icon: 'smartphone' },
  ];

  const phaseLabel: Record<string, string> = {
    idle: 'Waiting for Run Stitch...',
    booting: 'Booting WebContainer kernel...',
    installing: 'Running npm install inside browser...',
    stitching: 'Fetching GitHub components & generating 3-surface App.tsx...',
    ready: 'WebContainer Vite server active',
    error: 'WebContainer unavailable',
  };

  return (
    <section
      id="pane-preview"
      aria-label="Live Frontend Preview"
      className="flex-[38] min-w-0 bg-surface-muted flex flex-col justify-between"
    >
      {/* Top Preview Frame Header */}
      <div className="h-11 px-3 border-b border-outline bg-surface flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 p-0.5 rounded bg-surface-muted border border-outline shrink-0">
          {devices.map((dev) => {
            const active = previewDevice === dev.key;
            return (
              <button
                key={dev.key}
                type="button"
                aria-label={dev.label}
                aria-pressed={active}
                onClick={() => setPreviewDevice(dev.key)}
                className={`p-1 rounded-sm transition-colors duration-state-change ease-state-change ${
                  active
                    ? 'bg-surface-elevated text-on-surface'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  {dev.icon}
                </span>
              </button>
            );
          })}
        </div>

        {/* Mode Toggle: WebContainer Live vs Instant Preview */}
        <div
          role="tablist"
          aria-label="Preview runtime mode"
          className="flex items-center p-0.5 rounded bg-surface-muted border border-outline min-w-0"
        >
          {previewModes.map((m) => {
            const active = previewMode === m.key;
            return (
              <button
                key={m.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPreviewMode(m.key)}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm font-mono text-[11px] truncate transition-colors duration-state-change ease-state-change ${
                  active
                    ? 'bg-surface-elevated text-on-surface border border-outline-strong'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                {m.key === 'webcontainer' && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      webContainerUrl
                        ? 'bg-success'
                        : webContainerPhase === 'installing' ||
                            webContainerPhase === 'booting' ||
                            webContainerPhase === 'stitching'
                          ? 'bg-warning animate-pulse'
                          : 'bg-secondary'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">{m.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            aria-label="Refresh preview"
            onClick={() => {
              refreshPreview();
              appendLog('info', '[hmr] Reloaded stitched preview frame');
            }}
            className="p-1 rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              refresh
            </span>
          </button>
          {webContainerUrl && (
            <a
              href={webContainerUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="Open WebContainer preview in New Tab"
              className="p-1 rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                open_in_new
              </span>
            </a>
          )}
        </div>
      </div>

      {/* 3-Surface Switcher Sub-bar */}
      <div className="px-3 py-1.5 border-b border-outline bg-surface-muted flex items-center justify-between gap-2 shrink-0">
        <div role="tablist" aria-label="Product surface switcher" className="flex items-center gap-1 p-0.5 rounded bg-surface border border-outline flex-1">
          {surfaces.map((s) => {
            const active = surfaceMode === s.key;
            return (
              <button
                key={s.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSurfaceMode(s.key)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-1 rounded-sm font-label text-[12px] transition-colors ${
                  active
                    ? 'bg-primary-soft text-on-primary-soft border border-primary/50'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  {s.icon}
                </span>
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={isSynthesizing}
          onClick={() => void inventProduct()}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface border border-outline-strong font-mono text-[11px] text-secondary hover:border-secondary transition-colors disabled:opacity-60 shrink-0"
          title="Synthesize a fresh product blueprint from linked repos"
        >
          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
            psychology
          </span>
          <span>{isSynthesizing ? 'Inventing...' : 'Invent'}</span>
        </button>
      </div>

      {/* Collapsible Product Blueprint Banner */}
      <div className="border-b border-outline bg-surface/80 shrink-0">
        <button
          type="button"
          onClick={() => setBlueprintExpanded((v) => !v)}
          aria-expanded={blueprintExpanded}
          className="w-full px-3 py-2 flex items-center justify-between gap-2 hover:bg-surface-elevated/60 transition-colors text-left"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-1.5 py-0.5 rounded-sm bg-primary-soft border border-primary/40 font-mono text-[10px] text-on-primary-soft shrink-0">
              {productBlueprint.synthesizedBy === 'gemini' ? 'Gemini 2.5' : 'Blueprint'}
            </span>
            <span className="font-label text-label-md text-on-background truncate">
              {productBlueprint.productName}
            </span>
            <span className="font-mono text-[11px] text-on-surface-muted truncate hidden sm:inline">
              — {productBlueprint.tagline}
            </span>
          </div>
          <span className="material-symbols-outlined text-[16px] text-on-surface-muted shrink-0" aria-hidden="true">
            {blueprintExpanded ? 'expand_less' : 'expand_more'}
          </span>
        </button>

        {blueprintExpanded && (
          <div className="px-3 pb-3 pt-1 border-t border-outline/70 space-y-2 text-xs">
            <p className="text-on-surface-muted">{productBlueprint.coreProblemSolved}</p>
            <div className="font-mono text-[11px] text-secondary">
              Target: {productBlueprint.targetAudience}
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {productBlueprint.repoRoleMap.map((item) => (
                <div
                  key={item.slug}
                  className="px-2 py-1 rounded bg-surface-muted border border-outline flex flex-col gap-0.5 max-w-full"
                >
                  <span className="font-mono text-[11px] text-on-surface">{item.slug}</span>
                  <span className="font-mono text-[10px] text-on-primary-soft">{item.role}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Preview Body: WebContainer Live Iframe OR 3-Surface Interactive Prototype */}
      <div className="flex-1 p-3 overflow-y-auto flex flex-col">
        {previewMode === 'webcontainer' ? (
          <div
            className={`${deviceWidthClass} flex-1 rounded-md bg-background border border-outline-strong overflow-hidden flex flex-col min-h-[420px] transition-all duration-surface-enter ease-surface-enter`}
          >
            {webContainerUrl ? (
              <iframe
                key={`${webContainerUrl}-${previewRefreshKey}`}
                src={webContainerUrl}
                title="WebContainer Live Stitched Preview"
                className="w-full h-full flex-1 border-0 bg-background min-h-[420px]"
                allow="cross-origin-isolated"
              />
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-4">
                <div className="w-11 h-11 rounded-md bg-surface border border-outline-strong flex items-center justify-center shadow-[0_0_24px_rgba(6,182,212,0.18)]">
                  <span
                    className={`material-symbols-outlined text-[22px] ${
                      webContainerPhase === 'error'
                        ? 'text-error'
                        : 'text-secondary animate-spin'
                    }`}
                    aria-hidden="true"
                  >
                    {webContainerPhase === 'error'
                      ? 'error_outline'
                      : webContainerPhase === 'idle'
                        ? 'terminal'
                        : 'progress_activity'}
                  </span>
                </div>

                <div className="space-y-1.5 max-w-sm">
                  <div className="font-mono text-mono-md text-on-surface">
                    {phaseLabel[webContainerPhase] ?? 'Initializing WebContainer...'}
                  </div>
                  <p className="text-body-md text-on-surface-muted">
                    {webContainerError
                      ? webContainerError
                      : 'WebContainer installs Vite, React, Tailwind & Lucide directly inside your browser. Switch to Instant Preview anytime while it boots.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={runStitch}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-on-primary-soft transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      play_arrow
                    </span>
                    <span>{webContainerPhase === 'idle' ? 'Run Stitch Now' : 'Retry Stitch'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('mock')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-surface text-on-surface border border-outline font-label text-label-md hover:border-outline-strong"
                  >
                    <span>Instant Preview</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : surfaceMode === 'landing' ? (
          /* SURFACE 1: PLAYABLE LANDING PAGE */
          <div
            key={`landing-${previewRefreshKey}`}
            className={`${deviceWidthClass} flex-1 rounded-md bg-background border border-outline-strong overflow-y-auto p-4 flex flex-col gap-4 min-h-[420px]`}
          >
            <div className="flex items-center justify-between border-b border-outline pb-2.5">
              <span className="font-label text-label-lg text-on-background">
                {productBlueprint.productName}
              </span>
              <button
                type="button"
                onClick={() => setSurfaceMode('dashboard')}
                className="px-2.5 py-1 rounded bg-surface-elevated border border-outline-strong font-mono text-[11px] text-secondary hover:border-secondary"
              >
                Open App →
              </button>
            </div>

            <div className="rounded-md bg-surface border border-outline-strong p-4 text-center space-y-3">
              <span className="inline-block px-2 py-0.5 rounded-full bg-primary-soft border border-primary/40 font-mono text-[11px] text-on-primary-soft">
                {productBlueprint.targetAudience}
              </span>
              <h3 className="font-headline text-title-md text-on-background">
                {productBlueprint.landing.heroHeadline}
              </h3>
              <p className="text-body-md text-on-surface-muted">
                {productBlueprint.landing.heroSubheadline}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <input
                  type="email"
                  value={waitlistEmail}
                  onChange={(e) => setWaitlistEmail(e.target.value)}
                  placeholder="engineer@team.dev"
                  className="px-2.5 py-1.5 rounded bg-background border border-outline-strong font-mono text-mono-sm text-on-surface placeholder-on-surface-muted focus:border-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setWaitlistJoined(true);
                    appendLog('success', `[landing] Waitlist signup captured for ${productBlueprint.productName}`);
                  }}
                  className="px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-md hover:bg-on-primary-soft"
                >
                  {waitlistJoined ? 'Requested ✓' : productBlueprint.landing.primaryCta}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {productBlueprint.landing.features.map((feat, idx) => (
                <div key={idx} className="p-3 rounded bg-surface border border-outline space-y-1">
                  <div className="font-mono text-[11px] text-secondary truncate">{feat.sourceRepo}</div>
                  <div className="font-label text-label-md text-on-surface">{feat.title}</div>
                  <p className="text-[12px] text-on-surface-muted leading-relaxed">{feat.description}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {productBlueprint.landing.pricingTiers.map((tier) => (
                <button
                  key={tier.name}
                  type="button"
                  onClick={() => setSelectedTier(tier.name)}
                  className={`text-left p-2.5 rounded border transition-colors ${
                    selectedTier === tier.name
                      ? 'bg-primary-soft/40 border-primary'
                      : 'bg-surface border-outline hover:border-outline-strong'
                  }`}
                >
                  <div className="font-mono text-[11px] text-on-surface-muted">{tier.name}</div>
                  <div className="font-headline text-label-lg text-on-background">{tier.price}</div>
                  <div className="text-[11px] text-on-surface-muted mt-0.5">{tier.summary}</div>
                </button>
              ))}
            </div>
          </div>
        ) : surfaceMode === 'mobile' ? (
          /* SURFACE 3: REALISTIC MOBILE PHONE FRAME */
          <div
            key={`mobile-${previewRefreshKey}`}
            className="flex-1 flex items-center justify-center py-1"
          >
            <div className="w-full max-w-[330px] rounded-[28px] border-4 border-outline-strong bg-surface-muted overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.75)] flex flex-col min-h-[480px]">
              {/* Top Phone Speaker / Notch */}
              <div className="h-6 bg-background flex items-center justify-between px-5 shrink-0">
                <span className="font-mono text-[10px] text-on-surface-muted">9:41</span>
                <span className="w-16 h-1.5 rounded-full bg-outline-strong" />
                <span className="font-mono text-[10px] text-secondary">5G</span>
              </div>

              {/* Mobile Body */}
              <div className="flex-1 p-3.5 flex flex-col gap-3 overflow-y-auto">
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] text-secondary uppercase">{activeMobileTab}</div>
                    <div className="font-label text-label-lg text-on-background truncate">
                      {productBlueprint.mobile.greeting}
                    </div>
                  </div>
                  <span className="w-7 h-7 rounded-full bg-primary-soft border border-primary/50 flex items-center justify-center font-mono text-[11px] text-on-primary-soft shrink-0">
                    AI
                  </span>
                </div>

                {/* Quick Actions */}
                <div className="flex flex-wrap gap-1.5">
                  {productBlueprint.mobile.quickActions.map((act) => (
                    <button
                      key={act}
                      type="button"
                      onClick={() => {
                        setMobileToast(`Executed: ${act}`);
                        appendLog('info', `[mobile] Triggered quick action "${act}"`);
                      }}
                      className="px-2.5 py-1 rounded-full bg-surface-elevated border border-outline-strong font-mono text-[11px] text-on-surface hover:border-secondary"
                    >
                      {act}
                    </button>
                  ))}
                </div>

                {mobileToast && (
                  <div className="px-2.5 py-1.5 rounded bg-secondary-soft/60 border border-secondary/40 font-mono text-[11px] text-on-secondary-soft">
                    ✓ {mobileToast}
                  </div>
                )}

                {/* Mobile Cards */}
                <div className="flex flex-col gap-2">
                  {productBlueprint.mobile.cards.map((card, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-md bg-surface border border-outline space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-md text-on-surface truncate">
                          {card.title}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-sm bg-surface-elevated border border-outline font-mono text-[10px] text-primary shrink-0">
                          {card.badge}
                        </span>
                      </div>
                      <p className="text-[12px] text-on-surface-muted leading-snug">{card.subtitle}</p>
                      <div className="font-mono text-[10px] text-on-surface-muted">{card.repoSlug}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom Mobile Tab Bar */}
              <nav
                aria-label="Mobile app tabs"
                className="h-12 border-t border-outline bg-background px-2 flex items-center justify-around shrink-0"
              >
                {productBlueprint.mobile.tabs.map((tab) => {
                  const active = activeMobileTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveMobileTab(tab)}
                      className={`px-2 py-1 rounded font-mono text-[11px] transition-colors ${
                        active ? 'text-secondary font-semibold' : 'text-on-surface-muted'
                      }`}
                    >
                      {tab}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        ) : (
          /* SURFACE 2: PLAYABLE DASHBOARD */
          <div
            key={`dash-${previewRefreshKey}`}
            className={`${deviceWidthClass} flex-1 rounded-md bg-background border border-outline-strong overflow-hidden grid grid-cols-12 min-h-[420px] transition-all duration-surface-enter ease-surface-enter`}
          >
            {/* Stitched Sidebar */}
            <div className="col-span-4 border-r border-outline bg-surface-muted p-2.5 flex flex-col justify-between">
              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-mono-sm text-on-primary-soft px-1.5 py-0.5 truncate">
                  {productBlueprint.productName}
                </span>
                {productBlueprint.dashboard.navItems.map((nav) => (
                  <button
                    key={nav}
                    type="button"
                    onClick={() => setActiveNavItem(nav)}
                    className={`text-left px-2 py-1 rounded font-label text-label-md truncate transition-colors ${
                      activeNavItem === nav
                        ? 'bg-surface-elevated border border-outline text-on-surface'
                        : 'text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    {nav}
                  </button>
                ))}

                <div className="pt-2 mt-1 border-t border-outline flex flex-col gap-1">
                  <span className="font-mono text-mono-sm text-on-surface-muted px-1">
                    Active ({selectedComponents.length})
                  </span>
                  <div className="flex flex-col gap-1 max-h-28 overflow-y-auto">
                    {selectedComponents.slice(0, 4).map(({ repoId, component }) => (
                      <button
                        key={component.id}
                        type="button"
                        onClick={() => openInspector(repoId)}
                        className="text-left px-1.5 py-0.5 rounded-sm bg-surface border border-outline font-mono text-mono-sm text-on-surface truncate hover:border-primary"
                      >
                        {component.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-2 rounded bg-surface border border-outline flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-on-surface-muted truncate">
                  {activeRepos[0]?.slug ?? 'No Shell'}
                </span>
                <span className="font-mono text-mono-sm text-secondary tabular-nums">
                  {activeRepos.length} repos synced
                </span>
              </div>
            </div>

            {/* Main Dashboard Workspace */}
            <div className="col-span-8 flex flex-col justify-between p-2.5 gap-2.5">
              {/* KPI Strip */}
              <div className="grid grid-cols-3 gap-1.5">
                {productBlueprint.dashboard.kpis.slice(0, 3).map((kpi) => (
                  <div key={kpi.label} className="p-2 rounded bg-surface border border-outline">
                    <div className="font-mono text-[10px] text-on-surface-muted truncate">{kpi.label}</div>
                    <div className="font-headline text-label-lg text-on-background">{kpi.value}</div>
                    <div className="font-mono text-[10px] text-success truncate">{kpi.delta}</div>
                  </div>
                ))}
              </div>

              {/* Repo Modules Grid */}
              <div className="flex-1 rounded bg-surface-muted border border-outline preview-dot-grid p-2.5 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-mono-sm text-on-surface-muted truncate">
                    {activeNavItem} · {productBlueprint.dashboard.modules.length} modules
                  </span>
                  <span className="font-mono text-mono-sm text-secondary">Synced</span>
                </div>

                <div className="grid grid-cols-1 gap-1.5">
                  {productBlueprint.dashboard.modules.slice(0, 3).map((mod, idx) => (
                    <div
                      key={idx}
                      className="px-2.5 py-2 rounded bg-surface border border-outline-strong flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-label text-label-md text-on-surface truncate">
                          {mod.title}
                        </div>
                        <div className="font-mono text-[11px] text-on-surface-muted truncate">
                          {mod.repoSlug}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-secondary shrink-0">
                        {mod.metric}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Interactive Action / Prompt Bar */}
              <div className="rounded bg-surface border border-outline p-2.5 flex flex-col gap-2">
                <div className="flex flex-col gap-1.5 max-h-20 overflow-y-auto">
                  {chatMessages.map((msg, i) => (
                    <div
                      key={i}
                      className="px-2.5 py-1.5 rounded bg-surface-elevated border border-outline text-on-surface font-body text-body-md"
                    >
                      {msg}
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 pt-1 border-t border-outline">
                  <input
                    type="text"
                    value={chatPrompt}
                    onChange={(e) => setChatPrompt(e.target.value)}
                    onKeyDown={handleChatKeyDown}
                    placeholder={`${productBlueprint.dashboard.primaryActionLabel}...`}
                    aria-label="Preview chat prompt"
                    className="flex-1 min-w-0 bg-surface-muted border border-outline rounded px-2 py-1 text-on-surface placeholder-on-surface-muted font-mono text-mono-sm focus:outline-none focus:border-secondary focus-visible:ring-2 focus-visible:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={handleSendChat}
                    className="px-2.5 py-1 rounded bg-secondary text-on-secondary font-label text-label-md shrink-0 hover:opacity-90 transition-opacity"
                  >
                    Send
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Bottom Drawer: In-Browser Console (WebContainer) */}
      <div className="border-t border-outline bg-surface shrink-0">
        <button
          type="button"
          onClick={toggleConsole}
          aria-expanded={isConsoleOpen}
          aria-controls="webcontainer-logs"
          className="w-full px-3 py-2 flex items-center justify-between gap-2 hover:bg-surface-elevated transition-colors duration-state-change ease-state-change"
        >
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                webContainerPhase === 'error'
                  ? 'bg-error'
                  : webContainerPhase === 'installing' ||
                      webContainerPhase === 'booting' ||
                      webContainerPhase === 'stitching'
                    ? 'bg-warning animate-pulse'
                    : 'bg-success'
              }`}
              aria-hidden="true"
            />
            <span className="font-mono text-mono-sm text-on-surface">
              In-Browser Console (WebContainer)
            </span>
          </div>
          <span className="material-symbols-outlined text-[16px] text-on-surface-muted" aria-hidden="true">
            {isConsoleOpen ? 'expand_more' : 'expand_less'}
          </span>
        </button>

        {isConsoleOpen && (
          <div
            id="webcontainer-logs"
            className="px-3 pb-3 pt-1.5 border-t border-outline bg-surface-muted font-mono text-mono-sm flex flex-col gap-1 max-h-36 overflow-y-auto"
          >
            {consoleLogs.map((entry) => {
              const colorClass =
                entry.type === 'success'
                  ? 'text-success'
                  : entry.type === 'warning'
                    ? 'text-warning'
                    : entry.type === 'error'
                      ? 'text-error'
                      : 'text-on-surface-muted';
              return (
                <div key={entry.id} className={`${colorClass} break-all`}>
                  {entry.message}
                </div>
              );
            })}
            <div ref={logsEndRef} />
          </div>
        )}
      </div>
    </section>
  );
}
