import { useAppStore } from '../store/useAppStore'

export function StatusBar() {
  const {
    activeWorkspaceId,
    servers,
    runtimeStates,
    javaRuntimes,
    installedClientVersions,
    runningClients,
    agentStatus,
    setNav
  } = useAppStore()

  const wsServers = servers.filter((s) => s.workspaceId === activeWorkspaceId)
  const onlineCount = wsServers.filter((s) => runtimeStates[s.id]?.status === 'running').length
  const primaryJava = javaRuntimes[0]

  return (
    <footer className="h-6 shrink-0 px-3.5 bg-[var(--cd-frame)] border-t border-[var(--cd-border)] flex items-center justify-between text-[10.5px] font-mono-code text-[var(--cd-muted)] select-none tabular-nums">
      <div className="flex items-center gap-4 min-w-0">
        {primaryJava && (
          <span className="text-[var(--cd-text-secondary)]">
            JDK {primaryJava.majorVersion} · {primaryJava.vendor}
          </span>
        )}

        <span className="hidden md:inline">
          .minecraft: {installedClientVersions.length}{' '}
          {installedClientVersions.length === 1 ? 'version' : 'versions'}
        </span>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <span className="flex items-center gap-1.5">
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: onlineCount > 0 ? 'var(--cd-online)' : '#52524c' }}
          />
          {onlineCount}/{wsServers.length} running
        </span>
        <button
          onClick={() => setNav({ kind: 'agents' })}
          className="flex items-center gap-1.5 hover:text-[var(--cd-text)] cursor-pointer transition-colors"
          title="Open AI Agent Bridge (MCP & REST)"
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: agentStatus?.running ? 'var(--cd-online)' : '#52524c' }}
          />
          MCP :{agentStatus?.port || 47821}
        </button>
        {runningClients.length > 0 && (
          <span className="text-[var(--cd-accent)]">{runningClients.length} client active</span>
        )}
        <span className="hidden lg:inline opacity-75">Ctrl+Shift+R Restart</span>
      </div>
    </footer>
  )
}
