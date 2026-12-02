export const LANGUAGE_DISPLAY_NAMES: Record<string, string> = {
  python: 'Python',
  javascript: 'JavaScript',
  cpp: 'C++',
  c: 'C',
}

export function languageLabel(language: string): string {
  return LANGUAGE_DISPLAY_NAMES[language.toLowerCase()] ?? language.toUpperCase()
}

export function formatDuration(ms: number | null): string {
  if (ms === null) return '—'
  if (ms < 0.01) return `${(ms * 1000).toFixed(2)} µs`
  if (ms < 1) return `${ms.toFixed(3)} ms`
  return `${ms.toFixed(2)} ms`
}
