// Fetches the Docker image's native binaries for one architecture, pinned and checksum-verified by
// scripts/livekit.lock and scripts/tini.lock, into <out-dir>:
//   livekit-server, livekit-LICENSE.txt   (from LiveKit's release archive)
//   tini                                  (static build)
// Used by server-cli/Dockerfile's build stage, so the final stage only copies files (no RUN step that
// would need emulation to build for another architecture).
//
// Usage: node scripts/docker-deps.ts <linux-x64|linux-arm64> <out-dir>
import { execFileSync } from 'node:child_process'
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fetchPinned, readLock } from './fetch.ts'

const [target, outDir] = process.argv.slice(2)
if (!target?.startsWith('linux-') || !outDir) {
  console.error('usage: node scripts/docker-deps.ts <linux-x64|linux-arm64> <out-dir>')
  process.exit(2)
}
mkdirSync(outDir, { recursive: true })

// LiveKit: extract the binary and its LICENSE from the release archive.
const livekit = readLock('livekit', target)
const archive = await fetchPinned(livekit.file)
const binary = livekit.file.binary ?? 'livekit-server'
const tmp = mkdtempSync(path.join(os.tmpdir(), 'livekit-'))
try {
  execFileSync('tar', ['-xzf', archive, '-C', tmp, binary, 'LICENSE'], { stdio: 'inherit' })
  // Copies, not renames: the temp folder may be on another file system.
  copyFileSync(path.join(tmp, binary), path.join(outDir, 'livekit-server'))
  copyFileSync(path.join(tmp, 'LICENSE'), path.join(outDir, 'livekit-LICENSE.txt'))
  chmodSync(path.join(outDir, 'livekit-server'), 0o755)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
console.log(`livekit ${livekit.version} (${target}) -> ${outDir}`)

// tini: a single static binary.
const tini = readLock('tini', target)
copyFileSync(await fetchPinned(tini.file), path.join(outDir, 'tini'))
chmodSync(path.join(outDir, 'tini'), 0o755)
console.log(`tini ${tini.version} (${target}) -> ${outDir}`)
