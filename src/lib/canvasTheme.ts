export interface CanvasPalette {
  isDark: boolean;
  bgSubtle: string;
  surfaceSolid: string;
  border: string;
  ink: string;
  inkMuted: string;
  secondary: string;
  warn: string;
}

export function getCanvasPalette(): CanvasPalette {
  const metaContent = document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') ?? 'light dark';
  const isDark =
    metaContent === 'dark' ||
    (metaContent !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const suffix = isDark ? 'dark' : 'light';
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => styles.getPropertyValue(`--palette-${name}-${suffix}`).trim() || fallback;

  return {
    isDark,
    bgSubtle: read('bg-subtle', isDark ? '#131a27' : '#e2eaf2'),
    surfaceSolid: read('surface-solid', isDark ? '#161d2b' : '#f8fafd'),
    border: read('border', isDark ? 'rgba(214, 228, 248, 0.14)' : 'rgba(20, 27, 45, 0.10)'),
    ink: read('ink', isDark ? '#eef3fb' : '#141928'),
    inkMuted: read('ink-muted', isDark ? '#aebbd0' : '#475368'),
    secondary: read('secondary', isDark ? '#8ab8e6' : '#2b5b8c'),
    warn: read('private-ink', isDark ? '#f2c37c' : '#7a4b10'),
  };
}
