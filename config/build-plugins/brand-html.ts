import type { Plugin } from 'vite'
import { brandText } from '../../src/shared/brand/brand'

/** Rewrites the source brand name in HTML entries (titles) to the configured one. */
export function createBrandHtmlPlugin(): Plugin {
  return { name: 'brand-html', transformIndexHtml: (html) => brandText(html) }
}
