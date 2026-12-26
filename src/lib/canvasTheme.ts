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
    bgSubtle: read('bg-subtle', isDark ? '#121622' : '#f1ede7'),
    surfaceSolid: read('surface-solid', isDark ? '#151926' : '#fbf9f6'),
    border: read('border', isDark ? 'rgba(226, 232, 248, 0.11)' : 'rgba(20, 22, 32, 0.09)'),
    ink: read('ink', isDark ? '#f2f4fa' : '#12141c'),
    inkMuted: read('ink-muted', isDark ? '#b0b8cc' : '#474d5c'),
    secondary: read('secondary', isDark ? '#80caff' : '#3b47cc'),
    warn: read('private-ink', isDark ? '#f3c682' : '#7c4a10'),
  };
}
