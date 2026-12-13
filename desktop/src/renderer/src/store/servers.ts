// Saved servers: every server this device has joined, for the server rail and the join screen.
// - Kept in localStorage under `nexo:servers`, in the order they were added (the rail's order).
// - A server is added (or its name and address refreshed) on every bootstrap, so the list fills in by
//   itself, including the server an older app version was already using.
// - Logins are separate (store/logins.ts): removing a server from the list keeps its saved login, so adding
//   it again signs straight back in. "Log out of this device" forgets the login and removes it here too.
import { create } from 'zustand'
import { SWATCHES } from '../lib/colors'

const KEY_SERVERS = 'nexo:servers'
/** Plenty for a group of friends; stops a broken caller from growing localStorage forever. */
export const MAX_SAVED_SERVERS = 50

export interface SavedServer {
  /** Normalized address (lib/url.ts normalizeServerUrl): the list's key. */
  url: string
  /** The server's name, from its last bootstrap. */
  name: string
  /** Permanent server id, when the server sends one: the same server under a new address keeps one entry. */
  serverId?: string
  /** When this device last connected to it (ms). */
  lastUsedAt: number
}

interface ServersState {
  servers: SavedServer[]
}

function isSavedServer(v: unknown): v is SavedServer {
  if (!v || typeof v !== 'object') return false
  const s = v as Record<string, unknown>
  return (
    typeof s.url === 'string' &&
    s.url.length > 0 &&
    typeof s.name === 'string' &&
    typeof s.lastUsedAt === 'number' &&
    (s.serverId === undefined || typeof s.serverId === 'string')
  )
}

function readList(): SavedServer[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY_SERVERS) ?? '[]') as unknown
    return Array.isArray(parsed) ? parsed.filter(isSavedServer).slice(0, MAX_SAVED_SERVERS) : []
  } catch {
    return []
  }
}

function writeList(servers: SavedServer[]): void {
  try {
    localStorage.setItem(KEY_SERVERS, JSON.stringify(servers))
  } catch (err) {
    console.warn('[nexo] could not save the server list', err)
  }
}

export const useServers = create<ServersState>()(() => ({ servers: readList() }))

function update(fn: (servers: SavedServer[]) => SavedServer[]): void {
  const next = fn(useServers.getState().servers)
  if (next === useServers.getState().servers) return
  useServers.setState({ servers: next })
  writeList(next)
}

/**
 * After a bootstrap: add the server, or refresh its name, address and last use. Matched by server id first
 * (the same server reached through another address), then by address.
 */
export function rememberServer(url: string, name: string, serverId?: string): void {
  update((servers) => {
    const i = servers.findIndex((s) => (serverId && s.serverId === serverId) || s.url === url)
    const entry: SavedServer = { url, name: name || 'Nexo', lastUsedAt: Date.now(), ...(serverId ? { serverId } : {}) }
    if (i < 0) return [...servers, entry].slice(-MAX_SAVED_SERVERS)
    // Drop any other entry for the same address (an older one saved before the id was known).
    return servers.flatMap((s, j) => (j === i ? [entry] : s.url === url ? [] : [s]))
  })
}

/** Remove a server from the list. Its saved login stays (see the top of this file). */
export function forgetServer(url: string): void {
  update((servers) => (servers.some((s) => s.url === url) ? servers.filter((s) => s.url !== url) : servers))
}

/** The saved entry for an address, if any. */
export function savedServer(url: string | null): SavedServer | null {
  if (!url) return null
  return useServers.getState().servers.find((s) => s.url === url) ?? null
}

/** A stable badge color for a server (by id, else address), from the profile palette. */
export function serverColor(server: Pick<SavedServer, 'url' | 'serverId'>): string {
  const key = server.serverId ?? server.url
  let h = 0
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return SWATCHES[h % SWATCHES.length]
}
