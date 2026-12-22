import { useState, useEffect, useMemo } from 'react'
import { Search, Server, RotateCw, FolderPlus, Plus, Gamepad2, Layers } from 'lucide-react'
import { useAppStore } from '../store/useAppStore'

interface CommandItem {
  id: string
  label: string
  group: string
  icon: React.ReactNode
  run: () => void
}

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    workspaces,
    activeWorkspaceId,
    servers,
    alts,
    setNav,
    switchWorkspace,
    restartServer,
    openCreateServer,
    setCreateNetworkOpen,
    setCreateWorkspaceOpen,
    quickLaunchAlt
  } = useAppStore()
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (commandPaletteOpen) setQuery('')
  }, [commandPaletteOpen])

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [
      {
        id: 'new-server',
        label: 'Create New Local Server',
        group: 'Actions',
        icon: <Plus className="w-3.5 h-3.5 text-[var(--cd-accent)]" />,
        run: () => openCreateServer('new')
      },
      {
        id: 'import-server',
        label: 'Import Existing Server Folder',
        group: 'Actions',
        icon: <Plus className="w-3.5 h-3.5 text-[var(--cd-warn)]" />,
        run: () => openCreateServer('import')
      },
      {
        id: 'new-network',
        label: 'Create Bungee / Velocity Network',
        group: 'Actions',
        icon: <Plus className="w-3.5 h-3.5 text-[var(--cd-info)]" />,
        run: () => setCreateNetworkOpen(true)
      },
      {
        id: 'new-ws',
        label: 'Create New Workspace',
        group: 'Actions',
        icon: <FolderPlus className="w-3.5 h-3.5 text-[var(--cd-accent)]" />,
        run: () => setCreateWorkspaceOpen(true)
      }
    ]

    for (const s of servers.filter((x) => x.workspaceId === activeWorkspaceId)) {
      list.push({
        id: `open-${s.id}`,
        label: `Open Server: ${s.name}`,
        group: 'Servers',
        icon: <Server className="w-3.5 h-3.5 text-[var(--cd-muted)]" />,
        run: () => setNav({ kind: 'server', serverId: s.id })
      })
      list.push({
        id: `restart-${s.id}`,
        label: `Restart ${s.name}`,
        group: 'Restart',
        icon: <RotateCw className="w-3.5 h-3.5 text-[var(--cd-warn)]" />,
        run: () => void restartServer(s.id)
      })
    }

    for (const ws of workspaces) {
      if (ws.id === activeWorkspaceId) continue
      list.push({
        id: `ws-${ws.id}`,
        label: `Switch Workspace → ${ws.name}`,
        group: 'Workspaces',
        icon: <Layers className="w-3.5 h-3.5" style={{ color: ws.accentColor }} />,
        run: () => void switchWorkspace(ws.id)
      })
    }

    for (const alt of alts) {
      list.push({
        id: `alt-${alt.id}`,
        label: `Launch Alt: ${alt.username}`,
        group: 'Clients',
        icon: <Gamepad2 className="w-3.5 h-3.5 text-[var(--cd-accent)]" />,
        run: () => void quickLaunchAlt(alt.id)
      })
    }

    return list
  }, [
    servers,
    activeWorkspaceId,
    workspaces,
    alts,
    openCreateServer,
    setCreateNetworkOpen,
    setCreateWorkspaceOpen,
    setNav,
    restartServer,
    switchWorkspace,
    quickLaunchAlt
  ])

  if (!commandPaletteOpen) return null

  const filtered = items.filter(
    (i) =>
      i.label.toLowerCase().includes(query.toLowerCase()) ||
      i.group.toLowerCase().includes(query.toLowerCase())
  )

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-[2px] flex items-start justify-center pt-[14vh] p-4"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-[var(--cd-surface)] border border-[var(--cd-border-strong)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-3.5 h-11 border-b border-[var(--cd-border)]">
          <Search className="w-4 h-4 text-[var(--cd-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command, server name, or workspace…"
            className="flex-1 bg-transparent text-sm text-[var(--cd-text)] outline-none"
            autoFocus
          />
          <kbd className="text-[10px] font-mono-code px-1.5 py-0.5 rounded bg-[var(--cd-elevated)] border border-[var(--cd-border)] text-[var(--cd-muted)]">
            ESC
          </kbd>
        </div>
        <div className="max-h-72 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--cd-muted)]">No matching commands.</div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setCommandPaletteOpen(false)
                  item.run()
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md hover:bg-[var(--cd-hover)] text-left transition-colors cursor-pointer"
              >
                {item.icon}
                <span className="flex-1 text-xs font-medium text-[var(--cd-text)]">{item.label}</span>
                <span className="text-[10px] font-mono-code text-[var(--cd-muted)]">{item.group}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
