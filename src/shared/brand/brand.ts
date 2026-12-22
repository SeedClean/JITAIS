import brand from '../../../brand.json'

/** Product identity. Edit brand.json to rename; `sourceName` is the brand written in source strings and catalogs. */
export const BRAND: {
  readonly name: string
  readonly appId: string
  readonly company: string
  readonly sourceName: string
  /** False turns the updater off: its feed is the source product's releases. */
  readonly updates: boolean
  /** New bots open on a portrait from resources/bot-portraits instead of a mascot. */
  readonly portraitAvatars: boolean
  /** Per language, words shown under another name (e.g. bot as agent). */
  readonly terms: Readonly<Record<string, Readonly<Record<string, string>>>>
} = brand

const SOURCE_NAME_RE = new RegExp(`\\b${BRAND.sourceName}\\b`, 'g')

/** Rewrites the source brand name in user-facing text to the configured one. */
export function brandText(text: string): string {
  return BRAND.name === BRAND.sourceName ? text : text.replace(SOURCE_NAME_RE, BRAND.name)
}

// Skips words inside paths, file names and identifiers (`~/.orca/bots`, `bot-tools.json`).
const termPattern = (words: readonly string[]): RegExp =>
  new RegExp(
    `(?<![\\w./\\\\-])(?:${[...words]
      .sort((a, b) => b.length - a.length)
      .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|')})(?![\\w/\\\\-]|\\.\\w)`,
    'g'
  )

const TERM_PATTERNS = new Map(
  Object.entries(BRAND.terms).map(([language, words]) => [
    language,
    termPattern(Object.keys(words))
  ])
)

/**
 * Rewrites the configured words of a translated string for its language.
 * shortcut: runs after interpolation, so a user-typed name holding a term is renamed too; move it before interpolation if that bites.
 */
export function brandTerms(text: string, language: string | undefined): string {
  const key = language && (TERM_PATTERNS.has(language) ? language : language.split('-')[0])
  const pattern = key ? TERM_PATTERNS.get(key) : undefined
  return pattern && key ? text.replace(pattern, (word) => BRAND.terms[key][word] ?? word) : text
}
