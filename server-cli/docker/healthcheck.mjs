// Docker HEALTHCHECK of the Nexo Server image: GET /health on the Nexo server's port
// (the PORT environment variable, else config.json, else 3001). Exit 0 = healthy.
import { readFileSync } from 'node:fs'
import path from 'node:path'

let port = Number(process.env.PORT) || 0
if (!port) {
  try {
    const config = JSON.parse(readFileSync(path.join(process.env.DATA_DIR || '/data', 'config.json'), 'utf8'))
    port = Number(config.ports?.http) || 0
  } catch {
    // first start: no config.json yet
  }
}

const res = await fetch(`http://127.0.0.1:${port || 3001}/health`, { signal: AbortSignal.timeout(4000) }).catch(() => null)
process.exit(res?.ok ? 0 : 1)
