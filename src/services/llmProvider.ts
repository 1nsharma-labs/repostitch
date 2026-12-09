export type LlmProviderId = 'gemini' | 'openrouter';

export interface OpenRouterPresetModel {
  id: string;
  label: string;
  badge: string;
  description: string;
}

export const OPENROUTER_MODEL_PRESETS: OpenRouterPresetModel[] = [
  {
    id: 'nvidia/nemotron-3-nano-30b-a3b:free',
    label: 'NVIDIA Nemotron 3 Nano 30B (Free)',
    badge: 'Free · Fast',
    description: 'Fast browser-friendly NVIDIA Nemotron MoE model via OpenRouter',
  },
  {
    id: 'nvidia/llama-3.3-nemotron-super-49b-v1',
    label: 'NVIDIA Llama 3.3 Nemotron Super 49B',
    badge: 'Reasoning',
    description: 'High-reasoning NVIDIA Nemotron model for architecture & full-page UI code',
  },
  {
    id: 'nvidia/llama-3.1-nemotron-70b-instruct',
    label: 'NVIDIA Llama 3.1 Nemotron 70B',
    badge: 'Flagship',
    description: 'Rich product invention & multi-surface HTML synthesis',
  },
  {
    id: 'google/gemini-2.5-flash',
    label: 'Gemini 2.5 Flash (via OpenRouter)',
    badge: 'Balanced',
    description: 'Google Gemini 2.5 Flash routed through OpenRouter',
  },
];

export interface LlmConfig {
  provider: LlmProviderId;
  geminiApiKey: string | null;
  openRouterApiKey: string | null;
  openRouterModel: string;
}

export interface LlmCompletionParams {
  config: LlmConfig;
  prompt: string;
  systemPrompt?: string;
  jsonMode?: boolean;
  temperature?: number;
}

export interface LlmCompletionResult {
  text: string;
  provider: LlmProviderId;
  model: string;
}

const GEMINI_KEY_STORAGE = 'repostitch_gemini_api_key';
const OPENROUTER_KEY_STORAGE = 'repostitch_openrouter_api_key';
const PROVIDER_STORAGE = 'repostitch_llm_provider';
const OPENROUTER_MODEL_STORAGE = 'repostitch_openrouter_model';

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
export const DEFAULT_OPENROUTER_MODEL = 'nvidia/nemotron-3-nano-30b-a3b:free';

export function getStoredGeminiKey(): string | null {
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE);
  } catch {
    return null;
  }
}

export function setStoredGeminiKey(key: string | null): void {
  try {
    if (!key) {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    } else {
      localStorage.setItem(GEMINI_KEY_STORAGE, key.trim());
    }
  } catch {
    // ignore storage quota errors
  }
}

export function getStoredOpenRouterKey(): string | null {
  try {
    return localStorage.getItem(OPENROUTER_KEY_STORAGE);
  } catch {
    return null;
  }
}

export function setStoredOpenRouterKey(key: string | null): void {
  try {
    if (!key) {
      localStorage.removeItem(OPENROUTER_KEY_STORAGE);
    } else {
      localStorage.setItem(OPENROUTER_KEY_STORAGE, key.trim());
    }
  } catch {
    // ignore storage quota errors
  }
}

export function getStoredLlmProvider(): LlmProviderId {
  try {
    const val = localStorage.getItem(PROVIDER_STORAGE);
    if (val === 'openrouter' || val === 'gemini') return val;
    if (getStoredOpenRouterKey() && !getStoredGeminiKey()) return 'openrouter';
    return 'gemini';
  } catch {
    return 'gemini';
  }
}

export function setStoredLlmProvider(provider: LlmProviderId): void {
  try {
    localStorage.setItem(PROVIDER_STORAGE, provider);
  } catch {
    // ignore
  }
}

export function getStoredOpenRouterModel(): string {
  try {
    return localStorage.getItem(OPENROUTER_MODEL_STORAGE) || DEFAULT_OPENROUTER_MODEL;
  } catch {
    return DEFAULT_OPENROUTER_MODEL;
  }
}

export function setStoredOpenRouterModel(model: string): void {
  try {
    const cleaned = model.trim();
    localStorage.setItem(OPENROUTER_MODEL_STORAGE, cleaned || DEFAULT_OPENROUTER_MODEL);
  } catch {
    // ignore
  }
}

export function getStoredLlmConfig(): LlmConfig {
  return {
    provider: getStoredLlmProvider(),
    geminiApiKey: getStoredGeminiKey(),
    openRouterApiKey: getStoredOpenRouterKey(),
    openRouterModel: getStoredOpenRouterModel(),
  };
}

export function hasActiveLlmKey(config: LlmConfig): boolean {
  if (config.provider === 'openrouter') {
    return Boolean(config.openRouterApiKey?.trim());
  }
  return Boolean(config.geminiApiKey?.trim());
}

export function getActiveModelLabel(config: LlmConfig): string {
  if (config.provider === 'openrouter') {
    return config.openRouterModel.trim() || DEFAULT_OPENROUTER_MODEL;
  }
  return DEFAULT_GEMINI_MODEL;
}

export function formatProviderModelBadge(
  provider?: LlmProviderId | 'local',
  model?: string
): string {
  if (!provider || provider === 'local') return 'Local Engine';
  const shortModel = (model || (provider === 'openrouter' ? DEFAULT_OPENROUTER_MODEL : DEFAULT_GEMINI_MODEL))
    .split('/')
    .pop()
    ?.replace(/:free$/i, ' (free)') ?? '';
  return provider === 'openrouter' ? `OpenRouter · ${shortModel}` : `Gemini · ${shortModel}`;
}

export async function callLlmCompletion(
  params: LlmCompletionParams
): Promise<LlmCompletionResult> {
  const { config, prompt, systemPrompt, jsonMode = false, temperature = 0.7 } = params;

  if (config.provider === 'openrouter') {
    const apiKey = config.openRouterApiKey?.trim();
    if (!apiKey) {
      throw new Error('OpenRouter API key not configured');
    }
    const model = config.openRouterModel.trim() || DEFAULT_OPENROUTER_MODEL;
    const referer =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://repostitch.vercel.app';

    const messages: Array<{ role: 'system' | 'user'; content: string }> = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const bodyPayload: Record<string, unknown> = {
      model,
      messages,
      temperature,
    };
    if (jsonMode) {
      bodyPayload.response_format = { type: 'json_object' };
    }

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': referer,
        'X-Title': 'RepoStitch',
      },
      body: JSON.stringify(bodyPayload),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`OpenRouter API ${res.status}: ${errText.slice(0, 140) || 'Request failed'}`);
    }

    const data = (await res.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) {
      throw new Error('OpenRouter returned empty response');
    }
    return {
      text,
      provider: 'openrouter',
      model: data.model || model,
    };
  }

  // Google Gemini path
  const geminiKey = config.geminiApiKey?.trim();
  if (!geminiKey) {
    throw new Error('Gemini API key not configured');
  }

  const combinedPrompt = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;
  const generationConfig: Record<string, unknown> = { temperature };
  if (jsonMode) {
    generationConfig.responseMimeType = 'application/json';
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
      geminiKey
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: combinedPrompt }] }],
        generationConfig,
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Gemini API returned ${res.status}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) {
    throw new Error('Gemini returned empty response');
  }

  return {
    text,
    provider: 'gemini',
    model: DEFAULT_GEMINI_MODEL,
  };
}
