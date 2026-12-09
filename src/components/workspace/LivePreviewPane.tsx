import { useEffect, useRef, useState, type FormEvent } from 'react';
import { DESIGN_PRESET_LIST } from '../../services/designPresets';
import { useStitchStore } from '../../store/useStitchStore';
import type {
  DesignPresetId,
  PreviewDevice,
  PreviewMode,
  SurfaceMode,
} from '../../types/repostitch';

export function LivePreviewPane() {
  const {
    previewMode,
    setPreviewMode,
    surfaceMode,
    setSurfaceMode,
    previewDevice,
    setPreviewDevice,
    designPresetId,
    setDesignPreset,
    htmlVersions,
    activeHtmlVersionIndex,
    selectHtmlVersion,
    isGeneratingDesign,
    generateDesign,
    refineDesign,
    productBlueprint,
    isSynthesizing,
    inventProduct,
    consoleLogs,
    isConsoleOpen,
    toggleConsole,
    refreshPreview,
    previewRefreshKey,
    appendLog,
    webContainerPhase,
    webContainerUrl,
    webContainerError,
    runStitch,
  } = useStitchStore();

  const [blueprintExpanded, setBlueprintExpanded] = useState(false);
  const [refinePrompt, setRefinePrompt] = useState('');
  const logsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isConsoleOpen) {
      logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [consoleLogs.length, isConsoleOpen]);

  const currentVersions = htmlVersions[surfaceMode] ?? [];
  const activeIdx = Math.min(
    activeHtmlVersionIndex[surfaceMode] ?? 0,
    Math.max(0, currentVersions.length - 1)
  );
  const activeVersion = currentVersions[activeIdx];
  const activeHtml = activeVersion?.html ?? '';

  const handleRefineSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!refinePrompt.trim() || isGeneratingDesign) return;
    const text = refinePrompt;
    setRefinePrompt('');
    await refineDesign(text);
  };

  const handleDownloadHtml = () => {
    if (!activeHtml) return;
    const slug =
      productBlueprint.productName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'repostitch-design';
    const blob = new Blob([activeHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-${surfaceMode}-${activeVersion?.versionLabel || 'v1'}.html`;
    a.click();
    URL.revokeObjectURL(url);
    appendLog('success', `✓ Downloaded ${slug}-${surfaceMode}.html`);
  };

  const deviceWidthClass =
    previewDevice === 'mobile'
      ? 'max-w-[360px] mx-auto w-full'
      : previewDevice === 'tablet'
        ? 'max-w-[520px] mx-auto w-full'
        : 'w-full';

  const devices: { key: PreviewDevice; icon: string; label: string }[] = [
    { key: 'desktop', icon: 'desktop_windows', label: 'Desktop preview' },
    { key: 'tablet', icon: 'tablet_mac', label: 'Tablet preview' },
    { key: 'mobile', icon: 'smartphone', label: 'Mobile preview' },
  ];

  const previewModes: { key: PreviewMode; label: string }[] = [
    { key: 'stitch', label: 'AI Stitch Design' },
    { key: 'webcontainer', label: 'WebContainer Live' },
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
    stitching: 'Fetching GitHub modules & generating 3-surface App.tsx...',
    ready: 'WebContainer Vite server active',
    error: 'WebContainer unavailable',
  };

  return (
    <section
      id="pane-preview"
      aria-label="Live Frontend Preview"
      className="flex-[40] min-w-0 bg-surface-muted flex flex-col justify-between"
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

        {/* Mode Toggle: AI Stitch Design vs WebContainer Live */}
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
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    m.key === 'stitch'
                      ? isGeneratingDesign
                        ? 'bg-warning animate-pulse'
                        : 'bg-primary'
                      : webContainerUrl
                        ? 'bg-success'
                        : 'bg-secondary'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{m.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            title="Download active HTML"
            aria-label="Download generated HTML"
            onClick={handleDownloadHtml}
            className="p-1 rounded-sm text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              download
            </span>
          </button>
          <button
            type="button"
            aria-label="Refresh preview"
            onClick={() => {
              refreshPreview();
              appendLog('info', '[preview] Refreshed preview frame');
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

      {/* 3-Surface Switcher + Design System Preset + Version History */}
      <div className="px-3 py-1.5 border-b border-outline bg-surface-muted flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div
          role="tablist"
          aria-label="Product surface switcher"
          className="flex items-center gap-1 p-0.5 rounded bg-surface border border-outline"
        >
          {surfaces.map((s) => {
            const active = surfaceMode === s.key;
            return (
              <button
                key={s.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSurfaceMode(s.key)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-sm font-label text-[11px] transition-colors ${
                  active
                    ? 'bg-primary-soft text-on-primary-soft border border-primary/50'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                  {s.icon}
                </span>
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>

        {/* Design System Preset Selector */}
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Select Design System Preset"
            value={designPresetId}
            onChange={(e) => void setDesignPreset(e.target.value as DesignPresetId)}
            className="px-2 py-1 rounded bg-surface border border-outline font-mono text-[11px] text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          >
            {DESIGN_PRESET_LIST.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={isGeneratingDesign}
            onClick={() => void generateDesign()}
            title="Generate bespoke interactive UI for current surface"
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface border border-outline-strong font-mono text-[11px] text-secondary hover:border-secondary transition-colors disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
              auto_fix_high
            </span>
            <span>{isGeneratingDesign ? 'Designing...' : 'Generate Design'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Product Blueprint Banner + Version Switcher */}
      <div className="border-b border-outline bg-surface/80 shrink-0">
        <div className="px-3 py-1.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setBlueprintExpanded((v) => !v)}
            aria-expanded={blueprintExpanded}
            className="flex items-center gap-2 min-w-0 text-left hover:opacity-90"
          >
            <span className="px-1.5 py-0.5 rounded-sm bg-primary-soft border border-primary/40 font-mono text-[10px] text-on-primary-soft shrink-0">
              {activeVersion?.source === 'gemini' || productBlueprint.synthesizedBy === 'gemini'
                ? 'Gemini 2.5'
                : 'Blueprint'}
            </span>
            <span className="font-label text-label-md text-on-background truncate">
              {productBlueprint.productName}
            </span>
            <span className="material-symbols-outlined text-[15px] text-on-surface-muted shrink-0" aria-hidden="true">
              {blueprintExpanded ? 'expand_less' : 'expand_more'}
            </span>
          </button>

          {/* Version History Switcher (v1, v2, v3) */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={activeIdx <= 0}
              onClick={() => selectHtmlVersion(activeIdx - 1)}
              title="Undo to previous version"
              className="p-0.5 rounded text-on-surface-muted hover:text-on-surface disabled:opacity-30"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                undo
              </span>
            </button>
            <div className="flex items-center gap-0.5 bg-surface-muted border border-outline rounded p-0.5">
              {currentVersions.slice(-4).map((ver) => {
                const realIdx = currentVersions.indexOf(ver);
                const isActive = realIdx === activeIdx;
                return (
                  <button
                    key={ver.id}
                    type="button"
                    onClick={() => selectHtmlVersion(realIdx)}
                    title={ver.prompt}
                    className={`px-1.5 py-0.5 rounded-sm font-mono text-[10px] transition-colors ${
                      isActive
                        ? 'bg-primary text-on-primary font-semibold'
                        : 'text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    {ver.versionLabel}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={isSynthesizing}
              onClick={() => void inventProduct()}
              title="Re-synthesize product blueprint"
              className="ml-1 px-2 py-0.5 rounded bg-surface-elevated border border-outline font-mono text-[10px] text-on-surface hover:border-primary disabled:opacity-50"
            >
              {isSynthesizing ? '...' : 'Invent'}
            </button>
          </div>
        </div>

        {blueprintExpanded && (
          <div className="px-3 pb-3 pt-1 border-t border-outline/70 space-y-2 text-xs">
            <div className="font-mono text-[11px] text-on-surface">{productBlueprint.tagline}</div>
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

      {/* Preview Body: AI Stitch Design Iframe OR WebContainer Live Iframe */}
      <div className="flex-1 p-3 overflow-hidden flex flex-col gap-2.5 min-h-[420px]">
        {previewMode === 'stitch' ? (
          <div
            className={`${deviceWidthClass} flex-1 rounded-md bg-background border border-outline-strong overflow-hidden relative flex flex-col`}
          >
            {isGeneratingDesign && (
              <div className="absolute inset-0 z-10 bg-background/80 backdrop-blur-sm flex flex-col items-center justify-center gap-2 text-center p-4">
                <span className="material-symbols-outlined text-[24px] text-primary animate-spin" aria-hidden="true">
                  progress_activity
                </span>
                <span className="font-mono text-mono-sm text-on-surface">
                  Synthesizing bespoke {surfaceMode} UI...
                </span>
              </div>
            )}

            <iframe
              key={`${activeVersion?.id}-${previewRefreshKey}`}
              srcDoc={activeHtml}
              title={`AI Stitch Design — ${surfaceMode}`}
              sandbox="allow-scripts allow-forms allow-modals"
              className="w-full h-full flex-1 border-0 bg-background min-h-[380px]"
            />
          </div>
        ) : (
          <div
            className={`${deviceWidthClass} flex-1 rounded-md bg-background border border-outline-strong overflow-hidden flex flex-col`}
          >
            {webContainerUrl ? (
              <iframe
                key={`${webContainerUrl}-${previewRefreshKey}`}
                src={webContainerUrl}
                title="WebContainer Live Stitched Preview"
                className="w-full h-full flex-1 border-0 bg-background min-h-[380px]"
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
                      : 'WebContainer installs Vite, React, Tailwind & Lucide directly inside your browser.'}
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
                    onClick={() => setPreviewMode('stitch')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-surface text-on-surface border border-outline font-label text-label-md hover:border-outline-strong"
                  >
                    <span>AI Stitch Design</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Floating Stitch-Style "Refine Design" Prompt Bar */}
        {previewMode === 'stitch' && (
          <form
            onSubmit={(e) => void handleRefineSubmit(e)}
            className="rounded-md bg-surface/95 border border-outline-strong p-1.5 flex items-center gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.45)] shrink-0"
          >
            <span className="material-symbols-outlined text-[16px] text-primary pl-1.5 shrink-0" aria-hidden="true">
              auto_awesome
            </span>
            <input
              type="text"
              value={refinePrompt}
              onChange={(e) => setRefinePrompt(e.target.value)}
              placeholder="Refine design: switch to light mode, add pricing table, add agent console..."
              aria-label="Refine generated design prompt"
              className="flex-1 min-w-0 bg-transparent border-none text-on-surface placeholder-on-surface-muted font-mono text-mono-sm focus:ring-0 focus:outline-none py-1"
            />
            <button
              type="submit"
              disabled={isGeneratingDesign || !refinePrompt.trim()}
              className="px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-md hover:bg-on-primary-soft transition-colors disabled:opacity-45 shrink-0"
            >
              {isGeneratingDesign ? 'Refining...' : 'Refine'}
            </button>
          </form>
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
            className="px-3 pb-3 pt-1.5 border-t border-outline bg-surface-muted font-mono text-mono-sm flex flex-col gap-1 max-h-32 overflow-y-auto"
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
