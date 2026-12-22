#!/usr/bin/env node
// Renders the brand mark (a lowercase "j" with a spark) from one geometry into every logo and icon asset.
// Rerun after editing MARK, PALETTES or brand.json: node config/scripts/branding/generate-brand-assets.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { PNG } from 'pngjs'
import { buildWindowsIcoFromPng } from '../desktop-distribution/windows/trim-windows-icon-source.mjs'

const ROOT = dirname(dirname(dirname(import.meta.dirname)))

// Unit tile coordinates (0..1). The hook's outer/inner radii meet the stem's edges.
const MARK = {
  stem: { x: 0.57, y: 0.36, w: 0.14, h: 0.31 },
  topCap: { cx: 0.64, cy: 0.36, r: 0.07 },
  hook: { cx: 0.5, cy: 0.67, outer: 0.21, inner: 0.07 },
  leftCap: { cx: 0.36, cy: 0.67, r: 0.07 },
  spark: { cx: 0.64, cy: 0.175, r: 0.065 }
}
const MARK_BOUNDS = { x0: 0.29, y0: 0.11, x1: 0.71, y1: 0.88 }
const TILE_RADIUS = 0.22
// Apple's Dock tile is 824/1024 of the icon canvas.
const MAC_INSET = 100 / 1024

const PALETTES = {
  classic: { top: '#4F46E5', bottom: '#06B6D4' },
  dev: { top: '#F97316', bottom: '#DC2626' },
  blue: { top: '#1D4ED8', bottom: '#38BDF8' },
  watercolor: { top: '#7C3AED', bottom: '#EC4899' }
}
const WHITE = '#FFFFFF'
const BLACK = '#000000'
const SPARK = '#FDE68A'

const hex = (value) => [1, 3, 5].map((i) => Number.parseInt(value.slice(i, i + 2), 16))
const inCircle = (u, v, { cx, cy, r }) => (u - cx) ** 2 + (v - cy) ** 2 <= r * r

function inMark(u, v) {
  const { stem, topCap, hook, leftCap } = MARK
  if (u >= stem.x && u <= stem.x + stem.w && v >= stem.y && v <= stem.y + stem.h) {
    return true
  }
  if (inCircle(u, v, topCap) || inCircle(u, v, leftCap)) {
    return true
  }
  const d = Math.hypot(u - hook.cx, v - hook.cy)
  return v >= hook.cy && d >= hook.inner && d <= hook.outer
}

function inTile(u, v) {
  if (u < 0 || u > 1 || v < 0 || v > 1) {
    return false
  }
  const dx = Math.max(Math.abs(u - 0.5) - (0.5 - TILE_RADIUS), 0)
  const dy = Math.max(Math.abs(v - 0.5) - (0.5 - TILE_RADIUS), 0)
  return dx * dx + dy * dy <= TILE_RADIUS * TILE_RADIUS
}

/** Supersampled render; `map` turns a pixel point into unit tile coordinates. */
function render({ width, height, map, palette, markColor, sparkColor }) {
  const SS = 4
  const png = new PNG({ width, height })
  const mark = hex(markColor)
  const spark = hex(sparkColor ?? markColor)
  const top = palette && hex(palette.top)
  const bottom = palette && hex(palette.bottom)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const [u, v] = map(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS)
          const color = inCircle(u, v, MARK.spark)
            ? spark
            : inMark(u, v)
              ? mark
              : palette && inTile(u, v)
                ? top.map((c, i) => c + (bottom[i] - c) * v)
                : null
          if (!color) {
            continue
          }
          r += color[0]
          g += color[1]
          b += color[2]
          a += 1
        }
      }
      const i = (y * width + x) * 4
      if (a > 0) {
        png.data[i] = r / a
        png.data[i + 1] = g / a
        png.data[i + 2] = b / a
        png.data[i + 3] = (a / (SS * SS)) * 255
      }
    }
  }
  return PNG.sync.write(png)
}

/** Full tile; `inset` leaves transparent margin around it. */
function tile(side, paletteName, inset = 0) {
  const scale = side * (1 - 2 * inset)
  const offset = side * inset
  return render({
    width: side,
    height: side,
    palette: PALETTES[paletteName],
    markColor: WHITE,
    sparkColor: SPARK,
    map: (px, py) => [(px - offset) / scale, (py - offset) / scale]
  })
}

/** Mark alone, fitted into the canvas with `pad` fraction of free space on every side. */
function mark(width, height, color, pad = 0.08) {
  const bw = MARK_BOUNDS.x1 - MARK_BOUNDS.x0
  const bh = MARK_BOUNDS.y1 - MARK_BOUNDS.y0
  const scale = Math.min((width * (1 - 2 * pad)) / bw, (height * (1 - 2 * pad)) / bh)
  const ox = (width - bw * scale) / 2 - MARK_BOUNDS.x0 * scale
  const oy = (height - bh * scale) / 2 - MARK_BOUNDS.y0 * scale
  return render({
    width,
    height,
    markColor: color,
    map: (px, py) => [(px - ox) / scale, (py - oy) / scale]
  })
}

function markSvg() {
  const k = (n) => Math.round(n * 1000)
  const { stem, topCap, hook, leftCap, spark } = MARK
  const pad = 20
  const viewBox = `${k(MARK_BOUNDS.x0) - pad} ${k(MARK_BOUNDS.y0) - pad} ${k(MARK_BOUNDS.x1 - MARK_BOUNDS.x0) + 2 * pad} ${k(MARK_BOUNDS.y1 - MARK_BOUNDS.y0) + 2 * pad}`
  const circle = ({ cx, cy, r }) => `<circle cx="${k(cx)}" cy="${k(cy)}" r="${k(r)}"/>`
  const hookPath =
    `M${k(hook.cx - hook.outer)} ${k(hook.cy)}A${k(hook.outer)} ${k(hook.outer)} 0 0 0 ${k(hook.cx + hook.outer)} ${k(hook.cy)}` +
    `L${k(hook.cx + hook.inner)} ${k(hook.cy)}A${k(hook.inner)} ${k(hook.inner)} 0 0 1 ${k(hook.cx - hook.inner)} ${k(hook.cy)}Z`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">
<g fill="#ffffff">
<rect x="${k(stem.x)}" y="${k(stem.y)}" width="${k(stem.w)}" height="${k(stem.h)}"/>
${circle(topCap)}
<path d="${hookPath}"/>
${circle(leftCap)}
${circle(spark)}
</g>
</svg>
`
}

function encodeIcns(entries) {
  const chunks = entries.map(([type, png]) => {
    const header = Buffer.alloc(8)
    header.write(type, 0, 'ascii')
    header.writeUInt32BE(png.length + 8, 4)
    return Buffer.concat([header, png])
  })
  const body = Buffer.concat(chunks)
  const header = Buffer.alloc(8)
  header.write('icns', 0, 'ascii')
  header.writeUInt32BE(body.length + 8, 4)
  return Buffer.concat([header, body])
}

function write(relativePath, data) {
  const target = join(ROOT, relativePath)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, data)
  console.log(`  -> ${relativePath}`)
}

const logoSvg = markSvg()
write('resources/logo.svg', logoSvg)
write('resources/icon-source/icon.icon/Assets/logo.svg', logoSvg)

const buildIcon = tile(1024, 'classic')
write('resources/build/icon.png', buildIcon)
write('resources/build/icon.ico', buildWindowsIcoFromPng(buildIcon))
write(
  'resources/build/icon.icns',
  encodeIcns([
    ['ic10', tile(1024, 'classic', MAC_INSET)],
    ['ic14', tile(512, 'classic', MAC_INSET)],
    ['ic13', tile(256, 'classic', MAC_INSET)],
    ['ic07', tile(128, 'classic', MAC_INSET)],
    ['ic12', tile(64, 'classic', MAC_INSET)],
    ['ic11', tile(32, 'classic', MAC_INSET)]
  ])
)
write('resources/icon.png', tile(256, 'classic'))
write('resources/icon-dev.png', tile(256, 'dev'))
write('resources/icon-dev-mac.png', tile(256, 'dev', MAC_INSET))
write('resources/app-icons/orca-blue.png', tile(1024, 'blue'))
write('resources/app-icons/orca-watercolor.png', tile(1024, 'watercolor'))
write('resources/app-icons/orca-watercolor-mac.png', tile(1024, 'watercolor', MAC_INSET))
write('src/renderer/src/assets/app-icons/orca-blue-preview.png', tile(256, 'blue'))
write('src/renderer/src/assets/app-icons/orca-watercolor-preview.png', tile(256, 'watercolor'))
// macOS menu bar template images: black glyph, alpha only.
write('resources/tray/orca-menu-barTemplate.png', mark(22, 14, BLACK, 0))
write('resources/tray/orca-menu-barTemplate@2x.png', mark(44, 28, BLACK, 0))

write('mobile/assets/icon.png', tile(1024, 'classic'))
// Android adaptive foreground: keep the glyph inside the central safe zone.
write('mobile/assets/adaptive-icon.png', mark(1024, 1024, WHITE, 0.3))
write('mobile/assets/splash-icon.png', mark(400, 255, WHITE))
write('mobile/assets/favicon.png', tile(48, 'classic'))
write('mobile/assets/notification-icon.png', mark(56, 56, WHITE))

// Self-check: a frame of the ICNS must decode to its declared size and the tray glyph must have ink.
const icnsCheck = PNG.sync.read(tile(32, 'classic', MAC_INSET))
if (icnsCheck.width !== 32) {
  throw new Error('icns frame size mismatch')
}
const tray = PNG.sync.read(mark(22, 14, BLACK, 0))
if (!tray.data.some((_, i) => i % 4 === 3 && tray.data[i] > 0)) {
  throw new Error('tray glyph is empty')
}
console.log('Done.')
