import React, { useState } from 'react';

interface Props {
  email: string;
  compact?: boolean;
}

export default function CopyEmailButton({ email, compact = false }: Props) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`tap-target inline-flex items-center gap-1.5 rounded-full border font-semibold cursor-pointer transition-all hover:-translate-y-0.5 ${
        compact ? 'px-3.5 py-1.5 text-xs font-mono' : 'px-4 py-2 text-sm'
      }`}
      style={{
        backgroundColor: copied ? 'var(--success-bg)' : 'var(--surface)',
        borderColor: copied ? 'var(--success-border)' : 'var(--border-strong)',
        color: copied ? 'var(--success-ink)' : 'var(--ink)',
        backdropFilter: 'blur(12px)',
      }}
      aria-label={`Copy email address ${email}`}
    >
      {copied ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
      <span aria-live="polite">{copied ? 'Copied!' : compact ? 'Copy email' : 'Copy Email'}</span>
    </button>
  );
}
