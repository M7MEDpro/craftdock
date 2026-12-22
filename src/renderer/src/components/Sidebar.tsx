import { useState, useRef, useEffect } from 'react'
import {
  Home,
  Gamepad2,
  Eye,
  Archive,
  Plug,
  Settings,
  Plus,
  Server,
  Network,
  Globe,
  RotateCw,
  Play,
  Square,
  ChevronsUpDown,
  Check,
  Trash2,
  FolderPlus,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown
} from 'lucide-react'
import clsx from 'clsx'
import { useAppStore } from '../store/useAppStore'
import type { ServerStatus } from '@shared/types'

function statusLedStyle(status: ServerStatus): React.CSSProperties {
  switch (status) {
    case 'running':
      return { backgroundColor: 'var(--cd-online)' }
    case 'starting':
    case 'restarting':
      return { backgroundColor: 'var(--cd-warn)' }
    case 'stopping':
      return { backgroundColor: '#f97316' }
    case 'error':
      return { backgroundColor: 'var(--cd-danger)' }
    default:
      return { backgroundColor: '#3f434e' }
  }
}

export function Sidebar() {
  const {
    workspaces,
    activeWorkspaceId,
    servers,
    networks,
    runtimeStates,
    runningClients,
    nav,
    setNav,
    switchWorkspace,
    setCreateWorkspaceOpen,
    openCreateServer,
    setCreateNetworkOpen,
    startServer,
    stopServer,
    restartServer,
    refreshState,
    pushToast
  } = useAppStore()

  const [wsOpen, setWsOpen] = useState(false)
  const [collapsedNets, setCollapsedNets] = useState<Record<string, boolean>>({})
  const wsRef = useRef<HTMLDivElement>(null)

  const toggleNetFolder = (id: string) => {
    setCollapsedNets((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wsRef.current && !wsRef.current.contains(e.target as Node)) setWsOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0]
  const wsServers = servers.filter((s) => s.workspaceId === activeWorkspaceId)
  const wsNetworks = networks.filter((n) => n.workspaceId === activeWorkspaceId)
  const standaloneServers = wsServers.filter((s) => !s.networkId)

  const handleDeleteWorkspace = async (e: React.MouseEvent, id: string, name: string) => {
    e.stopPropagation()
    const res = await window.craftdock.workspace.delete(id)
    if (!res.ok) {
      pushToast({ type: 'error', title: 'Cannot delete workspace', message: res.error })
      return
    }
    await refreshState()
    setNav({ kind: 'overview' })
    pushToast({ type: 'info', title: `Deleted workspace "${name}"` })
  }

  return (
    <aside className="w-[220px] shrink-0 flex flex-col bg-[var(--cd-frame)] border-r border-[var(--cd-border)] h-full overflow-hidden">
      {/* Minimal Workspace Switcher */}
      <div className="px-2 py-2 border-b border-[var(--cd-border)] relative" ref={wsRef}>
        <button
          onClick={() => setWsOpen((v) => !v)}
          className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[var(--cd-surface)] transition-colors cursor-pointer"
        >
          <span className="w-5 h-5 rounded bg-[var(--cd-accent-soft)] border border-[var(--cd-accent)]/35 flex items-center justify-center text-[10px] font-bold text-[var(--cd-accent)] shrink-0">
            {(activeWs?.name || 'W')[0].toUpperCase()}
          </span>
          <div className="flex-1 min-w-0 text-left">
            <div className="text-[12px] font-medium text-[var(--cd-text)] truncate leading-tight">
              {activeWs?.name || 'Workspace'}
            </div>
            <div className="text-[10px] font-mono-code text-[var(--cd-muted)] leading-tight tabular-nums">
              {wsServers.length} srv · {wsNetworks.length} net
            </div>
          </div>
          <ChevronsUpDown className="w-3.5 h-3.5 text-[var(--cd-muted)] shrink-0" />
        </button>

        {wsOpen && (
          <div className="absolute left-2 right-2 top-[48px] rounded-md bg-[var(--cd-elevated)] border border-[var(--cd-border-strong)] shadow-2xl py-1 z-50">
            <div className="px-2.5 py-1 text-[9.5px] font-mono-code uppercase tracking-wider text-[var(--cd-muted)]">
              Workspaces
            </div>
            <div className="max-h-56 overflow-y-auto">
              {workspaces.map((ws) => {
                const count = servers.filter((s) => s.workspaceId === ws.id).length
                const running = servers.filter(
                  (s) => s.workspaceId === ws.id && runtimeStates[s.id]?.status === 'running'
                ).length
                const isActive = ws.id === activeWorkspaceId
                return (
                  <div
                    key={ws.id}
                    onClick={() => {
                      setWsOpen(false)
                      if (!isActive) void switchWorkspace(ws.id)
                    }}
                    className={clsx(
                      'group flex items-center gap-2 px-2.5 py-1.5 mx-1 rounded cursor-pointer transition-colors',
                      isActive
                        ? 'bg-[var(--cd-accent-soft)] text-[var(--cd-text)]'
                        : 'hover:bg-[var(--cd-hover)] text-[var(--cd-text-secondary)]'
                    )}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--cd-muted)] shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-medium truncate">{ws.name}</div>
                      <div className="text-[10px] font-mono-code text-[var(--cd-muted)] tabular-nums">
                        {count} srv{running > 0 ? ` · ${running} live` : ''}
                      </div>
                    </div>
                    {isActive && <Check className="w-3 h-3 text-[var(--cd-text)] shrink-0" />}
                    {!isActive && workspaces.length > 1 && (
                      <button
                        onClick={(e) => void handleDeleteWorkspace(e, ws.id, ws.name)}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-[var(--cd-danger-soft)] text-[var(--cd-muted)] hover:text-[var(--cd-danger)] cursor-pointer"
                        title="Delete workspace"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            <div className="border-t border-[var(--cd-border)] mt-1 pt-1 px-1">
              <button
                onClick={() => {
                  setWsOpen(false)
                  setCreateWorkspaceOpen(true)
                }}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs font-medium text-[var(--cd-text-secondary)] hover:text-[var(--cd-text)] hover:bg-[var(--cd-hover)] transition-colors cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>New Workspace</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Primary Navigation */}
      <nav className="p-2 space-y-0.5">
        <NavItem
          icon={<Home className="w-3.5 h-3.5" />}
          label="Overview"
          active={nav.kind === 'overview'}
          onClick={() => setNav({ kind: 'overview' })}
        />
        <NavItem
          icon={<Gamepad2 className="w-3.5 h-3.5" />}
          label="Client & Alts"
          badge={runningClients.length > 0 ? `${runningClients.length}` : undefined}
          active={nav.kind === 'alts'}
          onClick={() => setNav({ kind: 'alts' })}
        />
        <NavItem
          icon={<Eye className="w-3.5 h-3.5" />}
          label="Watchers"
          active={nav.kind === 'watchers'}
          onClick={() => setNav({ kind: 'watchers' })}
        />
        <NavItem
          icon={<Archive className="w-3.5 h-3.5" />}
          label="JAR Cache"
          active={nav.kind === 'cache'}
          onClick={() => setNav({ kind: 'cache' })}
        />
        <NavItem
          icon={<Plug className="w-3.5 h-3.5" />}
          label="AI Agents"
          active={nav.kind === 'agents'}
          onClick={() => setNav({ kind: 'agents' })}
        />
        <NavItem
          icon={<Settings className="w-3.5 h-3.5" />}
          label="Settings"
          active={nav.kind === 'settings'}
          onClick={() => setNav({ kind: 'settings' })}
        />
      </nav>

      {/* Fleet Explorer */}
      <div className="flex-1 overflow-y-auto px-2 pt-3 pb-3 space-y-5 border-t border-[var(--cd-border)]">
        {/* Networks */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1">
            <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--cd-muted)]">
              Networks
            </span>
            <button
              onClick={() => setCreateNetworkOpen(true)}
              className="p-0.5 rounded hover:bg-[var(--cd-elevated)] text-[var(--cd-muted)] hover:text-[var(--cd-text)] cursor-pointer"
              title="New Proxy Network"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          {wsNetworks.length === 0 ? (
            <button
              onClick={() => setCreateNetworkOpen(true)}
              className="w-full px-2 py-1 text-[11px] text-[var(--cd-muted)] hover:text-[var(--cd-text-secondary)] text-left cursor-pointer rounded hover:bg-[var(--cd-surface)]"
            >
              No networks
            </button>
          ) : (
            <div className="space-y-0.5">
              {wsNetworks.map((net) => {
                const netServers = wsServers.filter((s) => s.networkId === net.id)
                const anyRunning = netServers.some(
                  (s) => runtimeStates[s.id]?.status === 'running'
                )
                const isExpanded = !collapsedNets[net.id]
                return (
                  <div key={net.id}>
                    <div
                      className={clsx(
                        'w-full flex items-center gap-1.5 px-1.5 py-1.5 rounded text-xs font-medium transition-colors',
                        nav.kind === 'network' && nav.networkId === net.id
                          ? 'bg-[var(--cd-accent-soft)] text-[var(--cd-text)]'
                          : 'text-[var(--cd-text-secondary)] hover:bg-[var(--cd-surface)]'
                      )}
                    >
                      <button
                        onClick={() => toggleNetFolder(net.id)}
                        className="p-0.5 rounded hover:bg-[var(--cd-hover)] text-[var(--cd-muted)] cursor-pointer shrink-0"
                        title={isExpanded ? 'Collapse network folder' : 'Expand network folder'}
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-3 h-3" />
                        ) : (
                          <ChevronRight className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        onClick={() => setNav({ kind: 'network', networkId: net.id })}
                        className="flex-1 flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
                      >
                        {isExpanded ? (
                          <FolderOpen className="w-3.5 h-3.5 text-[var(--cd-accent)] shrink-0" />
                        ) : (
                          <Folder className="w-3.5 h-3.5 text-[var(--cd-accent)] shrink-0" />
                        )}
                        <span className="flex-1 truncate">{net.name}</span>
                        <span className="text-[10px] font-mono-code text-[var(--cd-muted)] tabular-nums">
                          {netServers.length}
                        </span>
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: anyRunning ? 'var(--cd-online)' : '#3f434e' }}
                        />
                      </button>
                    </div>
                    {isExpanded && (
                      <div className="border-l border-[var(--cd-border)] ml-3.5 pl-1 mt-0.5 space-y-0.5">
                        {netServers.map((srv) => (
                          <ServerSidebarRow
                            key={srv.id}
                            name={srv.name}
                            software={srv.software}
                            version={srv.version}
                            port={srv.port}
                            kind={srv.kind}
                            role={srv.role}
                            status={runtimeStates[srv.id]?.status || 'stopped'}
                            active={nav.kind === 'server' && nav.serverId === srv.id}
                            onSelect={() => setNav({ kind: 'server', serverId: srv.id })}
                            onStart={() => void startServer(srv.id)}
                            onStop={() => void stopServer(srv.id)}
                            onRestart={() => void restartServer(srv.id)}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Standalone Servers */}
        <div>
          <div className="flex items-center justify-between px-2 mb-1">
            <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--cd-muted)]">
              Servers
            </span>
            <button
              onClick={() => openCreateServer('new')}
              className="p-0.5 rounded hover:bg-[var(--cd-elevated)] text-[var(--cd-muted)] hover:text-[var(--cd-text)] cursor-pointer"
              title="Add Server"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          {standaloneServers.length === 0 ? (
            <button
              onClick={() => openCreateServer('new')}
              className="w-full px-2 py-1 text-[11px] text-[var(--cd-muted)] hover:text-[var(--cd-text-secondary)] text-left cursor-pointer rounded hover:bg-[var(--cd-surface)]"
            >
              No servers
            </button>
          ) : (
            <div className="space-y-0.5">
              {standaloneServers.map((srv) => (
                <ServerSidebarRow
                  key={srv.id}
                  name={srv.name}
                  software={srv.software}
                  version={srv.version}
                  port={srv.port}
                  kind={srv.kind}
                  status={runtimeStates[srv.id]?.status || 'stopped'}
                  active={nav.kind === 'server' && nav.serverId === srv.id}
                  onSelect={() => setNav({ kind: 'server', serverId: srv.id })}
                  onStart={() => void startServer(srv.id)}
                  onStop={() => void stopServer(srv.id)}
                  onRestart={() => void restartServer(srv.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}

function NavItem({
  icon,
  label,
  badge,
  active,
  onClick
}: {
  icon: React.ReactNode
  label: string
  badge?: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        'w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded text-[12px] font-medium transition-colors cursor-pointer border-l-2',
        active
          ? 'bg-[var(--cd-accent-soft)] border-[var(--cd-accent)] text-[var(--cd-text)]'
          : 'border-transparent text-[var(--cd-muted)] hover:text-[var(--cd-text-secondary)] hover:bg-[var(--cd-surface)]'
      )}
    >
      <span className={active ? 'text-[var(--cd-accent)]' : ''}>{icon}</span>
      <span className="flex-1 text-left">{label}</span>
      {badge && (
        <span className="text-[10px] font-mono-code px-1.5 rounded bg-[var(--cd-elevated)] text-[var(--cd-text-secondary)] tabular-nums">
          {badge}
        </span>
      )}
    </button>
  )
}

function ServerSidebarRow({
  name,
  software,
  version,
  port,
  kind,
  role,
  status,
  active,
  onSelect,
  onStart,
  onStop,
  onRestart
}: {
  name: string
  software: string
  version: string
  port: number
  kind: 'local' | 'remote'
  role?: 'proxy' | 'backend'
  status: ServerStatus
  active: boolean
  onSelect: () => void
  onStart: () => void
  onStop: () => void
  onRestart: () => void
}) {
  const isBusy = status === 'running' || status === 'starting' || status === 'restarting'
  return (
    <div
      onClick={onSelect}
      className={clsx(
        'group flex items-center gap-2 px-2 py-1.5 rounded text-[12px] cursor-pointer transition-colors',
        active
          ? 'bg-[var(--cd-accent-soft)] text-[var(--cd-text)]'
          : 'text-[var(--cd-text-secondary)] hover:bg-[var(--cd-surface)]'
      )}
    >
      <span
        className={clsx('w-1.5 h-1.5 rounded-full shrink-0', (status === 'starting' || status === 'restarting') && 'animate-pulse')}
        style={statusLedStyle(status)}
      />
      {kind === 'remote' ? (
        <Globe className="w-3 h-3 text-[var(--cd-info)] shrink-0" />
      ) : (
        <Server className="w-3 h-3 text-[var(--cd-muted)] shrink-0" />
      )}
      <div className="flex-1 min-w-0">
        <div className="truncate font-medium leading-tight">{name}</div>
        <div className="text-[9.5px] text-[var(--cd-muted)] font-mono-code tabular-nums leading-tight uppercase truncate">
          {software} · {version} · :{port}{role ? ` · ${role}` : ''}
        </div>
      </div>

      <div
        className="hidden group-hover:flex items-center gap-0.5 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onRestart}
          className="p-1 rounded hover:bg-[var(--cd-warn-soft)] text-[var(--cd-muted)] hover:text-[var(--cd-warn)] cursor-pointer"
          title="Restart server"
        >
          <RotateCw
            className={clsx('w-3 h-3', status === 'restarting' && 'animate-spin text-[var(--cd-warn)]')}
          />
        </button>
        {isBusy ? (
          <button
            onClick={onStop}
            className="p-1 rounded hover:bg-[var(--cd-danger-soft)] text-[var(--cd-muted)] hover:text-[var(--cd-danger)] cursor-pointer"
            title="Stop server"
          >
            <Square className="w-2.5 h-2.5 fill-current" />
          </button>
        ) : (
          <button
            onClick={onStart}
            className="p-1 rounded hover:bg-[var(--cd-online-soft)] text-[var(--cd-muted)] hover:text-[var(--cd-online)] cursor-pointer"
            title="Start server"
          >
            <Play className="w-3 h-3 fill-current" />
          </button>
        )}
      </div>
    </div>
  )
}
