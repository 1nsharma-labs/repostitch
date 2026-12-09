import { create } from 'zustand';
import type {
  ConsoleLogEntry,
  DesignPresetId,
  ExternalContextUrl,
  GitHubUser,
  PreviewDevice,
  PreviewMode,
  ProductBlueprint,
  RepoAccent,
  RepoItem,
  RepoLibraryTab,
  StitchHtmlVersion,
  SurfaceMode,
  SwarmStepEntry,
  ViewMode,
  WebContainerPhase,
} from '../types/repostitch';
import {
  buildCombinedArchitectureDossierSummary,
  buildFourZoneArchitecture,
} from '../services/slashGraphDossier';
import {
  createPlaceholderRepo,
  fetchGitHubRepo,
  fetchUserPrivateRepos,
  getStoredGitHubToken,
  parseGitHubRepoUrl,
  PRESET_REPOS,
  setStoredGitHubToken,
  validateGitHubToken,
} from '../services/github';
import {
  bootWebContainerSingleton,
  stitchAndRunInWebContainer,
} from '../services/webcontainer';
import {
  buildLocalBlueprint,
  getStoredGeminiKey,
  setStoredGeminiKey,
  synthesizeProductBlueprint,
} from '../services/productSynthesizer';
import {
  buildLocalStitchHtml,
  generateStitchHtml,
  refineStitchHtml,
} from '../services/generativeUiEngine';

export interface CanvasConnection {
  id: string;
  source: string;
  target: string;
  accent: RepoAccent;
}

interface StitchState {
  projectTitle: string;
  landingRepos: string[];
  workspaceRepos: RepoItem[];
  libraryRepos: RepoItem[];
  privateRepos: RepoItem[];
  connections: CanvasConnection[];
  nodePositions: Record<string, { x: number; y: number }>;
  inspectedRepoId: string | null;
  isExportModalOpen: boolean;
  isGitHubModalOpen: boolean;
  isImportSheetModalOpen: boolean;
  isGeminiModalOpen: boolean;
  githubToken: string | null;
  githubUser: GitHubUser | null;
  geminiApiKey: string | null;
  viewMode: ViewMode;
  previewMode: PreviewMode;
  surfaceMode: SurfaceMode;
  previewDevice: PreviewDevice;
  designPresetId: DesignPresetId;
  htmlVersions: Record<SurfaceMode, StitchHtmlVersion[]>;
  activeHtmlVersionIndex: Record<SurfaceMode, number>;
  isGeneratingDesign: boolean;
  productBlueprint: ProductBlueprint;
  externalContextUrls: ExternalContextUrl[];
  swarmSteps: SwarmStepEntry[];
  isSynthesizing: boolean;
  repoLibraryTab: RepoLibraryTab;
  repoSearchQuery: string;
  consoleLogs: ConsoleLogEntry[];
  isConsoleOpen: boolean;
  webContainerStatus: 'ready' | 'booting' | 'error';
  webContainerPhase: WebContainerPhase;
  webContainerUrl: string | null;
  webContainerError: string | null;
  allowRemix: boolean;
  previewRefreshKey: number;
  hmrLatencyMs: number;
  lastStitchActionAt: number;

  // Actions
  setProjectTitle: (title: string) => void;
  setLandingRepos: (repos: string[]) => void;
  addLandingRepo: (input: string) => void;
  removeLandingRepo: (slug: string) => void;
  launchWorkspaceWithRepos: (slugs: string[], webUrls?: ExternalContextUrl[]) => Promise<void>;
  addRepoToCanvas: (input: string) => Promise<void>;
  removeRepoFromCanvas: (repoId: string) => void;
  clearCanvasRepos: () => void;
  removeInvalidCanvasRepos: () => void;
  toggleComponentSelection: (repoId: string, componentId: string) => void;
  setRepoBranch: (repoId: string, branch: string) => Promise<void>;
  refreshRepoFromGitHub: (repoId: string) => Promise<void>;
  updateRepoSettings: (
    repoId: string,
    updates: Partial<Pick<RepoItem, 'mockDataMode' | 'inheritTailwindTokens' | 'overrideDarkTheme'>>
  ) => void;
  updateNodePosition: (nodeId: string, position: { x: number; y: number }) => void;
  connectRepoToMaster: (sourceRepoId: string) => void;
  removeConnection: (connectionId: string) => void;
  autoLayout: () => void;
  runStitch: () => void;
  autoStitch: () => Promise<void>;
  inventProduct: () => Promise<void>;
  generateDesign: (surfaceOverride?: SurfaceMode) => Promise<void>;
  refineDesign: (instruction: string) => Promise<void>;
  setDesignPreset: (presetId: DesignPresetId) => Promise<void>;
  selectHtmlVersion: (index: number) => void;
  importReposFromSheet: (slugs: string[], webUrls?: ExternalContextUrl[]) => Promise<void>;
  addExternalContextUrls: (urls: ExternalContextUrl[]) => void;
  clearExternalContextUrls: () => void;
  openInspector: (repoId: string) => void;
  closeInspector: () => void;
  openExportModal: () => void;
  closeExportModal: () => void;
  openGitHubModal: () => void;
  closeGitHubModal: () => void;
  openImportSheetModal: () => void;
  closeImportSheetModal: () => void;
  openGeminiModal: () => void;
  closeGeminiModal: () => void;
  saveGeminiApiKey: (key: string | null) => void;
  connectGitHubToken: (token: string) => Promise<void>;
  disconnectGitHub: () => void;
  hydrateGitHubSession: () => Promise<void>;
  setViewMode: (mode: ViewMode) => void;
  setPreviewMode: (mode: PreviewMode) => void;
  setSurfaceMode: (mode: SurfaceMode) => void;
  setPreviewDevice: (device: PreviewDevice) => void;
  setRepoLibraryTab: (tab: RepoLibraryTab) => void;
  setRepoSearchQuery: (query: string) => void;
  toggleConsole: () => void;
  setAllowRemix: (allow: boolean) => void;
  refreshPreview: () => void;
  appendLog: (type: ConsoleLogEntry['type'], message: string) => void;
  bootWebContainer: () => Promise<void>;
}

const DEFAULT_WORKSPACE_REPOS: RepoItem[] = [
  PRESET_REPOS['shadcn/ui'],
  PRESET_REPOS['vercel/ai-chatbot'],
  PRESET_REPOS['tldraw/tldraw'],
];

const DEFAULT_LIBRARY_REPOS: RepoItem[] = [
  PRESET_REPOS['shadcn/ui'],
  PRESET_REPOS['vercel/ai-chatbot'],
  PRESET_REPOS['tldraw/tldraw'],
  PRESET_REPOS['vuejs/core'],
];

function computeDefaultPositions(repos: RepoItem[]): Record<string, { x: number; y: number }> {
  const positions: Record<string, { x: number; y: number }> = {};
  const spacingY = 128;
  const totalHeight = Math.max(0, (repos.length - 1) * spacingY);
  const startY = 40;

  repos.forEach((repo, index) => {
    positions[repo.id] = {
      x: 24,
      y: startY + index * spacingY,
    };
  });

  positions['stitched-frontend'] = {
    x: 410,
    y: startY + Math.max(100, totalHeight / 2 - 12),
  };

  return positions;
}

function nowTime(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

const INITIAL_BLUEPRINT: ProductBlueprint = {
  ...buildLocalBlueprint(
    'My AI Workspace Stitch',
    DEFAULT_WORKSPACE_REPOS.map((r) => ({
      slug: r.slug,
      description: r.description,
      topics: r.topics ?? [],
      readmeExcerpt: '',
      selectedComponents: r.components.filter((c) => c.selected).map((c) => c.name),
      framework: r.framework,
    }))
  ),
  fourZoneArchitecture: buildFourZoneArchitecture(DEFAULT_WORKSPACE_REPOS),
  combinedDossierSummary: buildCombinedArchitectureDossierSummary(DEFAULT_WORKSPACE_REPOS),
};

function buildInitialHtmlVersions(
  blueprint: ProductBlueprint,
  repos: RepoItem[],
  presetId: DesignPresetId
): Record<SurfaceMode, StitchHtmlVersion[]> {
  const ts = nowTime();
  return {
    landing: [
      {
        id: `v1-landing-${Date.now()}`,
        versionLabel: 'v1',
        html: buildLocalStitchHtml({ blueprint, repos, surface: 'landing', presetId }),
        prompt: 'Initial synthesized landing page',
        presetId,
        source: 'local',
        timestamp: ts,
      },
    ],
    dashboard: [
      {
        id: `v1-dashboard-${Date.now()}`,
        versionLabel: 'v1',
        html: buildLocalStitchHtml({ blueprint, repos, surface: 'dashboard', presetId }),
        prompt: 'Initial synthesized dashboard',
        presetId,
        source: 'local',
        timestamp: ts,
      },
    ],
    mobile: [
      {
        id: `v1-mobile-${Date.now()}`,
        versionLabel: 'v1',
        html: buildLocalStitchHtml({ blueprint, repos, surface: 'mobile', presetId }),
        prompt: 'Initial synthesized mobile app',
        presetId,
        source: 'local',
        timestamp: ts,
      },
    ],
  };
}

let sessionHydrated = false;

export const useStitchStore = create<StitchState>((set, get) => ({
  projectTitle: 'My AI Workspace Stitch',
  landingRepos: ['shadcn/ui', 'open-webui', 'excalidraw'],
  workspaceRepos: DEFAULT_WORKSPACE_REPOS,
  libraryRepos: DEFAULT_LIBRARY_REPOS,
  privateRepos: [],
  connections: DEFAULT_WORKSPACE_REPOS.map((repo) => ({
    id: `edge-${repo.id}-to-master`,
    source: repo.id,
    target: 'stitched-frontend',
    accent: repo.accent,
  })),
  nodePositions: computeDefaultPositions(DEFAULT_WORKSPACE_REPOS),
  inspectedRepoId: null,
  isExportModalOpen: false,
  isGitHubModalOpen: false,
  isImportSheetModalOpen: false,
  isGeminiModalOpen: false,
  githubToken: getStoredGitHubToken(),
  githubUser: null,
  geminiApiKey: getStoredGeminiKey(),
  viewMode: 'split',
  previewMode: 'stitch',
  surfaceMode: 'dashboard',
  previewDevice: 'desktop',
  designPresetId: 'auto',
  htmlVersions: buildInitialHtmlVersions(INITIAL_BLUEPRINT, DEFAULT_WORKSPACE_REPOS, 'auto'),
  activeHtmlVersionIndex: { landing: 0, dashboard: 0, mobile: 0 },
  isGeneratingDesign: false,
  productBlueprint: INITIAL_BLUEPRINT,
  externalContextUrls: [],
  swarmSteps: [],
  isSynthesizing: false,
  repoLibraryTab: 'public',
  repoSearchQuery: '',
  consoleLogs: [
    {
      id: 'init-1',
      timestamp: nowTime(),
      type: 'success',
      message: '✓ Mounted shadcn/ui, vercel/ai-chatbot, tldraw/tldraw',
    },
    {
      id: 'init-2',
      timestamp: nowTime(),
      type: 'info',
      message: '[webcontainer] Ready — click Run Stitch to boot live Vite sandbox',
    },
  ],
  isConsoleOpen: true,
  webContainerStatus: 'ready',
  webContainerPhase: 'idle',
  webContainerUrl: null,
  webContainerError: null,
  allowRemix: true,
  previewRefreshKey: 1,
  hmrLatencyMs: 38,
  lastStitchActionAt: Date.now(),

  setProjectTitle: (title) => set({ projectTitle: title }),

  setLandingRepos: (repos) => set({ landingRepos: repos }),

  addLandingRepo: (input) => {
    const parsed = parseGitHubRepoUrl(input);
    const cleaned = parsed
      ? parsed.displaySlug
      : input
          .trim()
          .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
          .replace(/\/+$/, '');
    if (!cleaned) return;
    set((state) => {
      if (state.landingRepos.includes(cleaned)) return state;
      return { landingRepos: [...state.landingRepos, cleaned] };
    });
  },

  removeLandingRepo: (slug) =>
    set((state) => ({
      landingRepos: state.landingRepos.filter((item) => item !== slug),
    })),

  launchWorkspaceWithRepos: async (slugs, webUrls = []) => {
    const cleanSlugs =
      slugs.length > 0 ? slugs : ['shadcn/ui', 'vercel/ai-chatbot', 'tldraw/tldraw'];
    const initialRepos: RepoItem[] = cleanSlugs.map((slug, idx) => {
      const accent: RepoAccent = idx % 2 === 0 ? 'primary' : 'secondary';
      const preset = PRESET_REPOS[slug];
      if (preset) {
        return { ...preset, accent };
      }
      return createPlaceholderRepo(slug, accent);
    });

    const connections: CanvasConnection[] = initialRepos.map((repo) => ({
      id: `edge-${repo.id}-to-master`,
      source: repo.id,
      target: 'stitched-frontend',
      accent: repo.accent,
    }));

    set((state) => {
      const nextBlueprint: ProductBlueprint = {
        ...buildLocalBlueprint(
          state.projectTitle,
          initialRepos.map((r) => ({
            slug: r.slug,
            description: r.description,
            topics: r.topics ?? [],
            readmeExcerpt: '',
            selectedComponents: r.components.filter((c) => c.selected).map((c) => c.name),
            framework: r.framework,
          }))
        ),
        fourZoneArchitecture: buildFourZoneArchitecture(initialRepos, webUrls),
        combinedDossierSummary: buildCombinedArchitectureDossierSummary(initialRepos, webUrls),
      };
      return {
        workspaceRepos: initialRepos,
        libraryRepos: [
          ...initialRepos,
          ...state.libraryRepos.filter((r) => !initialRepos.some((ir) => ir.id === r.id)),
        ],
        connections,
        nodePositions: computeDefaultPositions(initialRepos),
        inspectedRepoId: null,
        isExportModalOpen: false,
        externalContextUrls: webUrls,
        productBlueprint: nextBlueprint,
        htmlVersions: buildInitialHtmlVersions(nextBlueprint, initialRepos, state.designPresetId),
        activeHtmlVersionIndex: { landing: 0, dashboard: 0, mobile: 0 },
        consoleLogs: [
          {
            id: `launch-${Date.now()}`,
            timestamp: nowTime(),
            type: 'success',
            message: `✓ Linked ${initialRepos.map((r) => r.slug).join(', ')}`,
          },
          {
            id: `launch-ready-${Date.now()}`,
            timestamp: nowTime(),
            type: 'info',
            message: '[stitch-ui] AI Stitch Design ready — click Auto-Stitch UI or Run Stitch',
          },
        ],
      };
    });

    const token = get().githubToken;
    const toFetch = initialRepos.filter((r) => r.fetchStatus === 'loading');
    await Promise.all(
      toFetch.map(async (placeholder) => {
        try {
          const liveRepo = await fetchGitHubRepo(placeholder.slug, {
            accent: placeholder.accent,
            existing: placeholder,
            token,
          });
          set((state) => ({
            workspaceRepos: state.workspaceRepos.map((r) =>
              r.id === placeholder.id ? { ...liveRepo, id: placeholder.id } : r
            ),
            libraryRepos: state.libraryRepos.map((r) =>
              r.id === placeholder.id ? { ...liveRepo, id: placeholder.id } : r
            ),
          }));
          get().appendLog(
            'success',
            `✓ Fetched ${liveRepo.owner}/${liveRepo.repo} (${liveRepo.components.length} components detected)`
          );
        } catch (err) {
          const message = err instanceof Error ? err.message : 'GitHub fetch failed';
          const rateLimited = /rate limit|403|429/i.test(message);
          set((state) => ({
            workspaceRepos: state.workspaceRepos.map((r) =>
              r.id === placeholder.id
                ? {
                    ...r,
                    fetchStatus: 'error',
                    fetchError: message,
                    description: message,
                    isRateLimited: rateLimited,
                    statusNotice: rateLimited
                      ? 'Rate limited — Connect GitHub'
                      : 'No UI components found',
                    components: [],
                  }
                : r
            ),
            libraryRepos: state.libraryRepos.map((r) =>
              r.id === placeholder.id
                ? {
                    ...r,
                    fetchStatus: 'error',
                    fetchError: message,
                    isRateLimited: rateLimited,
                    statusNotice: rateLimited
                      ? 'Rate limited — Connect GitHub'
                      : 'No UI components found',
                    components: [],
                  }
                : r
            ),
          }));
          get().appendLog('warning', `! ${message}`);
        }
      })
    );
  },

  addRepoToCanvas: async (input) => {
    const trimmed = input.trim();
    if (!trimmed) return;

    const existingPrivate = get().privateRepos.find(
      (r) => r.id === trimmed || r.slug === trimmed
    );
    const existingPreset = PRESET_REPOS[trimmed];
    const parsed = parseGitHubRepoUrl(trimmed);
    const id = existingPrivate?.id ?? existingPreset?.id ?? parsed?.displaySlug ?? trimmed;

    const alreadyOnCanvas = get().workspaceRepos.some((r) => r.id === id);
    if (alreadyOnCanvas) {
      get().appendLog('info', `[canvas] ${id} is already linked on the canvas`);
      return;
    }

    const nextAccent: RepoAccent = get().workspaceRepos.length % 2 === 0 ? 'primary' : 'secondary';
    const seedRepo: RepoItem = existingPrivate
      ? { ...existingPrivate, accent: nextAccent }
      : existingPreset
        ? { ...existingPreset, accent: nextAccent }
        : createPlaceholderRepo(trimmed, nextAccent);

    set((state) => {
      const updatedRepos = [...state.workspaceRepos, seedRepo];
      const nextPos = {
        ...state.nodePositions,
        [seedRepo.id]: {
          x: 24,
          y: 40 + (updatedRepos.length - 1) * 128,
        },
      };
      return {
        workspaceRepos: updatedRepos,
        libraryRepos: state.libraryRepos.some((r) => r.id === seedRepo.id)
          ? state.libraryRepos
          : [seedRepo, ...state.libraryRepos],
        connections: [
          ...state.connections,
          {
            id: `edge-${seedRepo.id}-to-master`,
            source: seedRepo.id,
            target: 'stitched-frontend',
            accent: seedRepo.accent,
          },
        ],
        nodePositions: nextPos,
        hmrLatencyMs: 32 + Math.floor(Math.random() * 18),
      };
    });

    get().appendLog('info', `[github] Inspecting ${seedRepo.owner}/${seedRepo.repo}...`);

    try {
      const liveRepo = await fetchGitHubRepo(trimmed, {
        accent: nextAccent,
        existing: seedRepo,
        token: get().githubToken,
      });

      set((state) => ({
        workspaceRepos: state.workspaceRepos.map((r) =>
          r.id === seedRepo.id ? { ...liveRepo, id: seedRepo.id } : r
        ),
        libraryRepos: state.libraryRepos.map((r) =>
          r.id === seedRepo.id ? { ...liveRepo, id: seedRepo.id } : r
        ),
      }));

      get().appendLog(
        'success',
        `✓ Linked ${liveRepo.slug} · ${liveRepo.components.length} components from ${liveRepo.selectedBranch}`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'GitHub fetch failed';
      const rateLimited = /rate limit|403|429/i.test(message);
      if (!existingPreset && !existingPrivate) {
        set((state) => ({
          workspaceRepos: state.workspaceRepos.map((r) =>
            r.id === seedRepo.id
              ? {
                  ...r,
                  fetchStatus: 'error',
                  fetchError: message,
                  description: message,
                  isRateLimited: rateLimited,
                  statusNotice: rateLimited
                    ? 'Rate limited — Connect GitHub'
                    : 'No UI components found',
                  components: [],
                }
              : r
          ),
          libraryRepos: state.libraryRepos.map((r) =>
            r.id === seedRepo.id
              ? {
                  ...r,
                  fetchStatus: 'error',
                  fetchError: message,
                  isRateLimited: rateLimited,
                  statusNotice: rateLimited
                    ? 'Rate limited — Connect GitHub'
                    : 'No UI components found',
                  components: [],
                }
              : r
          ),
        }));
      }
      get().appendLog('warning', `! ${message}`);
    }
  },

  removeRepoFromCanvas: (repoId) =>
    set((state) => ({
      workspaceRepos: state.workspaceRepos.filter((r) => r.id !== repoId),
      connections: state.connections.filter((c) => c.source !== repoId),
      inspectedRepoId: state.inspectedRepoId === repoId ? null : state.inspectedRepoId,
      consoleLogs: [
        ...state.consoleLogs,
        {
          id: `rm-${Date.now()}`,
          timestamp: nowTime(),
          type: 'info',
          message: `[hmr] Unlinked ${repoId} from stitched-frontend`,
        },
      ],
    })),

  clearCanvasRepos: () => {
    set((state) => ({
      workspaceRepos: [],
      connections: [],
      inspectedRepoId: null,
      nodePositions: {
        'stitched-frontend': state.nodePositions['stitched-frontend'] ?? { x: 410, y: 156 },
      },
    }));
    get().appendLog('info', '[canvas] Cleared all repositories from canvas');
  },

  removeInvalidCanvasRepos: () => {
    const isInvalid = (r: RepoItem) =>
      r.fetchStatus === 'error' ||
      (r.fetchStatus === 'live' && r.components.filter((c) => !c.isPlaceholder).length === 0);

    const state = get();
    const invalidIds = new Set(state.workspaceRepos.filter(isInvalid).map((r) => r.id));
    const remaining = state.workspaceRepos.filter((r) => !invalidIds.has(r.id));

    set((prev) => ({
      workspaceRepos: remaining,
      libraryRepos: prev.libraryRepos.filter((r) => !invalidIds.has(r.id) && !isInvalid(r)),
      connections: prev.connections.filter((c) => !invalidIds.has(c.source)),
      inspectedRepoId:
        prev.inspectedRepoId && invalidIds.has(prev.inspectedRepoId)
          ? null
          : prev.inspectedRepoId,
      nodePositions: computeDefaultPositions(remaining),
    }));

    get().appendLog(
      'info',
      invalidIds.size > 0
        ? `✓ Removed ${invalidIds.size} invalid/empty ${invalidIds.size === 1 ? 'node' : 'nodes'} from canvas`
        : '[canvas] No invalid or empty nodes found'
    );
  },

  toggleComponentSelection: (repoId, componentId) => {
    let toggledName = '';
    let isSelected = false;

    set((state) => ({
      workspaceRepos: state.workspaceRepos.map((repo) => {
        if (repo.id !== repoId) return repo;
        return {
          ...repo,
          components: repo.components.map((comp) => {
            if (comp.id !== componentId) return comp;
            toggledName = comp.name;
            isSelected = !comp.selected;
            return { ...comp, selected: !comp.selected };
          }),
        };
      }),
      hmrLatencyMs: 28 + Math.floor(Math.random() * 20),
    }));

    if (toggledName) {
      get().appendLog(
        'info',
        `[hmr] ${isSelected ? 'Enabled' : 'Disabled'} ${repoId}#${toggledName} in stitched-frontend.tsx`
      );
    }
  },

  setRepoBranch: async (repoId, branch) => {
    const target = get().workspaceRepos.find((r) => r.id === repoId);
    if (!target) return;

    set((state) => ({
      workspaceRepos: state.workspaceRepos.map((r) =>
        r.id === repoId ? { ...r, selectedBranch: branch, versionLabel: branch } : r
      ),
    }));

    get().appendLog('info', `[git] Switched ${target.slug} to branch "${branch}"`);

    try {
      const updated = await fetchGitHubRepo(target.slug, {
        branchOverride: branch,
        accent: target.accent,
        existing: target,
        token: get().githubToken,
      });
      set((state) => ({
        workspaceRepos: state.workspaceRepos.map((r) =>
          r.id === repoId ? { ...updated, id: repoId } : r
        ),
      }));
      get().appendLog(
        'success',
        `✓ Synced ${updated.components.length} components from ${target.slug}@${branch}`
      );
    } catch {
      // Keep local branch switch if GitHub API is rate-limited
    }
  },

  refreshRepoFromGitHub: async (repoId) => {
    const target = get().workspaceRepos.find((r) => r.id === repoId);
    if (!target) return;
    try {
      const updated = await fetchGitHubRepo(target.slug, {
        branchOverride: target.selectedBranch,
        accent: target.accent,
        existing: target,
        token: get().githubToken,
      });
      set((state) => ({
        workspaceRepos: state.workspaceRepos.map((r) =>
          r.id === repoId ? { ...updated, id: repoId } : r
        ),
      }));
      get().appendLog(
        'success',
        `✓ Refreshed ${updated.slug} (${updated.starsFormatted} ★ · ${updated.components.length} components)`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to refresh repository';
      const rateLimited = /rate limit|403|429/i.test(msg);
      if (target.fetchStatus !== 'preset') {
        set((state) => ({
          workspaceRepos: state.workspaceRepos.map((r) =>
            r.id === repoId
              ? {
                  ...r,
                  fetchStatus: 'error',
                  fetchError: msg,
                  isRateLimited: rateLimited,
                  statusNotice: rateLimited
                    ? 'Rate limited — Connect GitHub'
                    : r.components.length === 0
                      ? 'No UI components found'
                      : undefined,
                }
              : r
          ),
        }));
      }
      get().appendLog('warning', `! ${msg}`);
    }
  },

  updateRepoSettings: (repoId, updates) =>
    set((state) => ({
      workspaceRepos: state.workspaceRepos.map((r) =>
        r.id === repoId ? { ...r, ...updates } : r
      ),
    })),

  updateNodePosition: (nodeId, position) =>
    set((state) => ({
      nodePositions: {
        ...state.nodePositions,
        [nodeId]: position,
      },
    })),

  connectRepoToMaster: (sourceRepoId) =>
    set((state) => {
      if (state.connections.some((c) => c.source === sourceRepoId && c.target === 'stitched-frontend')) {
        return state;
      }
      const repo = state.workspaceRepos.find((r) => r.id === sourceRepoId);
      return {
        connections: [
          ...state.connections,
          {
            id: `edge-${sourceRepoId}-to-master`,
            source: sourceRepoId,
            target: 'stitched-frontend',
            accent: repo?.accent ?? 'primary',
          },
        ],
      };
    }),

  removeConnection: (connectionId) =>
    set((state) => ({
      connections: state.connections.filter((c) => c.id !== connectionId),
    })),

  autoLayout: () => {
    const repos = get().workspaceRepos;
    set({
      nodePositions: computeDefaultPositions(repos),
    });
    get().appendLog('info', '[canvas] Auto-layout aligned nodes and Bezier wires');
  },

  runStitch: () => {
    const state = get();
    const connectedIds = new Set(state.connections.map((c) => c.source));
    const connectedRepos = state.workspaceRepos.filter((r) => connectedIds.has(r.id));
    const reposToStitch = connectedRepos.length > 0 ? connectedRepos : state.workspaceRepos;

    set({
      isConsoleOpen: true,
      previewMode: 'webcontainer',
      webContainerError: null,
      webContainerStatus: 'booting',
      lastStitchActionAt: Date.now(),
      previewRefreshKey: state.previewRefreshKey + 1,
    });

    void stitchAndRunInWebContainer({
      projectTitle: state.projectTitle,
      repos: reposToStitch,
      blueprint: state.productBlueprint,
      token: state.githubToken,
      onLog: (level, message) => get().appendLog(level, message),
      onPhase: (phase) =>
        set({
          webContainerPhase: phase,
          webContainerStatus:
            phase === 'error' ? 'error' : phase === 'ready' ? 'ready' : 'booting',
        }),
      onServerReady: (url) =>
        set({
          webContainerUrl: url,
          webContainerStatus: 'ready',
          webContainerPhase: 'ready',
        }),
    }).catch((err) => {
      const msg = err instanceof Error ? err.message : 'WebContainer execution failed';
      set({
        webContainerPhase: 'error',
        webContainerStatus: 'error',
        webContainerError: msg,
      });
      get().appendLog('error', `✗ ${msg}`);
    });
  },

  inventProduct: async () => {
    const state = get();
    const connectedIds = new Set(state.connections.map((c) => c.source));
    const connectedRepos = state.workspaceRepos.filter((r) => connectedIds.has(r.id));
    const targetRepos = connectedRepos.length > 0 ? connectedRepos : state.workspaceRepos;

    set({ isSynthesizing: true, swarmSteps: [] });
    get().appendLog(
      'info',
      `[swarm] Starting Scout → Architect → Inventor → Tom/Jerry Retaker (${state.geminiApiKey ? 'Gemini 2.5 Flash' : 'local engine'})...`
    );

    try {
      const blueprint = await synthesizeProductBlueprint({
        projectTitle: state.projectTitle,
        repos: targetRepos,
        designPresetId: state.designPresetId,
        githubToken: state.githubToken,
        geminiApiKey: state.geminiApiKey,
        externalContextUrls: state.externalContextUrls,
        onSwarmStep: (entry) => {
          set((prev) => ({ swarmSteps: [...prev.swarmSteps, entry] }));
          get().appendLog(
            entry.status === 'retake' ? 'warning' : 'info',
            `[${entry.agentName}] ${entry.summary}`
          );
        },
      });
      set((prev) => ({
        productBlueprint: blueprint,
        swarmSteps: blueprint.swarmLog ?? prev.swarmSteps,
        isSynthesizing: false,
        htmlVersions: buildInitialHtmlVersions(blueprint, targetRepos, prev.designPresetId),
        activeHtmlVersionIndex: { landing: 0, dashboard: 0, mobile: 0 },
        previewRefreshKey: prev.previewRefreshKey + 1,
      }));
      get().appendLog(
        'success',
        `✓ Invented "${blueprint.productName}" (${blueprint.synthesizedBy === 'gemini' ? 'Gemini 2.5 Flash' : 'Local Synthesizer'}${blueprint.retakeCount ? ` · ${blueprint.retakeCount} retakes` : ''})`
      );
    } catch (err) {
      set({ isSynthesizing: false });
      const msg = err instanceof Error ? err.message : 'Synthesis failed';
      get().appendLog('warning', `! ${msg}`);
    }
  },

  generateDesign: async (surfaceOverride) => {
    const state = get();
    const targetSurface = surfaceOverride ?? state.surfaceMode;
    const connectedIds = new Set(state.connections.map((c) => c.source));
    const connectedRepos = state.workspaceRepos.filter((r) => connectedIds.has(r.id));
    const targetRepos = connectedRepos.length > 0 ? connectedRepos : state.workspaceRepos;

    set({ isGeneratingDesign: true, previewMode: 'stitch' });
    get().appendLog(
      'info',
      `[stitch-ui] Generating bespoke ${targetSurface} UI (${state.designPresetId} preset · ${state.geminiApiKey ? 'Gemini 2.5 Flash' : 'local generator'})...`
    );

    try {
      const result = await generateStitchHtml({
        blueprint: state.productBlueprint,
        repos: targetRepos,
        surface: targetSurface,
        presetId: state.designPresetId,
        geminiApiKey: state.geminiApiKey,
        externalContextUrls: state.externalContextUrls,
      });

      set((prev) => {
        const list = prev.htmlVersions[targetSurface] ?? [];
        const nextVersionNum = list.length + 1;
        const newEntry: StitchHtmlVersion = {
          id: `v${nextVersionNum}-${targetSurface}-${Date.now()}`,
          versionLabel: `v${nextVersionNum}`,
          html: result.html,
          prompt: `Generated ${targetSurface} (${prev.designPresetId})`,
          presetId: prev.designPresetId,
          source: result.source,
          retakeCount: result.retakeCount ?? 0,
          retakeNotes: result.retakeNotes ?? [],
          timestamp: nowTime(),
        };
        const updatedList = [...list, newEntry];
        return {
          isGeneratingDesign: false,
          htmlVersions: {
            ...prev.htmlVersions,
            [targetSurface]: updatedList,
          },
          activeHtmlVersionIndex: {
            ...prev.activeHtmlVersionIndex,
            [targetSurface]: updatedList.length - 1,
          },
        };
      });

      get().appendLog(
        'success',
        `✓ Rendered ${targetSurface} design (${result.source === 'gemini' ? 'Gemini 2.5 Flash' : 'Local Engine'}${result.retakeCount ? ` · ${result.retakeCount} Tom/Jerry retakes` : ''})`
      );
    } catch (err) {
      set({ isGeneratingDesign: false });
      const msg = err instanceof Error ? err.message : 'Design generation failed';
      get().appendLog('warning', `! ${msg}`);
    }
  },

  refineDesign: async (instruction) => {
    const trimmed = instruction.trim();
    if (!trimmed) return;
    const state = get();
    const surface = state.surfaceMode;
    const versions = state.htmlVersions[surface] ?? [];
    const activeIdx = state.activeHtmlVersionIndex[surface] ?? versions.length - 1;
    const currentHtml =
      versions[activeIdx]?.html ??
      buildLocalStitchHtml({
        blueprint: state.productBlueprint,
        repos: state.workspaceRepos,
        surface,
        presetId: state.designPresetId,
      });

    const connectedIds = new Set(state.connections.map((c) => c.source));
    const connectedRepos = state.workspaceRepos.filter((r) => connectedIds.has(r.id));
    const targetRepos = connectedRepos.length > 0 ? connectedRepos : state.workspaceRepos;

    set({ isGeneratingDesign: true, previewMode: 'stitch' });
    get().appendLog('info', `[refine] Applying "${trimmed}" to ${surface} UI...`);

    try {
      const result = await refineStitchHtml({
        currentHtml,
        instruction: trimmed,
        surface,
        presetId: state.designPresetId,
        blueprint: state.productBlueprint,
        repos: targetRepos,
        geminiApiKey: state.geminiApiKey,
      });

      set((prev) => {
        const list = prev.htmlVersions[surface] ?? [];
        const nextVersionNum = list.length + 1;
        const newEntry: StitchHtmlVersion = {
          id: `v${nextVersionNum}-${surface}-${Date.now()}`,
          versionLabel: `v${nextVersionNum}`,
          html: result.html,
          prompt: trimmed,
          presetId: prev.designPresetId,
          source: result.source,
          timestamp: nowTime(),
        };
        const updatedList = [...list, newEntry];
        return {
          isGeneratingDesign: false,
          htmlVersions: {
            ...prev.htmlVersions,
            [surface]: updatedList,
          },
          activeHtmlVersionIndex: {
            ...prev.activeHtmlVersionIndex,
            [surface]: updatedList.length - 1,
          },
        };
      });

      get().appendLog('success', `✓ Refined ${surface} UI → saved new version`);
    } catch (err) {
      set({ isGeneratingDesign: false });
      const msg = err instanceof Error ? err.message : 'Refinement failed';
      get().appendLog('warning', `! ${msg}`);
    }
  },

  setDesignPreset: async (presetId) => {
    const state = get();
    set({
      designPresetId: presetId,
      htmlVersions: buildInitialHtmlVersions(state.productBlueprint, state.workspaceRepos, presetId),
      activeHtmlVersionIndex: { landing: 0, dashboard: 0, mobile: 0 },
    });
    await get().generateDesign();
  },

  selectHtmlVersion: (index) =>
    set((state) => {
      const surface = state.surfaceMode;
      const list = state.htmlVersions[surface] ?? [];
      if (index < 0 || index >= list.length) return state;
      return {
        activeHtmlVersionIndex: {
          ...state.activeHtmlVersionIndex,
          [surface]: index,
        },
      };
    }),

  autoStitch: async () => {
    const repos = get().workspaceRepos;
    set((state) => ({
      connections: repos.map((repo) => ({
        id: `edge-${repo.id}-to-master`,
        source: repo.id,
        target: 'stitched-frontend',
        accent: repo.accent,
      })),
      workspaceRepos: state.workspaceRepos.map((repo) => ({
        ...repo,
        components: repo.components.map((comp, idx) =>
          idx === 0 ? { ...comp, selected: true } : comp
        ),
      })),
    }));
    await get().inventProduct();
    await get().generateDesign();
  },

  addExternalContextUrls: (urls) =>
    set((state) => {
      if (urls.length === 0) return state;
      const seen = new Set(state.externalContextUrls.map((u) => u.url.toLowerCase()));
      const merged = [...state.externalContextUrls];
      for (const item of urls) {
        const key = item.url.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          merged.push(item);
        }
      }
      return { externalContextUrls: merged };
    }),

  clearExternalContextUrls: () => set({ externalContextUrls: [] }),

  importReposFromSheet: async (slugs, webUrls = []) => {
    const cleanSlugs = slugs.slice(0, 12);
    if (webUrls.length > 0) {
      get().addExternalContextUrls(webUrls);
      get().appendLog(
        'info',
        `[url-bridge] Bridged ${webUrls.length} external web/OpenAPI/spec URL(s) into product context.`
      );
    }
    if (cleanSlugs.length > 0) {
      get().appendLog('info', `[sheet] Importing ${cleanSlugs.length} repositories into canvas...`);
      for (const slug of cleanSlugs) {
        await get().addRepoToCanvas(slug);
      }
    }
    await get().inventProduct();
  },

  openInspector: (repoId) => {
    set({ inspectedRepoId: repoId });
    const repo = get().workspaceRepos.find((r) => r.id === repoId);
    if (repo && repo.fetchStatus === 'preset') {
      void get().refreshRepoFromGitHub(repoId);
    }
  },

  closeInspector: () => set({ inspectedRepoId: null }),
  openExportModal: () => set({ isExportModalOpen: true }),
  closeExportModal: () => set({ isExportModalOpen: false }),
  openGitHubModal: () => set({ isGitHubModalOpen: true }),
  closeGitHubModal: () => set({ isGitHubModalOpen: false }),
  openImportSheetModal: () => set({ isImportSheetModalOpen: true }),
  closeImportSheetModal: () => set({ isImportSheetModalOpen: false }),
  openGeminiModal: () => set({ isGeminiModalOpen: true }),
  closeGeminiModal: () => set({ isGeminiModalOpen: false }),
  saveGeminiApiKey: (key) => {
    setStoredGeminiKey(key);
    set({ geminiApiKey: key });
    get().appendLog(
      'info',
      key ? '[ai] Saved Gemini 2.5 Flash API key' : '[ai] Cleared Gemini API key (using local synthesizer)'
    );
  },

  connectGitHubToken: async (token) => {
    const user = await validateGitHubToken(token);
    setStoredGitHubToken(token);
    set({ githubToken: token.trim(), githubUser: user });
    get().appendLog(
      'success',
      `✓ Connected GitHub as @${user.login} (${user.rateLimitRemaining ?? '5000'} API req remaining)`
    );
    try {
      const privates = await fetchUserPrivateRepos(token.trim());
      set({ privateRepos: privates });
      get().appendLog('info', `[github] Indexed ${privates.length} private repositories`);
    } catch {
      // Token may only have public_repo scope; keep connected cleanly
    }
  },

  disconnectGitHub: () => {
    setStoredGitHubToken(null);
    set({
      githubToken: null,
      githubUser: null,
      privateRepos: [],
    });
    get().appendLog('info', '[github] Disconnected Personal Access Token');
  },

  hydrateGitHubSession: async () => {
    if (sessionHydrated) return;
    sessionHydrated = true;
    const token = get().githubToken;
    if (!token) return;
    try {
      const user = await validateGitHubToken(token);
      set({ githubUser: user });
      const privates = await fetchUserPrivateRepos(token);
      set({ privateRepos: privates });
    } catch {
      // Stale token; clear silently
      setStoredGitHubToken(null);
      set({ githubToken: null, githubUser: null });
    }
  },

  setViewMode: (viewMode) => set({ viewMode }),
  setPreviewMode: (previewMode) => set({ previewMode }),
  setSurfaceMode: (surfaceMode) => {
    const state = get();
    const existing = state.htmlVersions[surfaceMode] ?? [];
    const activeIdx = state.activeHtmlVersionIndex[surfaceMode] ?? 0;
    const currentVer = existing[activeIdx];

    if (existing.length === 0 || (currentVer && currentVer.presetId !== state.designPresetId)) {
      const generated = buildLocalStitchHtml({
        blueprint: state.productBlueprint,
        repos: state.workspaceRepos,
        surface: surfaceMode,
        presetId: state.designPresetId,
      });
      set((prev) => ({
        surfaceMode,
        htmlVersions: {
          ...prev.htmlVersions,
          [surfaceMode]: [
            ...existing,
            {
              id: `v${existing.length + 1}-${surfaceMode}-${Date.now()}`,
              versionLabel: `v${existing.length + 1}`,
              html: generated,
              prompt: `Rendered ${surfaceMode} (${prev.designPresetId})`,
              presetId: prev.designPresetId,
              source: 'local',
              timestamp: nowTime(),
            },
          ],
        },
        activeHtmlVersionIndex: {
          ...prev.activeHtmlVersionIndex,
          [surfaceMode]: existing.length,
        },
      }));
    } else {
      set({ surfaceMode });
    }
  },
  setPreviewDevice: (previewDevice) => set({ previewDevice }),
  setRepoLibraryTab: (repoLibraryTab) => set({ repoLibraryTab }),
  setRepoSearchQuery: (repoSearchQuery) => set({ repoSearchQuery }),
  toggleConsole: () => set((state) => ({ isConsoleOpen: !state.isConsoleOpen })),
  setAllowRemix: (allowRemix) => set({ allowRemix }),
  refreshPreview: () => set((state) => ({ previewRefreshKey: state.previewRefreshKey + 1 })),

  appendLog: (type, message) =>
    set((state) => ({
      consoleLogs: [
        ...state.consoleLogs.slice(-49),
        {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowTime(),
          type,
          message,
        },
      ],
    })),

  bootWebContainer: async () => {
    try {
      set({ webContainerStatus: 'booting', webContainerPhase: 'booting' });
      await bootWebContainerSingleton(
        (level, msg) => get().appendLog(level, msg),
        (phase) => set({ webContainerPhase: phase })
      );
      set({
        webContainerStatus: 'ready',
        webContainerPhase: get().webContainerUrl ? 'ready' : 'idle',
        webContainerError: null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WebContainer failed to boot';
      set({
        webContainerStatus: 'error',
        webContainerPhase: 'error',
        webContainerError: msg,
      });
      get().appendLog('warning', `! ${msg}`);
    }
  },
}));
