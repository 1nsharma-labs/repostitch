import type { DesignPresetId } from '../types/repostitch';

export interface DesignSystemPreset {
  id: DesignPresetId;
  name: string;
  reference: string;
  themeMode: 'auto' | 'dark' | 'light';
  swatchColors: [string, string, string];
  paletteTokens: {
    background: string;
    surface: string;
    surfaceMuted: string;
    text: string;
    mutedText: string;
    border: string;
    primary: string;
    secondary: string;
  };
  typographyHint: string;
  promptDirectives: string;
}

export const DESIGN_PRESETS: Record<DesignPresetId, DesignSystemPreset> = {
  auto: {
    id: 'auto',
    name: 'Auto (AI Picks)',
    reference: 'Domain-adaptive',
    themeMode: 'auto',
    swatchColors: ['#8B5CF6', '#06B6D4', '#18181B'],
    paletteTokens: {
      background: '#09090B',
      surface: '#18181B',
      surfaceMuted: '#121215',
      text: '#FAFAFA',
      mutedText: '#A1A1AA',
      border: '#27272A',
      primary: '#8B5CF6',
      secondary: '#06B6D4',
    },
    typographyHint: 'Inter for crisp UI hierarchy + JetBrains Mono for technical labels and metrics.',
    promptDirectives:
      'Choose the most fitting dark or light aesthetic, layout density, and accent palette for the combined product domain.',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian DevTool',
    reference: 'Linear / Vercel Dark',
    themeMode: 'dark',
    swatchColors: ['#09090B', '#8B5CF6', '#06B6D4'],
    paletteTokens: {
      background: '#09090B',
      surface: '#18181B',
      surfaceMuted: '#121215',
      text: '#FAFAFA',
      mutedText: '#A1A1AA',
      border: '#27272A',
      primary: '#8B5CF6',
      secondary: '#06B6D4',
    },
    typographyHint: 'Inter + JetBrains Mono with tight negative headline tracking and hairline 1px zinc borders.',
    promptDirectives:
      'Use deep obsidian (#09090B) canvas, #18181B cards with crisp 1px #27272A borders, electric violet (#8B5CF6) primary CTAs, and cyan (#06B6D4) telemetry highlights.',
  },
  'crisp-saas': {
    id: 'crisp-saas',
    name: 'Crisp SaaS Light',
    reference: 'Stripe / Notion Light',
    themeMode: 'light',
    swatchColors: ['#FFFFFF', '#4F46E5', '#0EA5E9'],
    paletteTokens: {
      background: '#F8FAFC',
      surface: '#FFFFFF',
      surfaceMuted: '#F1F5F9',
      text: '#0F172A',
      mutedText: '#64748B',
      border: '#E2E8F0',
      primary: '#4F46E5',
      secondary: '#0EA5E9',
    },
    typographyHint: 'Inter with generous whitespace, high-legibility slate typography, and subtle 1px borders.',
    promptDirectives:
      'Use a clean light-mode SaaS palette (#F8FAFC page ground, pure #FFFFFF cards, #E2E8F0 borders, #0F172A ink, #4F46E5 indigo primary CTAs, and soft elevation shadows).',
  },
  'dark-ops': {
    id: 'dark-ops',
    name: 'Dark-Ops Telemetry',
    reference: 'Cyber / OSINT HUD',
    themeMode: 'dark',
    swatchColors: ['#04070D', '#10B981', '#F59E0B'],
    paletteTokens: {
      background: '#04070D',
      surface: '#0B111C',
      surfaceMuted: '#070C14',
      text: '#E2E8F0',
      mutedText: '#94A3B8',
      border: '#1E293B',
      primary: '#10B981',
      secondary: '#F59E0B',
    },
    typographyHint: 'JetBrains Mono heavy telemetry metrics, tabular numbers, compact HUD status strips.',
    promptDirectives:
      'Use pitch-dark HUD panels (#04070D / #0B111C), crisp 1px #1E293B grid borders, emerald (#10B981) live signals, amber (#F59E0B) alerts, and dense operational telemetry cards.',
  },
  tactile: {
    id: 'tactile',
    name: 'Tactile Consumer',
    reference: 'Vibrant Product / Mobile',
    themeMode: 'light',
    swatchColors: ['#FFFDF9', '#FF5A36', '#7C3AED'],
    paletteTokens: {
      background: '#FFFDF9',
      surface: '#FFFFFF',
      surfaceMuted: '#F5F3FF',
      text: '#18181B',
      mutedText: '#52525B',
      border: '#E4E4E7',
      primary: '#FF5A36',
      secondary: '#7C3AED',
    },
    typographyHint: 'Plus Jakarta Sans / Inter with friendly rounded-2xl cards, pill chips, and tactile buttons.',
    promptDirectives:
      'Use warm inviting surfaces (#FFFDF9), rounded-2xl cards with subtle tactile borders, vibrant coral (#FF5A36) and plum (#7C3AED) accents, and friendly consumer-grade micro-interactions.',
  },
};

export const DESIGN_PRESET_LIST: DesignSystemPreset[] = Object.values(DESIGN_PRESETS);
