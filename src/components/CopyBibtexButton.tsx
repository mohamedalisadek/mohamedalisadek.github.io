import React, { useState } from 'react';

interface Props {
  bibtex: string;
  label?: string;
}

export default function CopyBibtexButton({ bibtex, label = 'Citation (BibTeX)' }: Props) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(bibtex);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  return (
    <div
      className="rounded-2xl border p-4 sm:p-5 space-y-3"
      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-mono uppercase tracking-wider font-semibold" style={{ color: 'var(--ink-subtle)' }}>
          {label}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="tap-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-mono font-semibold cursor-pointer"
          style={{
            backgroundColor: copied ? 'var(--success-bg)' : 'var(--accent)',
            color: copied ? 'var(--success-ink)' : 'var(--accent-contrast)',
            borderColor: copied ? 'var(--success-border)' : 'var(--accent)',
          }}
        >
          <span aria-live="polite">{copied ? 'Copied BibTeX!' : 'Copy BibTeX'}</span>
        </button>
      </div>
      <pre
        className="text-xs font-mono overflow-x-auto p-3 rounded-xl border m-0"
        style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)', color: 'var(--ink)' }}
      >
        <code>{bibtex}</code>
      </pre>
    </div>
  );
}
