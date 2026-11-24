import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve, sep } from 'node:path'

/**
 * Zero-dependency static server for a generated site (`nuxt generate` → `.output/public`): what the a11y gate
 * scans. `/path` resolves to `/path`, `/path/index.html` or `/path.html`; anything else gets `404.html` with a 404.
 */
export const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.pdf': 'application/pdf'
}

async function isFile(path) {
  try {
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

/** The file a request path maps to under `root`, or null (outside `root`, or nothing there). */
export async function resolveStaticFile(root, pathname) {
  const base = join(root, normalize(decodeURIComponent(pathname)))
  if (base !== root && !base.startsWith(root + sep)) return null
  for (const file of [base, join(base, 'index.html'), `${base}.html`]) if (await isFile(file)) return file
  return null
}

/** An http.Server for `dir` (not yet listening). */
export function createStaticServer(dir) {
  const root = resolve(dir)
  return createServer(async (req, res) => {
    const file = await resolveStaticFile(root, new URL(req.url ?? '/', 'http://x').pathname)
    if (file) {
      res.writeHead(200, { 'content-type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream' })
      res.end(await readFile(file))
      return
    }
    const notFound = join(root, '404.html')
    res.writeHead(404, { 'content-type': CONTENT_TYPES['.html'] })
    res.end(await isFile(notFound) ? await readFile(notFound) : 'Not found')
  })
}
