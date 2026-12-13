// A saved server's badge: its initials on a color picked from its id (store/servers.ts serverColor).
// Servers have no icon of their own yet, so this is what the server rail and the join screen list show.
import { initials, inkOn } from '../lib/colors'
import { serverColor, type SavedServer } from '../store/servers'

export function ServerBadge({
  server,
  size = 40,
  className = '',
}: {
  server: Pick<SavedServer, 'url' | 'name' | 'serverId'>
  size?: number
  className?: string
}) {
  const bg = serverColor(server)
  return (
    <span
      className={`server-badge ${className}`}
      aria-hidden
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.38),
        background: bg,
        color: inkOn(bg),
      }}
    >
      {initials(server.name || 'Nexo')}
    </span>
  )
}
