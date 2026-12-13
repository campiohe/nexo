// The server rail: the far-left column of saved servers (store/servers.ts), one click to switch. Still one connection
// at a time: switching leaves the current server, and its voice call (asked first while in one).
// - The current server is marked by a pill on the left edge and a squarer badge; it is shown even before its first
//   bootstrap has added it to the saved list.
// - Right-click (or the context-menu key) on a badge: copy its address, remove it from the list (not the current one:
//   it would come straight back on the next bootstrap). Removing keeps the saved login.
// - "+" at the end of the list: the join screen with an empty address.
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { useApp } from '../store/app'
import { forgetServer, useServers, type SavedServer } from '../store/servers'
import { useVoice } from '../voice/session'
import { toast } from '../lib/toast'
import { useT } from '../i18n'
import { ServerBadge } from './ServerBadge'
import { Floating } from './Floating'
import { ConfirmDialog } from './Modal'
import { PlusIcon } from './icons'
import '../styles/serverRail.css'

const BADGE_SIZE = 44

/** How the user last interacted, for where focus goes when the menu closes (same idea as Modal.tsx). */
let lastInput: 'keyboard' | 'pointer' = 'keyboard'
window.addEventListener('pointerdown', () => (lastInput = 'pointer'), true)
window.addEventListener('keydown', () => (lastInput = 'keyboard'), true)

type RailServer = Pick<SavedServer, 'url' | 'name' | 'serverId'>

interface MenuState {
  server: RailServer
  x: number
  y: number
  /** The badge it was opened from: focus goes back there when the menu closes from the keyboard. */
  trigger: HTMLElement
}

function inVoiceCall(): boolean {
  const v = useVoice.getState()
  return !!v.channelId && (v.status === 'connecting' || v.status === 'connected' || v.status === 'reconnecting')
}

function switchTo(url: string): void {
  useApp
    .getState()
    .switchServer(url)
    .catch((err) => toast(err, 'error'))
}

export function ServerRail() {
  const t = useT()
  const saved = useServers((s) => s.servers)
  const currentUrl = useApp((s) => s.serverUrl)
  const currentName = useApp((s) => s.serverName)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [confirming, setConfirming] = useState<RailServer | null>(null)

  // Normally the bootstrap has already saved the current server; until then it still gets its badge, at the end
  // (where rememberServer will put it).
  const servers: RailServer[] =
    currentUrl && !saved.some((s) => s.url === currentUrl) ? [...saved, { url: currentUrl, name: currentName }] : saved

  function pick(server: RailServer) {
    if (server.url === currentUrl) return
    if (inVoiceCall()) setConfirming(server)
    else switchTo(server.url)
  }

  function openMenu(e: MouseEvent<HTMLButtonElement>, server: RailServer) {
    e.preventDefault()
    // The context-menu key fires at the element, not the pointer: open next to the badge then.
    const r = e.currentTarget.getBoundingClientRect()
    const atPointer = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    setMenu({
      server,
      x: atPointer ? e.clientX : r.right,
      y: atPointer ? e.clientY : r.top,
      trigger: e.currentTarget,
    })
  }

  return (
    <nav className="server-rail" aria-label={t('Servers')}>
      <ul className="server-rail-list">
        {servers.map((server) => {
          const current = server.url === currentUrl
          return (
            <li key={server.url} className={`server-rail-item ${current ? 'is-current' : ''}`}>
              <button
                type="button"
                className="server-rail-btn"
                onClick={() => pick(server)}
                onContextMenu={(e) => openMenu(e, server)}
                aria-current={current ? 'true' : undefined}
                aria-label={server.name}
                // Two lines: the name, then the address (user content, nothing to translate).
                title={`${server.name}\n${server.url}`}
              >
                <ServerBadge server={server} size={BADGE_SIZE} className="server-rail-badge" />
              </button>
            </li>
          )
        })}
        <li className="server-rail-item is-add">
          <button
            type="button"
            className="server-rail-btn server-rail-add"
            onClick={() => useApp.getState().addServer()}
            aria-label={t('Add a server')}
            title={t('Add a server')}
          >
            <PlusIcon size={22} />
          </button>
        </li>
      </ul>
      {menu && (
        <ServerMenu
          key={`${menu.server.url}:${menu.x}:${menu.y}`}
          menu={menu}
          isCurrent={menu.server.url === currentUrl}
          onClose={() => setMenu(null)}
        />
      )}
      {confirming && (
        <ConfirmDialog
          title={t('Switch to {server}?', { server: confirming.name })}
          message={<LeaveCallMessage />}
          confirmLabel={t('Switch server')}
          onClose={() => setConfirming(null)}
          onConfirm={() => {
            setConfirming(null)
            switchTo(confirming.url)
          }}
        />
      )}
    </nav>
  )
}

function LeaveCallMessage() {
  const t = useT()
  const channelId = useVoice((s) => s.channelId)
  const channel = useApp((s) => s.channels.find((c) => c.id === channelId)?.name ?? null)
  return channel
    ? t.rich("You're in <b>{channel}</b>. Switching servers leaves the call.", { channel, b: (c) => <strong>{c}</strong> })
    : t("You're in a voice call. Switching servers leaves it.")
}

/** The badge's right-click menu, in a Floating card at the pointer. */
function ServerMenu({ menu, isCurrent, onClose }: { menu: MenuState; isCurrent: boolean; onClose(): void }) {
  const t = useT()
  const ref = useRef<HTMLDivElement>(null)
  const { server } = menu

  // The menu itself takes focus (no ring on an item after a right-click); arrow keys move into the items.
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [])

  function close() {
    const hadFocus = !!ref.current?.contains(document.activeElement)
    onClose()
    // Only for the keyboard: after a click, script focus would light the badge's focus ring (see Modal.tsx).
    if (hadFocus && lastInput === 'keyboard' && menu.trigger.isConnected) menu.trigger.focus({ preventScroll: true })
  }

  async function copyAddress() {
    close()
    try {
      await navigator.clipboard.writeText(server.url)
      toast(t('Address copied'), 'success')
    } catch {
      toast(t("Couldn't copy to the clipboard"), 'error')
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    const items = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    if (items.length === 0) return
    const i = items.indexOf(document.activeElement as HTMLElement)
    const next =
      e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : e.key === 'ArrowDown' ? (i + 1) % items.length : i <= 0 ? items.length - 1 : i - 1
    items[next].focus()
  }

  const anchor = { left: menu.x, right: menu.x, top: menu.y, bottom: menu.y }
  return (
    <Floating anchor={anchor} side="right" onClose={close} className="server-menu" label={t('Options for {name}', { name: server.name })}>
      <div
        ref={ref}
        className="server-menu-list"
        role="menu"
        aria-label={server.name}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        onContextMenu={(e) => e.preventDefault()}
      >
        <p className="server-menu-title" title={server.url}>
          {server.name}
        </p>
        <button type="button" role="menuitem" className="server-menu-item" onClick={() => void copyAddress()}>
          {t('Copy address')}
        </button>
        {!isCurrent && (
          <button
            type="button"
            role="menuitem"
            className="server-menu-item is-danger"
            onClick={() => {
              // Its badge goes away: focus can't go back to it.
              onClose()
              forgetServer(server.url)
            }}
          >
            {t('Remove from list')}
          </button>
        )}
      </div>
    </Floating>
  )
}
