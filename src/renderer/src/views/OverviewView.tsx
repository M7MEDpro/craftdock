import { useState, useEffect } from 'react'
import {
  Play,
  RotateCw,
  Square,
  Plus,
  FolderOpen,
  Folder,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  Users
} from 'lucide-react'
import clsx from 'clsx'
import { useAppStore } from '../store/useAppStore'
import { NightSkyBannerArt, PixelIcon, type PixelIconKind } from '../components/PixelArt'

export function OverviewView() {
  const {
    workspaces,
    activeWorkspaceId,
    servers,
    networks,
    watchers,
    alts,
    installedClientVersions,
    agentStatus,
    runtimeStates,
    setNav,
    openCreateServer,
    setCreateNetworkOpen,
    startServer,
    stopServer,
    restartServer,
    startNetwork,
    stopNetwork,
    restartNetwork,
    quickLaunchAlt
  } = useAppStore()

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId)
  const wsServers = servers.filter((s) => s.workspaceId === activeWorkspaceId)
  const wsNetworks = networks.filter((n) => n.workspaceId === activeWorkspaceId)
  const standaloneServers = wsServers.filter((s) => !s.networkId)
  const wsWatchers = watchers.filter((w) => w.workspaceId === activeWorkspaceId)
  const runningCount = wsServers.filter((s) => runtimeStates[s.id]?.status === 'running').length

  const [targetAddr, setTargetAddr] = useState('127.0.0.1:25565')
  const [collapsedNets, setCollapsedNets] = useState<Record<string, boolean>>({})

  // Auto-sync Quick Alt Launch address to the running (or first) server in this workspace
  useEffect(() => {
    const preferred =
      wsServers.find((s) => runtimeStates[s.id]?.status === 'running') ||
      wsServers.find((s) => s.role === 'proxy') ||
      wsServers[0]
    if (!preferred) return
    const host = preferred.kind === 'remote' ? preferred.remote?.host || '127.0.0.1' : '127.0.0.1'
    setTargetAddr(`${host}:${preferred.port}`)
  }, [activeWorkspaceId, wsServers.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const launchPair = async () => {
    for (const alt of alts.slice(0, 2)) {
      await quickLaunchAlt(alt.id, targetAddr.trim() || undefined)
    }
  }

  return (
    <div className="h-full overflow-y-auto bg-[var(--cd-canvas)]">
      {/* MIDNIGHT VOXEL HERO BANNER */}
      <section className="relative overflow-hidden border-b border-[var(--cd-border)] cd-hero-glow">
        {/* Right-side original pixel-art night scene */}
        <div className="absolute right-0 top-0 bottom-0 w-[56%] max-w-[620px] opacity-95 pointer-events-none">
          <NightSkyBannerArt />
        </div>

        {/* Left text */}
        <div className="relative z-10 px-8 py-6 max-w-[1280px]">
          <div className="flex items-center gap-2 mb-2.5">
            <span className="w-2 h-2 bg-[var(--cd-accent)] inline-block" />
            <span className="font-mono-code text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--cd-accent)]">
              {wsServers.length === 0
                ? 'Minecraft Dev Workspace'
                : `${wsServers.length} ${wsServers.length === 1 ? 'Server' : 'Servers'} · ${runningCount} Live`}
            </span>
          </div>

          <h1 className="leading-[1.02] tracking-tight flex flex-wrap items-baseline gap-x-3">
            <span className="font-display text-[42px] font-bold text-[var(--cd-text)]">
              Server
            </span>
            <span className="font-pixel text-[38px] font-bold text-[var(--cd-accent)]">
              dock.
            </span>
          </h1>

          <p className="mt-2.5 text-[13.5px] text-[var(--cd-muted)] max-w-lg leading-relaxed">
            {wsServers.length === 0
              ? 'Zero servers booted yet. Spin up a local instance, wire a proxy network, or connect an AI agent.'
              : `${wsServers.length} ${wsServers.length === 1 ? 'server' : 'servers'} in this workspace · ${runningCount} running right now. Pick up where you left off.`}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => openCreateServer('new')}
              className="flex items-center gap-1.5 h-8.5 px-4 rounded-lg cd-btn-primary text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.6]" />
              New Server
            </button>
            {wsServers.length > 0 && (
              <>
                <button
                  onClick={() => openCreateServer('import')}
                  className="flex items-center gap-1.5 h-8.5 px-3.5 rounded-lg cd-btn-subtle text-xs font-medium cursor-pointer"
                >
                  Import Folder
                </button>
                <button
                  onClick={() => setCreateNetworkOpen(true)}
                  className="flex items-center gap-1.5 h-8.5 px-3.5 rounded-lg cd-btn-subtle text-xs font-medium cursor-pointer"
                >
                  New Network
                </button>
              </>
            )}
            {activeWs?.rootDir && (
              <button
                onClick={() => void window.craftdock.shell.openPath(activeWs.rootDir)}
                className="ml-1 inline-flex items-center gap-1.5 text-[11px] font-mono-code text-[var(--cd-muted)] hover:text-[var(--cd-accent)] transition-colors cursor-pointer"
                title={activeWs.rootDir}
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Open folder</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* MAIN CONTENT */}
      <div className="px-8 py-5 max-w-[1280px] space-y-4">
        {/* Section Header */}
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-[17px] font-bold tracking-tight text-[var(--cd-text)]">
            {wsServers.length > 0 ? 'My servers' : 'Quick start'}
          </h2>
          {wsServers.length > 0 && (
            <div className="flex items-center gap-2.5 text-[11px] font-mono-code">
              {wsNetworks.length > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-[var(--cd-surface)] border border-[var(--cd-border)] text-[var(--cd-text-secondary)]">
                  {wsNetworks.length} {wsNetworks.length === 1 ? 'network' : 'networks'}
                </span>
              )}
              <span className="text-[var(--cd-muted)] tabular-nums">
                {String(runningCount).padStart(2, '0')} / {String(wsServers.length).padStart(2, '0')}
              </span>
            </div>
          )}
        </div>

        {/* CARDS GRID */}
        {wsServers.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <VoxelActionCard
              icon="server"
              code="PAPER · PURPUR"
              title="Local Server"
              desc="Download Paper, Purpur, or Folia and accept EULA automatically."
              footer="Create server"
              onClick={() => openCreateServer('new')}
            />
            <VoxelActionCard
              icon="folder"
              code="EXISTING"
              title="Import Local Folder"
              desc="Auto-detect JAR, port, and properties without touching files."
              footer="Browse folder"
              onClick={() => openCreateServer('import')}
            />
            <VoxelActionCard
              icon="network"
              code="VELOCITY · BUNGEE"
              title="Proxy Network"
              desc="Pre-wired proxy folder with backends and forwarding secrets."
              footer="Wire network"
              onClick={() => setCreateNetworkOpen(true)}
            />
            <VoxelActionCard
              icon="remote"
              code="SFTP · PTERO"
              title="Remote Server"
              desc="Manage online servers over SFTP + RCON or Pterodactyl API."
              footer="Connect host"
              onClick={() => openCreateServer('remote')}
            />
            <VoxelActionCard
              icon="flame"
              code="HOT DEPLOY"
              title="Build Watchers"
              desc="Auto-copy fresh Gradle or Maven JARs and restart on build."
              footer={wsWatchers.length > 0 ? `${wsWatchers.length} active` : 'Configure watcher'}
              onClick={() => setNav({ kind: 'watchers' })}
            />
            <VoxelActionCard
              icon="code"
              code={`MCP :${agentStatus?.port || 47821}`}
              title="AI Agent Bridge"
              desc="Connect Claude Code, Cursor, Codex, or Antigravity via MCP."
              footer={agentStatus?.running ? 'Bridge online' : 'Configure bridge'}
              onClick={() => setNav({ kind: 'agents' })}
            />
          </div>
        ) : (
          <div className="space-y-5">
            {/* Collapsible Network Folders */}
            {wsNetworks.map((net) => {
              const netServers = wsServers.filter((s) => s.networkId === net.id)
              const isExpanded = !collapsedNets[net.id]
              const netRunning = netServers.filter((s) => runtimeStates[s.id]?.status === 'running').length
              return (
                <div key={net.id} className="rounded-xl border border-[var(--cd-border)] bg-[var(--cd-surface)]/50 overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--cd-border)] bg-[var(--cd-surface)]">
                    <button
                      onClick={() => setCollapsedNets((p) => ({ ...p, [net.id]: !p[net.id] }))}
                      className="flex items-center gap-2 text-left cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5 text-[var(--cd-muted)]" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--cd-muted)]" />
                      )}
                      {isExpanded ? (
                        <FolderOpen className="w-4 h-4 text-[var(--cd-accent)]" />
                      ) : (
                        <Folder className="w-4 h-4 text-[var(--cd-accent)]" />
                      )}
                      <span className="font-display text-[14px] font-bold text-[var(--cd-text)]">
                        {net.name}
                      </span>
                      <span className="font-mono-code text-[10px] px-1.5 py-0.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-[var(--cd-muted)] uppercase">
                        {net.proxyType}
                      </span>
                      <span className="font-mono-code text-[10.5px] text-[var(--cd-muted)] tabular-nums">
                        {netRunning}/{netServers.length} online
                      </span>
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => void startNetwork(net.id)}
                        className="h-6.5 px-2.5 rounded bg-[var(--cd-online-soft)] text-[11px] font-medium text-[var(--cd-online)] cursor-pointer"
                      >
                        Start All
                      </button>
                      <button
                        onClick={() => void restartNetwork(net.id)}
                        className="flex items-center gap-1 h-6.5 px-2.5 rounded cd-btn-primary text-[11px] font-semibold cursor-pointer"
                      >
                        <RotateCw className="w-3 h-3" />
                        Restart All
                      </button>
                      <button
                        onClick={() => void stopNetwork(net.id)}
                        className="h-6.5 px-2.5 rounded bg-[var(--cd-danger-soft)] text-[11px] font-medium text-[var(--cd-danger)] cursor-pointer"
                      >
                        Stop All
                      </button>
                    </div>
                  </div>
                  {isExpanded && (
                    <div className="p-3.5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {netServers.map((srv) => {
                        const st = runtimeStates[srv.id]?.status || 'stopped'
                        const isBusy = st === 'running' || st === 'starting' || st === 'restarting'
                        return (
                          <div
                            key={srv.id}
                            onClick={() => setNav({ kind: 'server', serverId: srv.id })}
                            className="cd-card p-4 flex flex-col gap-2.5 cursor-pointer"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <PixelIcon kind={srv.role === 'proxy' ? 'network' : 'server'} size={24} />
                              <span className="font-mono-code text-[10px] px-1.5 py-0.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-[var(--cd-accent)] uppercase">
                                {srv.software}
                              </span>
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span
                                  className={clsx('w-2 h-2 rounded-full shrink-0', (st === 'starting' || st === 'restarting') && 'animate-pulse')}
                                  style={{
                                    backgroundColor:
                                      st === 'running'
                                        ? 'var(--cd-online)'
                                        : st === 'starting' || st === 'restarting'
                                          ? 'var(--cd-warn)'
                                          : st === 'error'
                                            ? 'var(--cd-danger)'
                                            : '#3b4352'
                                  }}
                                />
                                <h3 className="font-display text-[15px] font-bold text-[var(--cd-text)] truncate">
                                  {srv.name}
                                </h3>
                              </div>
                              <p className="text-[11px] font-mono-code text-[var(--cd-muted)] mt-1 tabular-nums">
                                v{srv.version} · :{srv.port} · {st}
                              </p>
                            </div>
                            <div
                              className="mt-auto pt-2 flex items-center gap-2 border-t border-[var(--cd-border)]"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() => void restartServer(srv.id)}
                                className="flex items-center gap-1 h-6.5 px-2 rounded bg-[var(--cd-accent-soft)] hover:bg-[var(--cd-accent)] hover:text-[#0b0908] text-[10.5px] font-semibold text-[var(--cd-accent)] cursor-pointer"
                              >
                                <RotateCw className={clsx('w-3 h-3', st === 'restarting' && 'animate-spin')} />
                                Restart
                              </button>
                              {isBusy ? (
                                <button
                                  onClick={() => void stopServer(srv.id)}
                                  className="h-6.5 px-2 rounded bg-[var(--cd-danger-soft)] text-[10.5px] font-medium text-[var(--cd-danger)] cursor-pointer"
                                >
                                  Stop
                                </button>
                              ) : (
                                <button
                                  onClick={() => void startServer(srv.id)}
                                  className="h-6.5 px-2 rounded bg-[var(--cd-online-soft)] text-[10.5px] font-medium text-[var(--cd-online)] cursor-pointer"
                                >
                                  Start
                                </button>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}

            {/* Standalone Servers Grid */}
            {standaloneServers.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {standaloneServers.map((srv) => {
                  const st = runtimeStates[srv.id]?.status || 'stopped'
                  const isBusy = st === 'running' || st === 'starting' || st === 'restarting'
                  const iconKind: PixelIconKind =
                    srv.kind === 'remote'
                      ? 'remote'
                      : srv.role === 'proxy'
                        ? 'network'
                        : 'server'
                  return (
                    <div
                      key={srv.id}
                      onClick={() => setNav({ kind: 'server', serverId: srv.id })}
                      className="cd-card p-4 flex flex-col gap-2.5 cursor-pointer"
                    >
                      <div className="flex items-start justify-between">
                        <PixelIcon kind={iconKind} size={28} />
                        <span className="font-mono-code text-[10.5px] px-1.5 py-0.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-[var(--cd-accent)] uppercase">
                          {srv.software}
                        </span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={clsx(
                              'w-2 h-2 rounded-full shrink-0',
                              (st === 'starting' || st === 'restarting') && 'animate-pulse'
                            )}
                            style={{
                              backgroundColor:
                                st === 'running'
                                  ? 'var(--cd-online)'
                                  : st === 'starting' || st === 'restarting'
                                    ? 'var(--cd-warn)'
                                    : st === 'error'
                                      ? 'var(--cd-danger)'
                                      : '#3b4352'
                            }}
                          />
                          <h3 className="font-display text-[16px] font-bold text-[var(--cd-text)] truncate">
                            {srv.name}
                          </h3>
                        </div>
                        <p className="text-[11.5px] font-mono-code text-[var(--cd-muted)] mt-1 tabular-nums">
                          v{srv.version} · {srv.kind === 'remote' ? srv.remote?.host : '127.0.0.1'}:{srv.port} · {st}
                        </p>
                      </div>

                      <div
                        className="mt-auto pt-2 flex items-center gap-2 border-t border-[var(--cd-border)]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => void restartServer(srv.id)}
                          className="flex items-center gap-1 h-7 px-2.5 rounded bg-[var(--cd-accent-soft)] hover:bg-[var(--cd-accent)] hover:text-[#0b0908] text-[11px] font-semibold text-[var(--cd-accent)] transition-colors cursor-pointer"
                        >
                          <RotateCw className={clsx('w-3 h-3', st === 'restarting' && 'animate-spin')} />
                          Restart
                        </button>
                        {isBusy ? (
                          <button
                            onClick={() => void stopServer(srv.id)}
                            className="flex items-center gap-1 h-7 px-2.5 rounded bg-[var(--cd-danger-soft)] text-[11px] font-medium text-[var(--cd-danger)] cursor-pointer"
                          >
                            <Square className="w-2.5 h-2.5 fill-current" />
                            Stop
                          </button>
                        ) : (
                          <button
                            onClick={() => void startServer(srv.id)}
                            className="flex items-center gap-1 h-7 px-2.5 rounded bg-[var(--cd-online-soft)] text-[11px] font-medium text-[var(--cd-online)] cursor-pointer"
                          >
                            <Play className="w-2.5 h-2.5 fill-current" />
                            Start
                          </button>
                        )}
                        <span className="ml-auto text-[11px] font-medium text-[var(--cd-accent)] inline-flex items-center gap-1">
                          Open <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* COMPACT ALT LAUNCH & RUNTIME BAR */}
        <section className="cd-card p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-5 flex items-center gap-3.5">
            <PixelIcon kind="alt" size={32} />
            <div className="min-w-0">
              <div className="font-display text-[15px] font-bold text-[var(--cd-text)]">
                Quick Alt Launch
              </div>
              <div className="text-[11.5px] text-[var(--cd-muted)]">
                {alts.length} offline profiles · {installedClientVersions.length} client versions ready
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-wrap items-center gap-2 lg:justify-end">
            <input
              value={targetAddr}
              onChange={(e) => setTargetAddr(e.target.value)}
              placeholder="127.0.0.1:25565"
              className="h-8 w-40 px-2.5 rounded-lg bg-[var(--cd-canvas)] border border-[var(--cd-border-strong)] text-[11.5px] font-mono-code text-[var(--cd-text)] outline-none focus:border-[var(--cd-accent)]"
            />
            {alts.slice(0, 2).map((alt) => (
              <button
                key={alt.id}
                onClick={() => void quickLaunchAlt(alt.id, targetAddr.trim() || undefined)}
                className="flex items-center gap-1.5 h-8 px-3 rounded-lg cd-btn-subtle text-xs font-medium cursor-pointer"
              >
                <Play className="w-2.5 h-2.5 text-[var(--cd-accent)] fill-current" />
                {alt.username}
              </button>
            ))}
            {alts.length >= 2 && (
              <button
                onClick={() => void launchPair()}
                className="flex items-center gap-1.5 h-8 px-3.5 rounded-lg cd-btn-primary text-xs font-bold cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                Launch 2 Alts
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

function VoxelActionCard({
  icon,
  code,
  title,
  desc,
  footer,
  onClick
}: {
  icon: PixelIconKind
  code: string
  title: string
  desc: string
  footer: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="group cd-card p-4 text-left flex flex-col gap-2.5 cursor-pointer"
    >
      <div className="flex items-start justify-between">
        <PixelIcon kind={icon} size={28} />
        <span className="font-mono-code text-[10.5px] text-[var(--cd-muted)] uppercase">
          {code}
        </span>
      </div>
      <div>
        <h3 className="font-display text-[16px] font-bold text-[var(--cd-text)] leading-snug">
          {title}
        </h3>
        <p className="text-[12px] text-[var(--cd-muted)] mt-1 leading-relaxed">{desc}</p>
      </div>
      <div className="mt-auto pt-2 flex items-center justify-between text-[11.5px] font-semibold text-[var(--cd-accent)]">
        <span>{footer}</span>
        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
      </div>
    </button>
  )
}
