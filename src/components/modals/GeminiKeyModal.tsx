import { useState, type FormEvent } from 'react';
import { useStitchStore } from '../../store/useStitchStore';

export function GeminiKeyModal() {
  const {
    isGeminiModalOpen,
    closeGeminiModal,
    geminiApiKey,
    saveGeminiApiKey,
  } = useStitchStore();

  const [keyInput, setKeyInput] = useState(geminiApiKey ?? '');
  const [showKey, setShowKey] = useState(false);

  if (!isGeminiModalOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    saveGeminiApiKey(keyInput.trim() || null);
    closeGeminiModal();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-background/70 backdrop-blur-sm flex items-center justify-center p-gutter-md sm:p-gutter-lg"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeGeminiModal();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="gemini-key-title"
        className="w-full max-w-[480px] rounded-lg bg-surface-muted/95 backdrop-blur-xl border border-outline shadow-[0_24px_80px_rgba(0,0,0,0.8),0_0_48px_rgba(139,92,246,0.16)] flex flex-col overflow-hidden"
      >
        <header className="px-gutter-lg py-4 border-b border-outline bg-surface/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded bg-surface-elevated border border-outline-strong flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                auto_awesome
              </span>
            </span>
            <div>
              <h1 id="gemini-key-title" className="font-headline text-title-md text-on-background">
                AI Product Synthesizer Key
              </h1>
              <p className="font-mono text-mono-sm text-on-surface-muted">
                Optional Gemini 2.5 Flash API Key
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeGeminiModal}
            aria-label="Close AI Key modal"
            className="inline-flex items-center justify-center w-8 h-8 rounded bg-surface text-on-surface-muted border border-outline hover:text-on-surface hover:border-outline-strong"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <form onSubmit={handleSubmit} className="p-gutter-lg flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="gemini-api-key-input" className="font-label text-label-md text-on-surface">
              Google Gemini API Key
            </label>
            <div className="relative flex items-center">
              <input
                id="gemini-api-key-input"
                type={showKey ? 'text' : 'password'}
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full pl-3 pr-10 py-2 rounded bg-surface text-on-surface placeholder-on-surface-muted border border-outline-strong font-mono text-mono-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                className="absolute right-2.5 text-on-surface-muted hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-[17px]">
                  {showKey ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
            <p className="text-body-md text-on-surface-muted">
              Stored in <code className="font-mono text-mono-sm text-secondary">localStorage</code>. When set,{' '}
              <span className="text-on-surface font-medium">Auto-Stitch UI / Invent Product</span> uses{' '}
              <code className="font-mono text-mono-sm text-on-primary-soft">gemini-2.5-flash</code> to synthesize custom product blueprints. Without a key, the built-in local synthesizer runs automatically.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-outline">
            {geminiApiKey ? (
              <button
                type="button"
                onClick={() => {
                  setKeyInput('');
                  saveGeminiApiKey(null);
                  closeGeminiModal();
                }}
                className="px-3 py-1.5 rounded bg-surface border border-outline font-label text-label-md text-error hover:border-error/50"
              >
                Remove Key
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={closeGeminiModal}
                className="px-4 py-2 rounded bg-surface text-on-surface border border-outline font-label text-label-md hover:border-outline-strong hover:bg-surface-elevated"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-on-primary-soft shadow-[0_0_20px_rgba(139,92,246,0.45)]"
              >
                Save Key
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
