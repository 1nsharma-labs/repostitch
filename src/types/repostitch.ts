export type RepoAccent = 'primary' | 'secondary';

export type FrameworkType =
  | 'React'
  | 'Next.js'
  | 'Vue'
  | 'Svelte'
  | 'Astro'
  | 'Vanilla JS'
  | 'Python'
  | 'Rust'
  | 'Go'
  | 'MCP'
  | 'TypeScript';

export type ArchitectureLayer =
  | 'UI / Edge'
  | 'API & Routing'
  | 'AI Agents'
  | 'Tools / MCP'
  | 'Data & Infra';

export type ModuleKind = 'ui' | 'api' | 'agent' | 'tool' | 'theme';

export interface RepoComponent {
  id: string;
  name: string;
  filePath: string;
  sizeKb: number;
  selected: boolean;
  category: ModuleKind;
  badgeText?: string;
  isPlaceholder?: boolean;
  propsContract: Record<string, string>;
}

export interface RepoItem {
  id: string;
  slug: string;
  owner: string;
  repo: string;
  url: string;
  stars: number;
  starsFormatted: string;
  defaultBranch: string;
  branches: string[];
  selectedBranch: string;
  versionLabel: string;
  framework: FrameworkType;
  architectureLayer: ArchitectureLayer;
  detectedStacks: string[];
  readmeSummary?: string;
  accent: RepoAccent;
  isPublic: boolean;
  description: string;
  topics?: string[];
  components: RepoComponent[];
  mockDataMode: boolean;
  inheritTailwindTokens: boolean;
  overrideDarkTheme: boolean;
  fetchStatus: 'preset' | 'loading' | 'live' | 'error';
  fetchError?: string;
  statusNotice?: string;
  isRateLimited?: boolean;
  fileTreeCount?: number;
}

export interface GitHubUser {
  login: string;
  name: string | null;
  avatarUrl: string;
  rateLimitRemaining?: number;
}

export interface ConsoleLogEntry {
  id: string;
  timestamp: string;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

export interface RepoRoleMapping {
  slug: string;
  role: string;
  contribution: string;
}

export interface ProductBlueprint {
  productName: string;
  tagline: string;
  targetAudience: string;
  coreProblemSolved: string;
  synthesizedBy: 'gemini' | 'local';
  generatedAt: string;
  repoRoleMap: RepoRoleMapping[];
  landing: {
    heroHeadline: string;
    heroSubheadline: string;
    primaryCta: string;
    secondaryCta: string;
    features: Array<{
      title: string;
      description: string;
      sourceRepo: string;
    }>;
    pricingTiers: Array<{
      name: string;
      price: string;
      summary: string;
    }>;
  };
  dashboard: {
    navItems: string[];
    kpis: Array<{
      label: string;
      value: string;
      delta: string;
    }>;
    primaryActionLabel: string;
    modules: Array<{
      title: string;
      repoSlug: string;
      summary: string;
      metric: string;
    }>;
  };
  mobile: {
    tabs: string[];
    greeting: string;
    quickActions: string[];
    cards: Array<{
      title: string;
      subtitle: string;
      badge: string;
      repoSlug: string;
    }>;
  };
}

export type DesignPresetId = 'auto' | 'obsidian' | 'crisp-saas' | 'dark-ops' | 'tactile';

export interface StitchHtmlVersion {
  id: string;
  versionLabel: string;
  html: string;
  prompt: string;
  presetId: DesignPresetId;
  source: 'gemini' | 'local';
  timestamp: string;
}

export type ViewMode = 'canvas' | 'split' | 'preview';
export type PreviewMode = 'stitch' | 'webcontainer';
export type SurfaceMode = 'landing' | 'dashboard' | 'mobile';
export type PreviewDevice = 'desktop' | 'tablet' | 'mobile';
export type RepoLibraryTab = 'public' | 'private' | 'trending';
export type WebContainerPhase =
  | 'idle'
  | 'booting'
  | 'installing'
  | 'stitching'
  | 'ready'
  | 'error';
