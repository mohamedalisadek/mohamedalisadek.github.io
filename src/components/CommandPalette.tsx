import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface SearchEntry {
  id: string;
  title: string;
  subtitle: string;
  group: 'Projects' | 'Visualizers' | 'Navigation' | 'Actions';
  href?: string;
  external?: boolean;
  action?: 'copy-email' | 'toggle-theme';
  keywords: string;
}

interface Props {
  items: SearchEntry[];
  email: string;
}

export default function CommandPalette({ items, email }: Props) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [feedback, setFeedback] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const openPalette = () => {
      const dialog = dialogRef.current;
      if (!dialog) return;
      if (!dialog.open) {
        setQuery('');
        setFeedback('');
        dialog.showModal();
        requestAnimationFrame(() => inputRef.current?.focus());
      } else {
        dialog.close();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPalette();
      }
    };

    const onTriggerClick = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-open-palette]')) {
        e.preventDefault();
        openPalette();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onTriggerClick);

    // Fallback light-dismiss for browsers lacking native dialog closedby="any"
    const dialog = dialogRef.current;
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      if (!dialog) return false;
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        pressedOutside = isOutside(e);
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!('closedBy' in HTMLDialogElement.prototype) && pressedOutside && isOutside(e)) {
        dialog?.close();
      }
    };

    dialog?.addEventListener('pointerdown', onPointerDown);
    dialog?.addEventListener('pointerup', onPointerUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onTriggerClick);
      dialog?.removeEventListener('pointerdown', onPointerDown);
      dialog?.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const executeItem = async (item: SearchEntry) => {
    if (item.action === 'copy-email') {
      try {
        await navigator.clipboard.writeText(email);
        setFeedback(`Copied ${email}`);
        window.setTimeout(() => dialogRef.current?.close(), 650);
      } catch {
        window.location.href = `mailto:${email}`;
      }
      return;
    }

    if (item.action === 'toggle-theme') {
      document.getElementById('theme-toggle')?.click();
      dialogRef.current?.close();
      return;
    }

    if (item.href) {
      dialogRef.current?.close();
      if (item.external) {
        window.open(item.href, '_blank', 'noopener,noreferrer');
      } else {
        window.location.href = item.href;
      }
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      dialogRef.current?.close();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      executeItem(filtered[activeIndex]);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      id="command-palette"
      aria-labelledby="palette-heading"
      {...({ closedby: 'any' } as Record<string, string>)}
      className="command-dialog"
    >
      <div className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="palette-heading" className="text-xs font-mono uppercase tracking-wider font-semibold" style={{ color: 'var(--ink-subtle)' }}>
            Quick Navigation &amp; Search
          </h2>
          <form method="dialog">
            <button
              type="submit"
              className="tap-target px-2.5 py-1 rounded-lg border text-xs font-mono cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
            >
              Esc
            </button>
          </form>
        </div>

        <div>
          <label htmlFor="palette-search" className="visually-hidden">
            Search projects, tags, visualizers, or actions
          </label>
          <input
            ref={inputRef}
            id="palette-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search projects, tags (Sionna, KAN, OFDM, PIC16), visualizers..."
            className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
            style={{
              backgroundColor: 'var(--surface-solid)',
              borderColor: 'var(--border-strong)',
              color: 'var(--ink)',
            }}
            autoFocus
          />
        </div>

        {feedback && (
          <p
            role="status"
            aria-live="polite"
            className="text-xs font-mono px-3 py-1.5 rounded-lg border"
            style={{ backgroundColor: 'var(--success-bg)', borderColor: 'var(--success-border)', color: 'var(--success-ink)' }}
          >
            {feedback}
          </p>
        )}

        <ul className="max-h-72 overflow-y-auto space-y-1 pr-1" role="list">
          {filtered.length === 0 ? (
            <li className="text-sm py-6 text-center" style={{ color: 'var(--ink-subtle)' }}>
              No matching projects or commands for &ldquo;{query}&rdquo;.
            </li>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => executeItem(item)}
                    className="w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'transparent',
                      color: active ? 'var(--accent-contrast)' : 'var(--ink)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{item.title}</div>
                      <div
                        className="text-xs truncate"
                        style={{ color: active ? 'var(--accent-contrast)' : 'var(--ink-subtle)', opacity: active ? 0.85 : 1 }}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                    <span
                      className="text-[0.68rem] font-mono px-2 py-0.5 rounded-md shrink-0"
                      style={{
                        backgroundColor: active
                          ? 'color-mix(in oklab, var(--accent-contrast) 18%, transparent)'
                          : 'var(--accent-soft)',
                        color: active ? 'var(--accent-contrast)' : 'var(--ink-muted)',
                      }}
                    >
                      {item.group}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </dialog>
  );
}
