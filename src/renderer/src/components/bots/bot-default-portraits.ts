// The person portraits a new bot opens on; any square PNG (512 to 2000 px, at most 2 MB) dropped into
// resources/bot-portraits joins them.
// shortcut: every portrait is inlined into the bundle (about 0.9 MB each); serve them from main if the set grows.
import { BRAND } from '../../../../shared/brand/brand'

const PORTRAITS = Object.values(
  import.meta.glob<string>('../../../../../resources/bot-portraits/*.png', {
    eager: true,
    query: '?inline',
    import: 'default'
  })
)

/** A portrait as base64 PNG; undefined when the brand keeps mascots or ships no portrait. */
export function randomBotPortrait(): string | undefined {
  const url = BRAND.portraitAvatars
    ? PORTRAITS[Math.floor(Math.random() * PORTRAITS.length)]
    : undefined
  return url?.slice(url.indexOf(',') + 1)
}
