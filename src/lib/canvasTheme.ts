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
    bgSubtle: read('bg-subtle', isDark ? '#15141a' : '#f2ede5'),
    surfaceSolid: read('surface-solid', isDark ? '#17161d' : '#fbf8f4'),
    border: read('border', isDark ? 'rgba(236, 228, 230, 0.11)' : 'rgba(24, 20, 22, 0.09)'),
    ink: read('ink', isDark ? '#f4f1ee' : '#141316'),
    inkMuted: read('ink-muted', isDark ? '#b6b1b4' : '#484448'),
    secondary: read('secondary', isDark ? '#f0957c' : '#a83828'),
    warn: read('private-ink', isDark ? '#f3c682' : '#7c4a10'),
  };
}
