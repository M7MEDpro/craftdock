import { Play, RotateCw, Square, Network, Trash2, ArrowRight, Server } from 'lucide-react'
import clsx from 'clsx'
import type { NetworkConfig } from '@shared/types'
import { useAppStore } from '../store/useAppStore'

export function NetworkWorkspace({ network }: { network: NetworkConfig }) {
  const {
    servers,
    runtimeStates,
    startNetwork,
    stopNetwork,
    restartNetwork,
    startServer,
    stopServer,
    restartServer,
    setNav,
    refreshState,
    pushToast
  } = useAppStore()

  const proxy = servers.find((s) => s.id === network.proxyServerId)
  const backends = servers.filter((s) => network.backendServerIds.includes(s.id))

  const handleDelete = async () => {
    const res = await window.craftdock.network.delete(network.id)
    if (res.ok) {
      await refreshState()
      setNav({ kind: 'overview' })
      pushToast({ type: 'info', title: `Removed network "${network.name}"` })
    }
  }

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-[var(--cd-info)] font-semibold mb-0.5">
            <Network className="w-3.5 h-3.5" />
            <span>{network.proxyType} Network</span>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--cd-text)]">
            {network.name}
          </h1>
          <p className="text-xs text-[var(--cd-muted)] font-mono-code mt-0.5">
            Forwarding secret: {network.forwardingSecret.slice(0, 12)}… · {backends.length} backend servers
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => void startNetwork(network.id)}
            className="flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#080A0D] text-xs font-semibold cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Start All
          </button>
          <button
            onClick={() => void restartNetwork(network.id)}
            className="flex items-center gap-1.5 h-8 px-3.5 rounded-lg cd-btn-primary text-xs font-bold cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5 stroke-[2.5]" />
            Restart All
          </button>
          <button
            onClick={() => void stopNetwork(network.id)}
            className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--cd-danger-soft)] border border-red-500/40 text-xs font-semibold text-[var(--cd-danger)] cursor-pointer"
          >
            <Square className="w-3 h-3 fill-current" />
            Stop All
          </button>
          <button
            onClick={() => void handleDelete()}
            className="h-8 w-8 flex items-center justify-center rounded-md bg-[var(--cd-elevated)] hover:bg-[var(--cd-danger-soft)] border border-[var(--cd-border)] text-[var(--cd-muted)] hover:text-[var(--cd-danger)] cursor-pointer"
            title="Remove network from CraftDock"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Topology View */}
      <div className="rounded-lg bg-[var(--cd-surface)] border border-[var(--cd-border)] p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--cd-muted)] mb-4">
          Network Topology
        </h2>
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-4">
          {proxy && (
            <NodeCard
              name={proxy.name}
              subtitle={`${proxy.software.toUpperCase()} ${proxy.version} · :${proxy.port}`}
              role="PROXY"
              status={runtimeStates[proxy.id]?.status || 'stopped'}
              onOpen={() => setNav({ kind: 'server', serverId: proxy.id })}
              onStart={() => void startServer(proxy.id)}
              onStop={() => void stopServer(proxy.id)}
              onRestart={() => void restartServer(proxy.id)}
            />
          )}

          <ArrowRight className="w-5 h-5 text-[var(--cd-muted)] self-center shrink-0 rotate-90 lg:rotate-0" />

          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
            {backends.map((b) => (
              <NodeCard
                key={b.id}
                name={b.name}
                subtitle={`${b.software.toUpperCase()} ${b.version} · :${b.port}`}
                role="BACKEND"
                status={runtimeStates[b.id]?.status || 'stopped'}
                onOpen={() => setNav({ kind: 'server', serverId: b.id })}
                onStart={() => void startServer(b.id)}
                onStop={() => void stopServer(b.id)}
                onRestart={() => void restartServer(b.id)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function NodeCard({
  name,
  subtitle,
  role,
  status,
  onOpen,
  onStart,
  onStop,
  onRestart
}: {
  name: string
  subtitle: string
  role: 'PROXY' | 'BACKEND'
  status: string
  onOpen: () => void
  onStart: () => void
  onStop: () => void
  onRestart: () => void
}) {
  const isBusy = status === 'running' || status === 'starting' || status === 'restarting'
  return (
    <div
      onClick={onOpen}
      className="p-4 rounded-lg bg-[var(--cd-elevated)] hover:bg-[var(--cd-hover)] border border-[var(--cd-border)] transition-colors cursor-pointer space-y-3 min-w-[220px]"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <span
            className={clsx(
              'inline-block text-[9.5px] font-mono-code font-semibold px-1.5 py-0.5 rounded mb-1',
              role === 'PROXY'
                ? 'bg-[var(--cd-info-soft)] text-[var(--cd-info)]'
                : 'bg-[var(--cd-accent-soft)] text-[var(--cd-accent)]'
            )}
          >
            {role}
          </span>
          <div className="text-sm font-semibold text-[var(--cd-text)]">{name}</div>
          <div className="text-[11px] font-mono-code text-[var(--cd-muted)]">{subtitle}</div>
        </div>
        <span
          className={clsx(
            'w-2.5 h-2.5 rounded-full mt-1 shrink-0',
            status === 'running'
              ? 'bg-emerald-500'
              : status === 'starting' || status === 'restarting'
                ? 'bg-amber-400 animate-pulse'
                : 'bg-zinc-600'
          )}
        />
      </div>
      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={onRestart}
          className="flex items-center gap-1 h-6.5 px-2 rounded bg-[var(--cd-warn-soft)] border border-amber-500/30 text-[11px] font-medium text-[var(--cd-warn)] cursor-pointer"
        >
          <RotateCw className={clsx('w-3 h-3', status === 'restarting' && 'animate-spin')} />
          Restart
        </button>
        {isBusy ? (
          <button
            onClick={onStop}
            className="h-6.5 px-2 rounded bg-[var(--cd-danger-soft)] border border-red-500/30 text-[11px] text-[var(--cd-danger)] cursor-pointer"
          >
            Stop
          </button>
        ) : (
          <button
            onClick={onStart}
            className="h-6.5 px-2 rounded bg-[var(--cd-online-soft)] border border-emerald-500/30 text-[11px] font-medium text-[var(--cd-online)] cursor-pointer"
          >
            Start
          </button>
        )}
        <button
          onClick={onOpen}
          className="ml-auto flex items-center gap-1 h-6.5 px-2 rounded bg-[var(--cd-surface)] border border-[var(--cd-border)] text-[11px] text-[var(--cd-muted)] cursor-pointer"
        >
          <Server className="w-3 h-3" />
          Open
        </button>
      </div>
    </div>
  )
}
