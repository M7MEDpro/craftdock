import { useState, useRef, useEffect } from 'react'
import { Search, Minus, Square, X, Play, ChevronDown } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'
import { CraftDockVoxelLogo } from './PixelArt'

export function TitleBar() {
  const {
    workspaces,
    activeWorkspaceId,
    alts,
    servers,
    networks,
    runtimeStates,
    nav,
    setCommandPaletteOpen,
    quickLaunchAlt
  } = useAppStore()
  const [altMenuOpen, setAltMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAltMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId)
  const activeServer =
    nav.kind === 'server'
      ? servers.find((s) => s.id === nav.serverId)
      : servers.find(
          (s) => s.workspaceId === activeWorkspaceId && runtimeStates[s.id]?.status === 'running'
        )
  const activeNetwork =
    nav.kind === 'network' ? networks.find((n) => n.id === nav.networkId) : undefined

  const breadcrumb =
    nav.kind === 'server' && activeServer
      ? activeServer.name
      : nav.kind === 'network' && activeNetwork
        ? activeNetwork.name
        : nav.kind === 'alts'
          ? 'Client & Alts'
          : nav.kind === 'watchers'
            ? 'Watchers'
            : nav.kind === 'cache'
              ? 'JAR Cache'
              : nav.kind === 'agents'
                ? 'AI Agents'
                : nav.kind === 'settings'
                  ? 'Settings'
                  : 'Overview'

  const targetAddress =
    activeServer && activeServer.kind === 'local'
      ? `127.0.0.1:${activeServer.port}`
      : activeServer?.remote?.host
        ? `${activeServer.remote.host}:${activeServer.port}`
        : undefined

  return (
    <header className="titlebar-drag h-11 shrink-0 flex items-center justify-between pl-4 pr-0 bg-[var(--cd-frame)] border-b border-[var(--cd-border)] select-none">
      {/* Left Brand Wordmark + Hairline Breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0">
        <CraftDockVoxelLogo size={19} />
        <span className="font-display text-[14.5px] font-bold tracking-tight text-[var(--cd-accent)]">
          CraftDock
        </span>
        <span className="w-px h-3.5 bg-[var(--cd-border-strong)] mx-0.5" />
        <span className="text-[12px] text-[var(--cd-muted)] truncate max-w-[140px]">
          {activeWs?.name || 'Workspace'}
        </span>
        <span className="text-[var(--cd-border-strong)] text-xs">/</span>
        <span className="text-[12px] text-[var(--cd-text-secondary)] font-medium truncate max-w-[180px]">
          {breadcrumb}
        </span>
      </div>

      {/* Right Pill Search + Alt Quick Launch + Window Controls */}
      <div className="titlebar-no-drag flex items-center h-full">
        <div className="relative mr-2" ref={menuRef}>
          <button
            onClick={() => setAltMenuOpen((v) => !v)}
            className="flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-[var(--cd-surface)] hover:bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-[11.5px] text-[var(--cd-text-secondary)] transition-colors cursor-pointer"
            title="Quick-launch a dev alt account"
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: 'var(--cd-accent)' }}
            />
            <span>{alts[0]?.username || 'Alt'}</span>
            <ChevronDown className="w-3 h-3 text-[var(--cd-muted)]" />
          </button>

          {altMenuOpen && (
            <div className="absolute right-0 top-8 w-60 rounded-lg bg-[var(--cd-elevated)] border border-[var(--cd-border-strong)] shadow-2xl py-1.5 z-50">
              <div className="px-3 py-1 text-[9.5px] font-mono-code uppercase tracking-wider text-[var(--cd-muted)] border-b border-[var(--cd-border)]">
                {targetAddress ? `Join ${targetAddress}` : 'Launch client'}
              </div>
              {alts.map((alt) => (
                <button
                  key={alt.id}
                  onClick={() => {
                    setAltMenuOpen(false)
                    void quickLaunchAlt(alt.id, targetAddress)
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-1.5 hover:bg-[var(--cd-hover)] text-left transition-colors cursor-pointer"
                >
                  <span className="flex-1 text-xs font-medium text-[var(--cd-text)] truncate">
                    {alt.username}
                  </span>
                  {alt.tag && (
                    <span className="text-[9.5px] font-mono-code text-[var(--cd-muted)]">
                      {alt.tag}
                    </span>
                  )}
                  <Play className="w-2.5 h-2.5 text-[var(--cd-accent)] fill-current shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={() => setCommandPaletteOpen(true)}
          className="flex items-center gap-2 px-3 h-7 mr-3 rounded-full bg-[var(--cd-surface)] hover:bg-[var(--cd-elevated)] border border-[var(--cd-border-strong)] text-[11.5px] text-[var(--cd-text-secondary)] transition-colors cursor-pointer"
        >
          <Search className="w-3 h-3 shrink-0 text-[var(--cd-muted)]" />
          <span>Search</span>
          <kbd className="font-mono-code text-[9.5px] px-1 rounded bg-[var(--cd-frame)] border border-[var(--cd-border)] text-[var(--cd-muted)]">
            /
          </kbd>
        </button>

        <div className="flex items-center h-full border-l border-[var(--cd-border)]">
          <button
            onClick={() => void window.craftdock.window.minimize()}
            className="w-10 h-full flex items-center justify-center hover:bg-[var(--cd-hover)] text-[var(--cd-muted)] hover:text-[var(--cd-text)] transition-colors cursor-pointer"
            aria-label="Minimize"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => void window.craftdock.window.maximize()}
            className="w-10 h-full flex items-center justify-center hover:bg-[var(--cd-hover)] text-[var(--cd-muted)] hover:text-[var(--cd-text)] transition-colors cursor-pointer"
            aria-label="Maximize"
          >
            <Square className="w-3 h-3" />
          </button>
          <button
            onClick={() => void window.craftdock.window.close()}
            className="w-10 h-full flex items-center justify-center hover:bg-[var(--cd-danger)] text-[var(--cd-muted)] hover:text-white transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  )
}
