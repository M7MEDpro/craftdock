import { lazy, Suspense, useEffect } from 'react'
import { useAppStore } from './store/useAppStore'
import { TitleBar } from './components/TitleBar'
import { Sidebar } from './components/Sidebar'
import { StatusBar } from './components/StatusBar'
import { ToastContainer } from './components/ToastContainer'
import { CommandPalette } from './components/CommandPalette'
import { CreateServerModal } from './components/CreateServerModal'
import { CreateNetworkModal } from './components/CreateNetworkModal'
import { CreateWorkspaceModal } from './components/CreateWorkspaceModal'
import { OverviewView } from './views/OverviewView'

// Lazy-load secondary views so initial boot stays fast and lightweight
const ServerWorkspace = lazy(() =>
  import('./views/ServerWorkspace').then((m) => ({ default: m.ServerWorkspace }))
)
const NetworkWorkspace = lazy(() =>
  import('./views/NetworkWorkspace').then((m) => ({ default: m.NetworkWorkspace }))
)
const ClientAltsView = lazy(() =>
  import('./views/ClientAltsView').then((m) => ({ default: m.ClientAltsView }))
)
const WatchersView = lazy(() =>
  import('./views/WatchersView').then((m) => ({ default: m.WatchersView }))
)
const VersionCacheView = lazy(() =>
  import('./views/VersionCacheView').then((m) => ({ default: m.VersionCacheView }))
)
const AgentBridgeView = lazy(() =>
  import('./views/AgentBridgeView').then((m) => ({ default: m.AgentBridgeView }))
)
const SettingsView = lazy(() =>
  import('./views/SettingsView').then((m) => ({ default: m.SettingsView }))
)

export default function App() {
  const {
    ready,
    init,
    nav,
    servers,
    networks,
    activeDownload,
    setCommandPaletteOpen,
    setNav,
    restartServer,
    commandPaletteOpen
  } = useAppStore()

  useEffect(() => {
    void init()
    const hash = window.location.hash.replace(/^#/, '')
    if (hash === 'agents' || hash === 'alts' || hash === 'watchers' || hash === 'cache' || hash === 'settings') {
      setNav({ kind: hash })
    }
  }, [init, setNav])

  // Global keyboard shortcuts: Ctrl+K or / (palette), Ctrl+Shift+R (restart active server), Esc
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandPaletteOpen(!commandPaletteOpen)
      } else if (e.key === '/' && !inInput && !commandPaletteOpen) {
        e.preventDefault()
        setCommandPaletteOpen(true)
      } else if (e.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false)
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'r') {
        if (nav.kind === 'server') {
          e.preventDefault()
          void restartServer(nav.serverId)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [commandPaletteOpen, setCommandPaletteOpen, nav, restartServer])

  const selectedServer =
    nav.kind === 'server' ? servers.find((s) => s.id === nav.serverId) : undefined
  const selectedNetwork =
    nav.kind === 'network' ? networks.find((n) => n.id === nav.networkId) : undefined

  return (
    <div className="h-screen w-screen flex flex-col bg-[var(--cd-canvas)] text-[var(--cd-text)] overflow-hidden">
      <TitleBar />

      {/* Active JAR download banner */}
      {activeDownload && (
        <div className="shrink-0 h-7 px-4 bg-[var(--cd-elevated)] border-b border-[var(--cd-border)] flex items-center gap-3 text-[11px]">
          <span className="font-mono-code text-[var(--cd-accent)]">
            {activeDownload.percent}%
          </span>
          <span className="text-[var(--cd-text-secondary)] truncate">
            {activeDownload.message || `Downloading ${activeDownload.software} ${activeDownload.version}…`}
          </span>
          <div className="flex-1 max-w-xs h-1.5 rounded-full bg-[var(--cd-border)] overflow-hidden ml-auto">
            <div
              className="h-full bg-[var(--cd-accent)] transition-all duration-150"
              style={{ width: `${activeDownload.percent}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-hidden bg-[var(--cd-canvas)]">
          {!ready ? (
            <div className="h-full flex items-center justify-center text-xs text-[var(--cd-muted)]">
              Loading CraftDock…
            </div>
          ) : (
            <Suspense
              fallback={
                <div className="h-full flex items-center justify-center text-xs font-mono-code text-[var(--cd-muted)]">
                  Loading view…
                </div>
              }
            >
              {nav.kind === 'overview' ? (
                <OverviewView />
              ) : nav.kind === 'server' && selectedServer ? (
                <ServerWorkspace
                  server={selectedServer}
                  initialTab={nav.tab}
                  initialConfigPath={nav.openConfigPath}
                />
              ) : nav.kind === 'network' && selectedNetwork ? (
                <NetworkWorkspace network={selectedNetwork} />
              ) : nav.kind === 'alts' ? (
                <ClientAltsView />
              ) : nav.kind === 'watchers' ? (
                <WatchersView />
              ) : nav.kind === 'cache' ? (
                <VersionCacheView />
              ) : nav.kind === 'agents' ? (
                <AgentBridgeView />
              ) : nav.kind === 'settings' ? (
                <SettingsView />
              ) : (
                <OverviewView />
              )}
            </Suspense>
          )}
        </main>
      </div>

      <StatusBar />

      <CommandPalette />
      <CreateServerModal />
      <CreateNetworkModal />
      <CreateWorkspaceModal />
      <ToastContainer />
    </div>
  )
}
